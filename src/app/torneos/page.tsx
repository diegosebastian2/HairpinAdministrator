"use client";

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import HairpinLogo from '@/components/HairpinLogo';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { 
  useTournaments, 
  createTournament, 
  updateTournament, 
  deleteTournament, 
  Tournament,
  useDriverTournaments,
  useDrivers,
  createDriverTournament,
  deleteDriverTournament,
  useRaces,
  getRaceResults,
  RaceResult,
  Race,
  Driver,
  DriverTournament
} from '@/hooks/useApi';
import { ConfiguradorParejas } from '@/components/TorneoParejas';
import { useTorneoParejas } from '@/hooks/useTorneoParejas';

// Tournament Standings Modal Component
interface TournamentStandingsModalProps {
  tournament: Tournament;
  races: Race[] | null;
  drivers: Driver[] | null;
  driverTournaments: DriverTournament[] | null;
  onClose: () => void;
}

function TournamentStandingsModal({ 
  tournament, 
  races, 
  drivers, 
  driverTournaments, 
  onClose 
}: TournamentStandingsModalProps) {
  const [raceResults, setRaceResults] = useState<{ [raceId: number]: RaceResult[] }>({});
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [standingsTab, setStandingsTab] = useState<'individual' | 'pairs'>('individual');
  
  // Get pairs configuration for this tournament
  const { configuracion: parejasConfig } = useTorneoParejas(tournament.id.toString());

  // Function to abbreviate track names
  const abbreviateTrack = (trackName: string): string => {
    // Common abbreviations for GT7 tracks
    const abbreviations: { [key: string]: string } = {
      'Nürburgring': 'Nürburgring',
      'Nurburgring': 'Nurburgring',
      '24 Heures du Mans': 'Le Mans',
      'Le Mans': 'Le Mans',
      'Daytona International Speedway': 'Daytona',
      'Circuit de la Sarthe': 'Le Mans',
      'Suzuka Circuit': 'Suzuka',
      'Spa-Francorchamps': 'Spa',
      'Monza': 'Monza',
      'Silverstone': 'Silverstone',
      'Circuit de Monaco': 'Monaco',
      'Interlagos': 'Interlagos',
      'Fuji Speedway': 'Fuji',
      'Road Atlanta': 'Road ATL',
      'Watkins Glen': 'Watkins',
      'Brands Hatch': 'Brands',
      'Laguna Seca': 'Laguna',
      'Mount Panorama': 'Bathurst',
      'Circuit de Barcelona': 'Barcelona',
      'Red Bull Ring': 'RBR',
      'Autopolis': 'Autopolis',
      'Dragon Trail': 'Dragon',
      'Alsace': 'Alsace',
      'Blue Moon Bay': 'BMB',
      'Northern Isle': 'N. Isle',
      'Goodwood': 'Goodwood',
      'Willow Springs': 'Willow',
      'Deep Forest': 'Deep Forest',
      'Trial Mountain': 'Trial Mtn',
      'Grand Valley': 'Grand Valley'
    };

    // First try exact matches
    for (const [full, abbr] of Object.entries(abbreviations)) {
      if (trackName.toLowerCase().includes(full.toLowerCase())) {
        return abbr;
      }
    }

    // If no match, create a smart abbreviation
    const words = trackName.split(' ').filter(word => 
      !['Circuit', 'Speedway', 'International', 'Racing', 'Course', '-', 'Full'].includes(word)
    );
    
    if (words.length === 1) {
      return words[0].length > 8 ? words[0].substring(0, 8) : words[0];
    } else if (words.length === 2) {
      return words.map(w => w.substring(0, 4)).join(' ');
    } else {
      return words.slice(0, 2).map(w => w.substring(0, 3)).join(' ');
    }
  };

  // Get races for this tournament
  const tournamentRaces = races?.filter(race => race.tournament_id === tournament.id)
    .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime()) || [];

  // Get driver tournaments for this tournament
  const tournamentDrivers = driverTournaments?.filter(dt => dt.id_tournament === tournament.id) || [];

  // Load race results for all races
  useEffect(() => {
    const loadRaceResults = async () => {
      if (tournamentRaces.length === 0) {
        setLoading(false);
        return;
      }

      setLoading(true);
      
      try {
        // Load all race results in parallel instead of sequentially
        const resultPromises = tournamentRaces.map(async (race) => {
          try {
            const raceResults = await getRaceResults(race.id);
            return { raceId: race.id, results: raceResults.data || [] };
          } catch (error) {
            console.error(`Error loading results for race ${race.id}:`, error);
            return { raceId: race.id, results: [] };
          }
        });

        const allResults = await Promise.all(resultPromises);
        
        // Build results object in one go
        const results: { [raceId: number]: RaceResult[] } = {};
        allResults.forEach(({ raceId, results: raceResultsData }) => {
          results[raceId] = raceResultsData;
        });
        
        setRaceResults(results);
      } catch (error) {
        console.error('Error loading race results:', error);
        setRaceResults({});
      } finally {
        setLoading(false);
        setInitialized(true);
      }
    };

    loadRaceResults();
  }, [tournamentRaces.length]); // Only depend on length to avoid unnecessary re-runs

  // Calculate standings with memoization
  const standings = useMemo(() => {
    if (!initialized || loading) return [];

    const calculatedStandings = tournamentDrivers.map(driverTournament => {
      const driver = drivers?.find(d => d.id === driverTournament.id_driver);
      
      const racePoints: { [raceId: number]: number | string } = {};
      let totalPoints = 0;
      let golds = 0, silvers = 0, bronzes = 0;

      // Calculate points for each race
      tournamentRaces.forEach(race => {
        const results = raceResults[race.id] || [];
        const driverResult = results.find(r => r.id_driver === driverTournament.id_driver);
        
        if (results.length === 0) {
          // Race hasn't been run yet - no results for anyone
          racePoints[race.id] = '-';
        } else if (!driverResult) {
          // Race has results but this driver didn't participate - mark as absent
          racePoints[race.id] = 'ABS';
        } else if (!driverResult.started) {
          // Driver registered but marked as DNS (Did Not Start)
          racePoints[race.id] = 'DNS';
        } else {
          // Driver participated and finished
          const points = driverResult.points || 0;
          racePoints[race.id] = points;
          totalPoints += points;

          // Count medals based on position
          if (driverResult.position === 1) golds++;
          else if (driverResult.position === 2) silvers++;
          else if (driverResult.position === 3) bronzes++;
        }
      });

      return {
        driver,
        driverTournament,
        racePoints,
        totalPoints,
        medals: { golds, silvers, bronzes }
      };
    });

    // Sort by total points (descending)
    const sortedStandings = calculatedStandings.sort((a, b) => b.totalPoints - a.totalPoints);
    
    return sortedStandings;
  }, [initialized, loading, tournamentDrivers, drivers, tournamentRaces, raceResults]);

  // Calculate pairs standings with memoization
  const pairsStandings = useMemo(() => {
    if (!initialized || loading || !parejasConfig || !parejasConfig.parejas) return [];

    const pairsCalculatedStandings = parejasConfig.parejas.map(pareja => {
      // Find drivers by name since parejas store driver names as strings
      const driver1Data = standings.find(s => 
        s.driver?.discord_display_name === pareja.piloto1 ||
        s.driver?.discord_username === pareja.piloto1 ||
        s.driver?.name_discord === pareja.piloto1 ||
        s.driver?.name_gt7 === pareja.piloto1
      );
      const driver2Data = standings.find(s => 
        s.driver?.discord_display_name === pareja.piloto2 ||
        s.driver?.discord_username === pareja.piloto2 ||
        s.driver?.name_discord === pareja.piloto2 ||
        s.driver?.name_gt7 === pareja.piloto2
      );
      
      if (!driver1Data || !driver2Data) return null;

      const racePoints: { [raceId: number]: number | string } = {};
      let totalPoints = 0;
      let golds = 0, silvers = 0, bronzes = 0;

      // Calculate combined points for each race
      tournamentRaces.forEach(race => {
        const driver1Points = driver1Data.racePoints[race.id];
        const driver2Points = driver2Data.racePoints[race.id];
        
        // Only sum if both drivers have numeric points
        if (typeof driver1Points === 'number' && typeof driver2Points === 'number') {
          const combinedPoints = driver1Points + driver2Points;
          racePoints[race.id] = combinedPoints;
          totalPoints += combinedPoints;
        } else if (driver1Points === '-' && driver2Points === '-') {
          // Race not run yet
          racePoints[race.id] = '-';
        } else if (
          (driver1Points === 'DNS' || driver1Points === 'ABS') && 
          (driver2Points === 'DNS' || driver2Points === 'ABS')
        ) {
          // Both drivers absent/DNS
          racePoints[race.id] = 'ABS';
        } else if (typeof driver1Points === 'number' && (driver2Points === 'DNS' || driver2Points === 'ABS')) {
          // Only driver1 participated
          racePoints[race.id] = driver1Points;
          totalPoints += driver1Points;
        } else if (typeof driver2Points === 'number' && (driver1Points === 'DNS' || driver1Points === 'ABS')) {
          // Only driver2 participated
          racePoints[race.id] = driver2Points;
          totalPoints += driver2Points;
        } else {
          // Mixed states
          racePoints[race.id] = 'MIXED';
        }
      });

      // For pairs, we don't calculate individual medals, but we could calculate team achievements
      // For now, we'll count how many races both drivers participated in
      const bothParticipated = tournamentRaces.filter(race => {
        const driver1Points = driver1Data.racePoints[race.id];
        const driver2Points = driver2Data.racePoints[race.id];
        return typeof driver1Points === 'number' && typeof driver2Points === 'number';
      }).length;

      return {
        pareja,
        driver1: driver1Data.driver,
        driver2: driver2Data.driver,
        racePoints,
        totalPoints,
        bothParticipated,
        medals: { golds, silvers, bronzes } // Could be enhanced later
      };
    }).filter(Boolean) as any[]; // Type assertion to handle the filter

    // Sort by total points (descending)
    const sortedPairsStandings = pairsCalculatedStandings.sort((a, b) => b.totalPoints - a.totalPoints);
    
    return sortedPairsStandings;
  }, [initialized, loading, parejasConfig, standings, tournamentRaces]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-7xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center space-x-4">
            <HairpinLogo width={40} height={40} />
            <div>
              <h3 className="text-xl font-bold text-dark-500">Tournament Standings</h3>
              <p className="text-gray-600">{tournament.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tab Navigation - only show if pairs are configured */}
        {parejasConfig && parejasConfig.parejas && parejasConfig.parejas.length > 0 && (
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6">
              <button
                onClick={() => setStandingsTab('individual')}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  standingsTab === 'individual'
                    ? 'border-accent-500 text-accent-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Individual Standings
              </button>
              <button
                onClick={() => setStandingsTab('pairs')}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  standingsTab === 'pairs'
                    ? 'border-accent-500 text-accent-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Pairs Standings ({parejasConfig.parejas.length} pairs)
              </button>
            </nav>
          </div>
        )}

        <div className="flex-1 p-4" style={{ overflow: 'hidden' }}>
          {loading || !initialized ? (
            <div className="text-center py-8">
              <div className="animate-pulse">
                <div className="text-gray-500">Loading standings...</div>
              </div>
            </div>
          ) : tournamentRaces.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-500">No races found for this tournament</div>
            </div>
          ) : standings.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-500">No drivers registered for this tournament</div>
            </div>
          ) : (
            <div 
              className="border border-gray-200 rounded-lg bg-white"
              style={{ 
                height: parejasConfig && parejasConfig.parejas && parejasConfig.parejas.length > 0 ? 'calc(90vh - 240px)' : 'calc(90vh - 200px)',
                overflow: 'auto',
                scrollbarWidth: 'thin',
                scrollbarColor: '#cbd5e1 #f1f5f9'
              }}
            >
              {standingsTab === 'individual' ? (
                /* Individual Standings Table */
                <table className="w-full border-collapse" style={{ minWidth: 'max-content' }}>
                  <thead 
                    className="bg-white border-b-2 border-gray-200"
                    style={{ 
                      position: 'sticky', 
                      top: 0, 
                      zIndex: 30,
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                    }}
                  >
                    <tr>
                      {/* Fixed columns */}
                      <th 
                        className="text-left py-2 px-4 font-bold text-gray-700 border-r border-gray-200 bg-white"
                        style={{ position: 'sticky', left: 0, zIndex: 40, minWidth: '60px' }}
                      >
                        Pos
                      </th>
                      <th 
                        className="text-left py-2 px-4 font-bold text-gray-700 border-r border-gray-200 bg-white"
                        style={{ position: 'sticky', left: '60px', zIndex: 40, minWidth: '180px' }}
                      >
                        Driver
                      </th>
                      
                      {/* Scrollable race columns */}
                      {tournamentRaces.map((race, index) => (
                        <th key={race.id} className="text-center py-2 px-2 font-bold text-gray-700" style={{ minWidth: '90px' }}>
                          <div className="text-xs">Round {index + 1}</div>
                          <div className="text-xs font-medium text-gray-800">{abbreviateTrack(race.track)}</div>
                          <div className="text-xs text-gray-500">{new Date(race.datetime).toLocaleDateString()}</div>
                        </th>
                      ))}
                      
                      {/* Fixed right columns */}
                      <th 
                        className="text-center py-2 px-4 font-bold text-gray-700 border-l border-gray-200 bg-white"
                        style={{ position: 'sticky', right: '100px', zIndex: 40, minWidth: '80px' }}
                      >
                        Total
                      </th>
                      <th 
                        className="text-center py-2 px-4 font-bold text-gray-700 border-l border-gray-200 bg-white"
                        style={{ position: 'sticky', right: 0, zIndex: 40, minWidth: '100px' }}
                      >
                        Medals
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((standing, position) => (
                      <tr 
                        key={standing.driverTournament.id} 
                        className={`border-b border-gray-100 hover:bg-gray-50 ${
                          position % 2 === 0 ? 'bg-white' : 'bg-cyan-100/40'
                        }`}
                      >
                        {/* Fixed position column */}
                        <td 
                          className="py-2 px-4 font-bold text-gray-600 border-r border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            left: 0, 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgba(165, 243, 252, 0.4)'
                          }}
                        >
                          {position + 1}
                        </td>
                        
                        {/* Fixed driver column */}
                        <td 
                          className="py-2 px-4 border-r border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            left: '60px', 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgba(165, 243, 252, 0.4)'
                          }}
                        >
                          <div className="font-medium text-dark-500">{standing.driver?.discord_display_name || standing.driver?.discord_username || standing.driver?.name_discord}</div>
                          <div className="text-xs text-gray-500">{standing.driver?.name_gt7}</div>
                        </td>
                        
                        {/* Scrollable race columns */}
                        {tournamentRaces.map(race => {
                          const racePoints = standing.racePoints[race.id];
                          const isNumericPoints = typeof racePoints === 'number' && racePoints > 0;
                          const isDNS = racePoints === 'DNS';
                          const isAbsent = racePoints === 'ABS';
                          const isNotRun = racePoints === '-';
                          
                          // Get race result to check position for medals
                          const results = raceResults[race.id] || [];
                          const driverResult = results.find(r => r.id_driver === standing.driverTournament.id_driver);
                          const racePosition = driverResult?.position || 0;
                          
                          return (
                            <td key={race.id} className="text-center py-2 px-2">
                              <div className="inline-flex items-center justify-center min-w-[60px]">
                                <span className={`font-medium text-sm ${
                                  isNumericPoints
                                    ? 'text-green-800' 
                                    : isDNS
                                    ? 'text-orange-800'
                                    : isAbsent
                                    ? 'text-red-600'
                                    : isNotRun
                                    ? 'text-blue-600'
                                    : 'text-gray-500'
                                }`}>
                                  {racePoints || 0}
                                </span>
                                {isNumericPoints && racePosition >= 1 && racePosition <= 3 && (
                                  <span className="ml-1 text-xs">
                                    {racePosition === 1 && '🥇'}
                                    {racePosition === 2 && '🥈'}
                                    {racePosition === 3 && '🥉'}
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        
                        {/* Fixed total column */}
                        <td 
                          className="text-center py-2 px-4 border-l border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            right: '100px', 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgba(165, 243, 252, 0.4)'
                          }}
                        >
                          <span className="font-bold text-lg text-dark-500">
                            {standing.totalPoints}
                          </span>
                        </td>
                        
                        {/* Fixed medals column */}
                        <td 
                          className="text-center py-2 px-4 border-l border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            right: 0, 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgba(165, 243, 252, 0.4)'
                          }}
                        >
                          <div className="flex justify-center space-x-1">
                            {standing.medals.golds > 0 && (
                              <span className="inline-flex items-center text-xs">
                                🥇{standing.medals.golds}
                              </span>
                            )}
                            {standing.medals.silvers > 0 && (
                              <span className="inline-flex items-center text-xs">
                                🥈{standing.medals.silvers}
                              </span>
                            )}
                            {standing.medals.bronzes > 0 && (
                              <span className="inline-flex items-center text-xs">
                                🥉{standing.medals.bronzes}
                              </span>
                            )}
                            {standing.medals.golds === 0 && standing.medals.silvers === 0 && standing.medals.bronzes === 0 && (
                              <span className="text-gray-400 text-xs">-</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                /* Pairs Standings Table */
                <table className="w-full border-collapse" style={{ minWidth: 'max-content' }}>
                  <thead 
                    className="bg-white border-b-2 border-gray-200"
                    style={{ 
                      position: 'sticky', 
                      top: 0, 
                      zIndex: 30,
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                    }}
                  >
                    <tr>
                      {/* Fixed columns */}
                      <th 
                        className="text-left py-2 px-4 font-bold text-gray-700 border-r border-gray-200 bg-white"
                        style={{ position: 'sticky', left: 0, zIndex: 40, minWidth: '60px' }}
                      >
                        Pos
                      </th>
                      <th 
                        className="text-left py-2 px-4 font-bold text-gray-700 border-r border-gray-200 bg-white"
                        style={{ position: 'sticky', left: '60px', zIndex: 40, minWidth: '220px' }}
                      >
                        Pair
                      </th>
                      
                      {/* Scrollable race columns */}
                      {tournamentRaces.map((race, index) => (
                        <th key={race.id} className="text-center py-2 px-2 font-bold text-gray-700" style={{ minWidth: '100px' }}>
                          <div className="text-xs">Round {index + 1}</div>
                          <div className="text-xs font-medium text-gray-800">{abbreviateTrack(race.track)}</div>
                          <div className="text-xs text-gray-500">{new Date(race.datetime).toLocaleDateString()}</div>
                        </th>
                      ))}
                      
                      {/* Fixed right columns */}
                      <th 
                        className="text-center py-2 px-4 font-bold text-gray-700 border-l border-gray-200 bg-white"
                        style={{ position: 'sticky', right: '120px', zIndex: 40, minWidth: '80px' }}
                      >
                        Total
                      </th>
                      <th 
                        className="text-center py-2 px-4 font-bold text-gray-700 border-l border-gray-200 bg-white"
                        style={{ position: 'sticky', right: 0, zIndex: 40, minWidth: '120px' }}
                      >
                        Races Together
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairsStandings.map((pairStanding, position) => (
                      <tr 
                        key={pairStanding.pareja.id} 
                        className={`border-b border-gray-100 hover:bg-gray-50 ${
                          position % 2 === 0 ? 'bg-white' : 'bg-purple-50'
                        }`}
                      >
                        {/* Fixed position column */}
                        <td 
                          className="py-2 px-4 font-bold text-gray-600 border-r border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            left: 0, 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgb(250, 245, 255)'
                          }}
                        >
                          {position + 1}
                        </td>
                        
                        {/* Fixed pair column */}
                        <td 
                          className="py-2 px-4 border-r border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            left: '60px', 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgb(250, 245, 255)'
                          }}
                        >
                          <div className="font-medium text-dark-500 text-sm">{pairStanding.pareja.nombre}</div>
                          <div className="text-xs text-gray-600">
                            {pairStanding.driver1?.discord_display_name || pairStanding.driver1?.discord_username || pairStanding.driver1?.name_discord} + {' '}
                            {pairStanding.driver2?.discord_display_name || pairStanding.driver2?.discord_username || pairStanding.driver2?.name_discord}
                          </div>
                        </td>
                        
                        {/* Scrollable race columns */}
                        {tournamentRaces.map(race => {
                          const racePoints = pairStanding.racePoints[race.id];
                          const isNumericPoints = typeof racePoints === 'number' && racePoints > 0;
                          const isDNS = racePoints === 'DNS';
                          const isAbsent = racePoints === 'ABS';
                          const isNotRun = racePoints === '-';
                          const isMixed = racePoints === 'MIXED';
                          
                          return (
                            <td key={race.id} className="text-center py-2 px-2">
                              <div className="inline-flex items-center justify-center min-w-[80px]">
                                <span className={`font-medium text-sm ${
                                  isNumericPoints
                                    ? 'text-purple-800' 
                                    : isDNS
                                    ? 'text-orange-800'
                                    : isAbsent
                                    ? 'text-red-600'
                                    : isNotRun
                                    ? 'text-blue-600'
                                    : isMixed
                                    ? 'text-amber-600'
                                    : 'text-gray-500'
                                }`}>
                                  {racePoints || 0}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                        
                        {/* Fixed total column */}
                        <td 
                          className="text-center py-2 px-4 border-l border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            right: '120px', 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgb(250, 245, 255)'
                          }}
                        >
                          <span className="font-bold text-lg text-purple-600">
                            {pairStanding.totalPoints}
                          </span>
                        </td>
                        
                        {/* Fixed races together column */}
                        <td 
                          className="text-center py-2 px-4 border-l border-gray-200"
                          style={{ 
                            position: 'sticky', 
                            right: 0, 
                            zIndex: 20,
                            backgroundColor: position % 2 === 0 ? 'white' : 'rgb(250, 245, 255)'
                          }}
                        >
                          <span className="text-sm text-gray-600">
                            {pairStanding.bothParticipated}/{tournamentRaces.length}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TournamentsPage() {
  const { data: tournaments, loading, error, refetch } = useTournaments();
  const { data: driverTournaments, loading: loadingDriverTournaments, error: errorDriverTournaments, refetch: refetchRegistrations } = useDriverTournaments();
  const { data: drivers } = useDrivers();
  const { data: races } = useRaces();
  const { userRole, isAdmin, canEdit, logout } = useAuth();
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewingTournament, setViewingTournament] = useState<Tournament | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [showLobbySettings, setShowLobbySettings] = useState(false);
  
  // Registration modal states
  const [isRegistrationModalOpen, setIsRegistrationModalOpen] = useState(false);
  const [selectedTournamentForRegistration, setSelectedTournamentForRegistration] = useState<Tournament | null>(null);
  const [selectedDriver, setSelectedDriver] = useState<number>(0);
  const [isRegistrationSubmitting, setIsRegistrationSubmitting] = useState(false);
  const [registrationTab, setRegistrationTab] = useState<'drivers' | 'pairs'>('drivers');
  
  // Tournament standings modal state
  const [isStandingsModalOpen, setIsStandingsModalOpen] = useState(false);
  const [selectedTournamentForStandings, setSelectedTournamentForStandings] = useState<Tournament | null>(null);
  
  // Filter state
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'upcoming' | 'finished'>('all');
  
  // Function to determine tournament status
  const getTournamentStatus = (tournament: Tournament) => {
    const startDate = new Date(tournament.date_start);
    const endDate = new Date(tournament.date_finish);
    const now = new Date();
    
    if (now >= startDate && now <= endDate) {
      return 'active';
    } else if (now < startDate) {
      return 'upcoming';
    } else {
      return 'finished';
    }
  };

  // Filter tournaments based on status
  const filteredTournaments = tournaments ? tournaments.filter(tournament => {
    if (statusFilter === 'all') return true;
    return getTournamentStatus(tournament) === statusFilter;
  }) : [];
  
  // Form states
  // Default lobby settings
  const getDefaultLobbySettings = () => ({
    // Vehicle Settings
    car_category: '',
    power_limit: '',
    weight_limit: '',
    pp_limit: '',
    tire_compound: '',
    fuel_consumption: 'x1',
    tire_wear: 'x1',
    
    // Race Settings
    start_type: '',
    grid_order: '',
    boost: '',
    slipstream: '',
    off_track_grip: 'real',
    refuel_rate: '1',
    
    // Track Settings
    weather: '',
    time_of_day: '',
    time_progression: '',
    surface_water: false,
    track_limits: false,
    
    // Assists & Penalties
    driving_aids: '',
    abs: '',
    tcs: '',
    asm: '',
    transmission: '',
    driving_line: '',
    braking_indicator: '',
    ghosting: '',
    penalties: ''
  });

  const [formData, setFormData] = useState({
    name: '',
    date_start: '',
    date_finish: '',
    rules: '',
    settings: '',
    points_systems: [] as { name: string; description: string; points: number[] }[],
    drop_one_rule: false,
    lobby_settings: getDefaultLobbySettings()
  });

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (editingTournament) {
        await updateTournament(editingTournament.id, formData);
      } else {
        await createTournament(formData);
      }
      
      setIsModalOpen(false);
      setEditingTournament(null);
      setFormData({ 
        name: '', 
        date_start: '', 
        date_finish: '', 
        rules: '', 
        settings: '', 
        points_systems: [],
        drop_one_rule: false,
        lobby_settings: getDefaultLobbySettings()
      });
      refetch();
    } catch (error) {
      console.error('Error saving tournament:', error);
      alert('Error saving tournament. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Convert tournament lobby settings to form format
  const convertLobbySettings = (lobbySettings: any) => {
    const defaults = getDefaultLobbySettings();
    if (!lobbySettings) return defaults;
    
    return {
      car_category: lobbySettings.car_category || defaults.car_category,
      power_limit: lobbySettings.power_limit?.toString() || defaults.power_limit,
      weight_limit: lobbySettings.weight_limit?.toString() || defaults.weight_limit,
      pp_limit: lobbySettings.pp_limit?.toString() || defaults.pp_limit,
      tire_compound: lobbySettings.tire_compound || defaults.tire_compound,
      fuel_consumption: lobbySettings.fuel_consumption || defaults.fuel_consumption,
      tire_wear: lobbySettings.tire_wear || defaults.tire_wear,
      start_type: lobbySettings.start_type || defaults.start_type,
      grid_order: lobbySettings.grid_order || defaults.grid_order,
      boost: lobbySettings.boost || defaults.boost,
      slipstream: lobbySettings.slipstream || defaults.slipstream,
      off_track_grip: lobbySettings.off_track_grip || defaults.off_track_grip,
      refuel_rate: lobbySettings.refuel_rate || defaults.refuel_rate,
      weather: lobbySettings.weather || defaults.weather,
      time_of_day: lobbySettings.time_of_day || defaults.time_of_day,
      time_progression: lobbySettings.time_progression || defaults.time_progression,
      surface_water: Boolean(lobbySettings.surface_water),
      track_limits: Boolean(lobbySettings.track_limits),
      driving_aids: lobbySettings.driving_aids || defaults.driving_aids,
      abs: lobbySettings.abs || defaults.abs,
      tcs: lobbySettings.tcs || defaults.tcs,
      asm: lobbySettings.asm || defaults.asm,
      transmission: lobbySettings.transmission || defaults.transmission,
      driving_line: lobbySettings.driving_line || defaults.driving_line,
      braking_indicator: lobbySettings.braking_indicator || defaults.braking_indicator,
      ghosting: lobbySettings.ghosting || defaults.ghosting,
      penalties: lobbySettings.penalties || defaults.penalties
    };
  };

  // Format lobby settings for display
  const formatLobbySettingsForDisplay = (lobbySettings: any) => {
    if (!lobbySettings) return null;
    
    const formatValue = (value: any, defaultText = 'Not set') => {
      if (value === '' || value === null || value === undefined) return defaultText;
      return value;
    };

    const formatCategory = (value: string) => {
      const categories: { [key: string]: string } = {
        'depends_on_race': '🏁 Depends on each race',
        'all': 'All Cars',
        'gr1': 'Gr.1',
        'gr2': 'Gr.2', 
        'gr3': 'Gr.3',
        'gr4': 'Gr.4',
        'grb': 'Gr.B',
        'sf19': 'SF19',
        'sf23': 'SF23',
        'f1500': 'F1500',
        'f3500': 'F3500',
        'n100': 'N100',
        'n200': 'N200',
        'n300': 'N300',
        'n400': 'N400',
        'n500': 'N500',
        'n600': 'N600',
        'n700': 'N700',
        'n800': 'N800',
        'n900': 'N900',
        'n1000': 'N1000'
      };
      return categories[value] || formatValue(value);
    };

    const formatTireCompound = (value: string) => {
      const compounds: { [key: string]: string } = {
        'unrestricted': 'Unrestricted',
        'comfort_hard': 'Comfort Hard',
        'comfort_medium': 'Comfort Medium',
        'comfort_soft': 'Comfort Soft',
        'sport_hard': 'Sport Hard',
        'sport_medium': 'Sport Medium',
        'sport_soft': 'Sport Soft',
        'racing_hard': 'Racing Hard',
        'racing_medium': 'Racing Medium',
        'racing_soft': 'Racing Soft',
        'racing_intermediate': 'Racing Intermediate',
        'racing_wet': 'Racing Wet'
      };
      return compounds[value] || formatValue(value);
    };

    const formatWeather = (value: string) => {
      const weatherOptions: { [key: string]: string } = {
        'depends_on_race': '🏁 Depends on each race',
        'clear': 'Clear',
        'cloudy': 'Cloudy',
        'rain': 'Rain',
        'heavy_rain': 'Heavy Rain',
        'variable': 'Variable'
      };
      return weatherOptions[value] || formatValue(value);
    };

    const formatTimeOfDay = (value: string) => {
      const timeOptions: { [key: string]: string } = {
        'depends_on_race': '🏁 Depends on each race',
        'morning': 'Morning',
        'noon': 'Noon',
        'afternoon': 'Afternoon',
        'evening': 'Evening',
        'night': 'Night'
      };
      return timeOptions[value] || formatValue(value);
    };

    return {
      vehicle: {
        car_category: formatCategory(lobbySettings.car_category),
        power_limit: formatValue(lobbySettings.power_limit ? `${lobbySettings.power_limit} HP` : ''),
        weight_limit: formatValue(lobbySettings.weight_limit ? `${lobbySettings.weight_limit} kg` : ''),
        pp_limit: formatValue(lobbySettings.pp_limit ? `${lobbySettings.pp_limit} PP` : ''),
        tire_compound: formatTireCompound(lobbySettings.tire_compound),
        fuel_consumption: formatValue(lobbySettings.fuel_consumption),
        tire_wear: formatValue(lobbySettings.tire_wear),
        refuel_rate: formatValue(lobbySettings.refuel_rate ? `${lobbySettings.refuel_rate} L/s` : '')
      },
      race: {
        start_type: formatValue(lobbySettings.start_type?.replace('_', ' ')),
        grid_order: formatValue(lobbySettings.grid_order?.replace('_', ' ')),
        boost: formatValue(lobbySettings.boost),
        slipstream: formatValue(lobbySettings.slipstream),
        off_track_grip: formatValue(lobbySettings.off_track_grip?.replace('_', ' '))
      },
      track: {
        weather: formatWeather(lobbySettings.weather),
        time_of_day: formatTimeOfDay(lobbySettings.time_of_day),
        time_progression: formatValue(lobbySettings.time_progression),
        surface_water: lobbySettings.surface_water ? 'Enabled' : 'Disabled',
        track_limits: lobbySettings.track_limits ? 'Enabled' : 'Disabled'
      },
      assists: {
        driving_aids: formatValue(lobbySettings.driving_aids),
        abs: formatValue(lobbySettings.abs),
        tcs: formatValue(lobbySettings.tcs),
        asm: formatValue(lobbySettings.asm),
        transmission: formatValue(lobbySettings.transmission),
        driving_line: formatValue(lobbySettings.driving_line?.replace('_', ' ')),
        braking_indicator: formatValue(lobbySettings.braking_indicator),
        ghosting: formatValue(lobbySettings.ghosting),
        penalties: formatValue(lobbySettings.penalties)
      }
    };
  };

  // Handle edit
  const handleEdit = (tournament: Tournament) => {
    setEditingTournament(tournament);
    setFormData({
      name: tournament.name,
      date_start: tournament.date_start.split('T')[0], // Convert to YYYY-MM-DD
      date_finish: tournament.date_finish.split('T')[0],
      rules: tournament.rules || '',
      settings: tournament.settings || '',
      points_systems: tournament.points_systems || [],
      drop_one_rule: tournament.drop_one_rule || false,
      lobby_settings: convertLobbySettings(tournament.lobby_settings)
    });
    setIsModalOpen(true);
  };

  // Handle delete
  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this tournament?')) {
      try {
        await deleteTournament(id);
        refetch();
      } catch (error) {
        console.error('Error deleting tournament:', error);
        alert('Error deleting tournament. Please try again.');
      }
    }
  };

  // Handle disable/enable tournament
  const handleToggleStatus = async (tournament: Tournament) => {
    const newStatus = tournament.status === 'disabled' ? 'active' : 'disabled';
    const action = newStatus === 'disabled' ? 'disable' : 'enable';
    
    if (confirm(`Are you sure you want to ${action} this tournament?`)) {
      try {
        await updateTournament(tournament.id, {
          name: tournament.name,
          date_start: tournament.date_start.split('T')[0],
          date_finish: tournament.date_finish.split('T')[0],
          rules: tournament.rules || '',
          settings: tournament.settings || '',
          status: newStatus
        });
        refetch();
      } catch (error) {
        console.error(`Error ${action}ing tournament:`, error);
        alert(`Error ${action}ing tournament. Please try again.`);
      }
    }
  };

  // Handle create new
  const handleCreateNew = () => {
    setEditingTournament(null);
    setFormData({ 
      name: '', 
      date_start: '', 
      date_finish: '', 
      rules: '', 
      settings: '', 
      points_systems: [],
      drop_one_rule: false,
      lobby_settings: getDefaultLobbySettings()
    });
    setIsModalOpen(true);
  };

  // Handle view details
  const handleViewDetails = (tournament: Tournament) => {
    setViewingTournament(tournament);
    setIsViewModalOpen(true);
  };

  // Handle manage registrations
  const handleManageRegistrations = (tournament: Tournament) => {
    setSelectedTournamentForRegistration(tournament);
    setSelectedDriver(0);
    setRegistrationTab('drivers'); // Reset to drivers tab
    setIsRegistrationModalOpen(true);
  };

  // Handle view tournament standings
  const handleViewStandings = (tournament: Tournament) => {
    setSelectedTournamentForStandings(tournament);
    setIsStandingsModalOpen(true);
  };

  // Handle card click (excluding buttons)
  const handleCardClick = (e: React.MouseEvent, tournament: Tournament) => {
    // Check if click was on a button or inside a button
    const target = e.target as HTMLElement;
    if (target.closest('button')) {
      return; // Don't open standings if clicking on a button
    }
    handleViewStandings(tournament);
  };

  // Handle driver registration submission
  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournamentForRegistration || !selectedDriver) {
      alert('Please select a driver');
      return;
    }

    setIsRegistrationSubmitting(true);
    try {
      const result = await createDriverTournament({
        id_tournament: selectedTournamentForRegistration.id,
        id_driver: selectedDriver
      });
      
      console.log('Registration successful:', result);
      await refetchRegistrations();
      // Don't close modal, just reset driver selection
      setSelectedDriver(0);
      alert('Driver registered successfully!');
    } catch (error: unknown) {
      console.error('Error registering driver:', error);
      
      // Better error handling
      if (error instanceof Error) {
        if (error.message.includes('400')) {
          alert('Driver is already registered in this tournament');
        } else if (error.message.includes('404')) {
          alert('Driver or tournament not found');
        } else {
          alert(`Error registering driver: ${error.message}`);
        }
      } else {
        alert('Unknown error occurred while registering driver. Please try again.');
      }
    } finally {
      setIsRegistrationSubmitting(false);
    }
  };

  // Handle remove driver registration
  const handleRemoveRegistration = async (registrationId: number, driverName: string) => {
    if (!confirm(`Are you sure you want to remove ${driverName} from this tournament?`)) return;
    
    try {
      await deleteDriverTournament(registrationId);
      await refetchRegistrations();
    } catch (error) {
      console.error('Error removing driver:', error);
      alert('Error removing driver. Please try again.');
    }
  };

  // Get registrations for a specific tournament
  const getTournamentRegistrations = (tournamentId: number) => {
    if (!driverTournaments) {
      return [];
    }
    
    const registrations = driverTournaments.filter(dt => dt.id_tournament === tournamentId);
    return registrations;
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <HairpinLogo width={50} height={50} />
              <div>
                <h1 className="text-xl font-bold text-dark-500">Hairpin Racing</h1>
                <p className="text-gray-500 text-sm">Tournament Management</p>
              </div>
            </div>
            <Link 
              href="/" 
              className="inline-flex items-center px-4 py-2 bg-gray-100 text-dark-500 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <svg className="mr-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-dark-500 mb-2">Tournament Management</h2>
          <p className="text-gray-600">Create and organize tournaments, establish rules, dates and manage registrations.</p>
        </div>

        {/* Action Bar */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center space-x-4">
              <button 
                onClick={handleCreateNew}
                className="bg-accent-500 text-white px-6 py-2 rounded-lg hover:bg-accent-600 transition-colors font-medium"
              >
                + Create Tournament
              </button>
            </div>
            <div className="flex items-center space-x-4">
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'upcoming' | 'finished')}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="upcoming">Upcoming</option>
                <option value="finished">Finished</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tournaments Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {loading ? (
            <div className="col-span-full text-center text-gray-500 py-8">
              Loading tournaments...
            </div>
          ) : error ? (
            <div className="col-span-full text-center text-red-500 py-8">
              Error loading tournaments: {error}
            </div>
          ) : filteredTournaments && filteredTournaments.length > 0 ? (
            filteredTournaments.map((tournament) => {
              const startDate = new Date(tournament.date_start);
              const endDate = new Date(tournament.date_finish);
              const tournamentStatus = getTournamentStatus(tournament);
              
              let status = 'Upcoming';
              let statusColor = 'bg-blue-100 text-blue-800';
              
              // Check if tournament is disabled first
              if (tournament.status === 'disabled') {
                status = 'Disabled';
                statusColor = 'bg-red-100 text-red-800';
              } else if (tournamentStatus === 'active') {
                status = 'Active';
                statusColor = 'bg-green-100 text-green-800';
              } else if (tournamentStatus === 'finished') {
                status = 'Finished';
                statusColor = 'bg-gray-100 text-gray-800';
              }
              
              return (
                <div 
                  key={tournament.id} 
                  className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden hover:shadow-xl transition-shadow cursor-pointer"
                  onClick={(e) => handleCardClick(e, tournament)}
                >
                  {/* Tournament Header */}
                  <div className="p-6 border-b border-gray-100">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-bold text-dark-500">{tournament.name}</h3>
                      </div>
                      <div className="flex items-center space-x-2">
                        {/* Edit Icon */}
                        <button 
                          onClick={() => handleEdit(tournament)}
                          className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Tournament"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        {/* Delete Icon */}
                        <button 
                          onClick={() => handleDelete(tournament.id)}
                          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Tournament"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                        {/* Status Badge */}
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusColor}`}>
                          {status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tournament Details */}
                  <div className="p-6">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Start:</span>
                        <span className="text-sm font-medium text-dark-500">{startDate.toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">End:</span>
                        <span className="text-sm font-medium text-dark-500">{endDate.toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Created:</span>
                        <span className="text-sm font-bold text-accent-500">{new Date(tournament.created_at).toLocaleDateString()}</span>
                      </div>
                      {tournament.rules && (
                        <div className="pt-2 border-t border-gray-100">
                          <span className="text-sm text-gray-600 block mb-1">Rules:</span>
                          <p className="text-xs text-gray-500 line-clamp-2">{tournament.rules}</p>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex space-x-2">
                      <button 
                        onClick={() => handleViewDetails(tournament)}
                        className="flex-1 bg-accent-500 text-white py-2 px-4 rounded-lg hover:bg-accent-600 transition-colors text-sm font-medium"
                      >
                        View Details
                      </button>
                      <button 
                        onClick={() => handleManageRegistrations(tournament)}
                        className="flex-1 bg-brown-500 text-white py-2 px-3 rounded-lg hover:bg-brown-600 transition-colors text-sm font-medium"
                      >
                        Registrations
                      </button>
                      <button 
                        onClick={() => handleToggleStatus(tournament)}
                        className={`flex-1 py-2 px-4 rounded-lg transition-colors text-sm font-medium ${
                          tournament.status === 'disabled' 
                            ? 'bg-green-100 text-green-600 hover:bg-green-200' 
                            : 'bg-orange-100 text-orange-600 hover:bg-orange-200'
                        }`}
                      >
                        {tournament.status === 'disabled' ? 'Enable' : 'Disable'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : tournaments && tournaments.length > 0 ? (
            <div className="col-span-full text-center py-12">
              <div className="max-w-md mx-auto">
                <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {statusFilter === 'all' 
                    ? 'No tournaments found' 
                    : `No ${statusFilter} tournaments found`}
                </h3>
                <p className="text-gray-500 mb-6">
                  {statusFilter === 'all' 
                    ? 'Try selecting a different filter or create a new tournament.' 
                    : `There are no tournaments with "${statusFilter}" status.`}
                </p>
                {statusFilter === 'all' && (
                  <button
                    onClick={handleCreateNew}
                    className="bg-accent-500 text-white px-6 py-2 rounded-lg hover:bg-accent-600 transition-colors font-medium"
                  >
                    + Create Your First Tournament
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="col-span-full text-center py-12">
              <div className="max-w-md mx-auto">
                <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No tournaments yet</h3>
                <p className="text-gray-500 mb-6">Get started by creating your first tournament.</p>
                <button
                  onClick={handleCreateNew}
                  className="bg-accent-500 text-white px-6 py-2 rounded-lg hover:bg-accent-600 transition-colors font-medium"
                >
                  + Create Your First Tournament
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-accent-500/10 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Tournaments</p>
                <p className="text-2xl font-bold text-dark-500">{tournaments?.length || 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-primary-500/10 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-primary-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active</p>
                <p className="text-2xl font-bold text-dark-500">
                  {tournaments?.filter(t => getTournamentStatus(t) === 'active').length || 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-brown-500/10 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-brown-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Upcoming</p>
                <p className="text-2xl font-bold text-dark-500">
                  {tournaments?.filter(t => getTournamentStatus(t) === 'upcoming').length || 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Finished</p>
                <p className="text-2xl font-bold text-dark-500">
                  {tournaments?.filter(t => getTournamentStatus(t) === 'finished').length || 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Tournament Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-semibold text-dark-500">
                {editingTournament ? 'Edit Tournament' : 'Create New Tournament'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tournament Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
                    placeholder="Enter tournament name"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={formData.date_start}
                    onChange={(e) => setFormData({ ...formData, date_start: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={formData.date_finish}
                    onChange={(e) => setFormData({ ...formData, date_finish: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              {/* Text Areas Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tournament Rules
                  </label>
                  <textarea
                    value={formData.rules}
                    onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
                    placeholder="Enter tournament rules (e.g., FIA GT3 regulations, no assists allowed, etc.)"
                    rows={3}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tournament Settings
                  </label>
                  <textarea
                    value={formData.settings}
                    onChange={(e) => setFormData({ ...formData, settings: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent"
                    placeholder="Enter tournament settings (e.g., race distance, weather conditions, tire restrictions, etc.)"
                    rows={3}
                  />
                </div>
              </div>

              {/* Drop One Rule Configuration */}
              <div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="drop_one_rule"
                    checked={formData.drop_one_rule}
                    onChange={(e) => setFormData({ ...formData, drop_one_rule: e.target.checked })}
                    className="w-4 h-4 text-accent-600 bg-gray-100 border-gray-300 rounded focus:ring-accent-500 focus:ring-2"
                  />
                  <label htmlFor="drop_one_rule" className="text-sm font-medium text-gray-700">
                    Drop One Rule
                  </label>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  🏆 When enabled, each driver's lowest score will be excluded from the championship calculation
                </p>
              </div>

              {/* Lobby Settings Configuration */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowLobbySettings(true)}
                  className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <span>⚙️</span>
                  <span>Configurar Lobby Settings GT7</span>
                </button>
                <p className="text-xs text-gray-500 mt-1">
                  🏁 Configure car restrictions, race settings, track conditions, and penalties for GT7 lobbies
                </p>
              </div>

              {/* Points Systems Configuration */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Points Systems Configuration
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const newSystem = {
                        name: '',
                        description: '',
                        points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0]
                      };
                      setFormData({ 
                        ...formData, 
                        points_systems: [...formData.points_systems, newSystem] 
                      });
                    }}
                    className="px-3 py-1 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    + Add System
                  </button>
                </div>
                
                <div className="space-y-4 max-h-80 overflow-y-auto">
                  {formData.points_systems.map((system, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      <div className="flex justify-between items-start mb-3">
                        <h4 className="text-sm font-medium text-gray-800">System #{index + 1}</h4>
                        <button
                          type="button"
                          onClick={() => {
                            const newSystems = formData.points_systems.filter((_, i) => i !== index);
                            setFormData({ ...formData, points_systems: newSystems });
                          }}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          Remove
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Name *</label>
                          <input
                            type="text"
                            value={system.name}
                            onChange={(e) => {
                              const newSystems = [...formData.points_systems];
                              newSystems[index] = { ...system, name: e.target.value };
                              setFormData({ ...formData, points_systems: newSystems });
                            }}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-accent-500 focus:border-transparent"
                            placeholder="e.g., Main Race, Sprint"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                          <input
                            type="text"
                            value={system.description}
                            onChange={(e) => {
                              const newSystems = [...formData.points_systems];
                              newSystems[index] = { ...system, description: e.target.value };
                              setFormData({ ...formData, points_systems: newSystems });
                            }}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-accent-500 focus:border-transparent"
                            placeholder="e.g., Standard F1 points"
                          />
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">Points Distribution (Positions 1-16)</label>
                        <div className="grid grid-cols-8 gap-2">
                          {system.points.map((points, pointIndex) => (
                            <div key={pointIndex} className="flex items-center space-x-1">
                              <span className="text-xs text-gray-500 w-6">P{pointIndex + 1}:</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={points}
                                onChange={(e) => {
                                  const newSystems = [...formData.points_systems];
                                  const newPoints = [...system.points];
                                  newPoints[pointIndex] = Number(e.target.value) || 0;
                                  newSystems[index] = { ...system, points: newPoints };
                                  setFormData({ ...formData, points_systems: newSystems });
                                }}
                                className="w-12 px-1 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-accent-500 focus:border-transparent"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {formData.points_systems.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <p className="text-sm">No points systems configured yet.</p>
                      <p className="text-xs">Click "Add System" to create your first points system.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 px-4 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2 px-4 bg-accent-500 text-white rounded-lg hover:bg-accent-600 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : (editingTournament ? 'Update' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tournament Details Modal */}
      {isViewModalOpen && viewingTournament && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-dark-500">Tournament Details</h3>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Tournament Header */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between items-start mb-4">
                  <h4 className="text-lg font-bold text-dark-500">{viewingTournament.name}</h4>
                  <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                    getTournamentStatus(viewingTournament) === 'active' 
                      ? 'bg-green-100 text-green-800'
                      : getTournamentStatus(viewingTournament) === 'finished'
                      ? 'bg-gray-100 text-gray-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}>
                    {getTournamentStatus(viewingTournament) === 'active' ? 'Active' : 
                     getTournamentStatus(viewingTournament) === 'finished' ? 'Finished' : 'Upcoming'}
                  </span>
                </div>
              </div>

              {/* Tournament Information */}
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Start Date</label>
                      <p className="text-dark-500 font-medium">
                        {new Date(viewingTournament.date_start).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">End Date</label>
                      <p className="text-dark-500 font-medium">
                        {new Date(viewingTournament.date_finish).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Created</label>
                      <p className="text-dark-500 font-medium">
                        {new Date(viewingTournament.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Duration</label>
                      <p className="text-dark-500 font-medium">
                        {Math.ceil((new Date(viewingTournament.date_finish).getTime() - new Date(viewingTournament.date_start).getTime()) / (1000 * 60 * 60 * 24))} days
                      </p>
                    </div>
                  </div>
                </div>

                {/* Rules Section */}
                {viewingTournament.rules && (
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">Tournament Rules</label>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="max-h-40 overflow-y-auto">
                        <p className="text-dark-500 whitespace-pre-wrap leading-relaxed">
                          {viewingTournament.rules}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Settings Section */}
                {viewingTournament.settings && (
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">Tournament Settings</label>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="max-h-40 overflow-y-auto">
                        <p className="text-dark-500 whitespace-pre-wrap leading-relaxed">
                          {viewingTournament.settings}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* GT7 Lobby Settings Section */}
                {viewingTournament.lobby_settings && (
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">🏁 GT7 Lobby Settings</label>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      {(() => {
                        const formatted = formatLobbySettingsForDisplay(viewingTournament.lobby_settings);
                        if (!formatted) return <p className="text-gray-500">No lobby settings configured</p>;
                        
                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            {/* Vehicle Settings */}
                            <div>
                              <h5 className="font-semibold text-gray-800 mb-2 flex items-center">
                                <span className="mr-2">🚗</span>Vehicle Settings
                              </h5>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Car Category:</span>
                                  <span className="font-medium">{formatted.vehicle.car_category}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Power Limit:</span>
                                  <span className="font-medium">{formatted.vehicle.power_limit}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Weight Limit:</span>
                                  <span className="font-medium">{formatted.vehicle.weight_limit}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">PP Limit:</span>
                                  <span className="font-medium">{formatted.vehicle.pp_limit}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Tire Compound:</span>
                                  <span className="font-medium">{formatted.vehicle.tire_compound}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Fuel Consumption:</span>
                                  <span className="font-medium">{formatted.vehicle.fuel_consumption}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Tire Wear:</span>
                                  <span className="font-medium">{formatted.vehicle.tire_wear}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Refuel Rate:</span>
                                  <span className="font-medium">{formatted.vehicle.refuel_rate}</span>
                                </div>
                              </div>
                            </div>

                            {/* Race Settings */}
                            <div>
                              <h5 className="font-semibold text-gray-800 mb-2 flex items-center">
                                <span className="mr-2">🏁</span>Race Settings
                              </h5>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Start Type:</span>
                                  <span className="font-medium">{formatted.race.start_type}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Grid Order:</span>
                                  <span className="font-medium">{formatted.race.grid_order}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Boost:</span>
                                  <span className="font-medium">{formatted.race.boost}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Slipstream:</span>
                                  <span className="font-medium">{formatted.race.slipstream}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Off-Track Grip:</span>
                                  <span className="font-medium">{formatted.race.off_track_grip}</span>
                                </div>
                              </div>
                            </div>

                            {/* Track Settings */}
                            <div>
                              <h5 className="font-semibold text-gray-800 mb-2 flex items-center">
                                <span className="mr-2">🌍</span>Track Settings
                              </h5>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Weather:</span>
                                  <span className="font-medium">{formatted.track.weather}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Time of Day:</span>
                                  <span className="font-medium">{formatted.track.time_of_day}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Time Progression:</span>
                                  <span className="font-medium">{formatted.track.time_progression}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Surface Water:</span>
                                  <span className="font-medium">{formatted.track.surface_water}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Track Limits:</span>
                                  <span className="font-medium">{formatted.track.track_limits}</span>
                                </div>
                              </div>
                            </div>

                            {/* Assists & Penalties */}
                            <div>
                              <h5 className="font-semibold text-gray-800 mb-2 flex items-center">
                                <span className="mr-2">🛡️</span>Assists & Penalties
                              </h5>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Driving Aids:</span>
                                  <span className="font-medium">{formatted.assists.driving_aids}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">ABS:</span>
                                  <span className="font-medium">{formatted.assists.abs}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">TCS:</span>
                                  <span className="font-medium">{formatted.assists.tcs}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">ASM:</span>
                                  <span className="font-medium">{formatted.assists.asm}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Transmission:</span>
                                  <span className="font-medium">{formatted.assists.transmission}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Driving Line:</span>
                                  <span className="font-medium">{formatted.assists.driving_line}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Braking Indicator:</span>
                                  <span className="font-medium">{formatted.assists.braking_indicator}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Ghosting:</span>
                                  <span className="font-medium">{formatted.assists.ghosting}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Penalties:</span>
                                  <span className="font-medium">{formatted.assists.penalties}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {!viewingTournament.rules && !viewingTournament.settings && !viewingTournament.lobby_settings && (
                  <div className="text-center py-8">
                    <div className="text-gray-400 mb-2">
                      <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <p className="text-gray-500">No additional rules, settings, or lobby configuration defined for this tournament.</p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-8 pt-6 border-t border-gray-200 flex space-x-3">
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    handleEdit(viewingTournament);
                  }}
                  className="flex-1 bg-accent-500 text-white py-2 px-4 rounded-lg hover:bg-accent-600 transition-colors font-medium"
                >
                  Edit Tournament
                </button>
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    handleManageRegistrations(viewingTournament);
                  }}
                  className="flex-1 bg-brown-500 text-white py-2 px-4 rounded-lg hover:bg-brown-600 transition-colors font-medium"
                >
                  Manage Registrations
                </button>
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="flex-1 border border-gray-300 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Driver Registration Modal */}
      {isRegistrationModalOpen && selectedTournamentForRegistration && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <div>
                <h3 className="text-xl font-bold text-dark-500">Tournament Management</h3>
                <p className="text-gray-600">{selectedTournamentForRegistration.name}</p>
              </div>
              <button
                onClick={() => setIsRegistrationModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="border-b border-gray-200">
              <nav className="flex space-x-8 px-6">
                <button
                  onClick={() => setRegistrationTab('drivers')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    registrationTab === 'drivers'
                      ? 'border-brown-500 text-brown-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Driver Registrations
                </button>
                <button
                  onClick={() => setRegistrationTab('pairs')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    registrationTab === 'pairs'
                      ? 'border-brown-500 text-brown-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Tournament Pairs
                </button>
              </nav>
            </div>

            <div className="p-4 overflow-y-auto max-h-[calc(90vh-220px)]">
              {registrationTab === 'drivers' ? (
                <>
                  {/* Loading State */}
                  {loadingDriverTournaments && (
                    <div className="text-center py-4 text-gray-500">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brown-500 mx-auto mb-2"></div>
                      <p>Loading registrations...</p>
                    </div>
                  )}
                  
                  {/* Error State */}
                  {errorDriverTournaments && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                      <div className="flex">
                        <svg className="w-5 h-5 text-red-400 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        <div>
                          <h4 className="text-sm font-medium text-red-800">Error loading registrations</h4>
                          <p className="text-sm text-red-700 mt-1">{errorDriverTournaments}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Add New Registration Form - only show when not loading */}
                  {!loadingDriverTournaments && (
                    <div className="bg-gray-50 rounded-lg p-3 mb-4">
                    <h4 className="text-lg font-semibold text-dark-500 mb-2">Register New Driver</h4>
                    
                    {(() => {
                      const tournamentRegistrations = getTournamentRegistrations(selectedTournamentForRegistration.id);
                      const registeredDriverIds = new Set(tournamentRegistrations.map(reg => reg.id_driver));
                      
                      const availableDrivers = drivers?.filter(driver => 
                        driver.active && !registeredDriverIds.has(driver.id)
                      ) || [];
                      
                      if (availableDrivers.length === 0) {
                        return (
                          <div className="text-center py-4 text-gray-500">
                            <p>No drivers available for registration.</p>
                            <p className="text-sm">All active drivers are already registered in this tournament.</p>
                          </div>
                        );
                      }
                      
                      return (
                        <form onSubmit={handleRegistrationSubmit} className="flex items-end gap-4">
                          <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Select Driver ({availableDrivers.length} available)
                            </label>
                            <select
                              value={selectedDriver}
                              onChange={(e) => setSelectedDriver(Number(e.target.value))}
                              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                              required
                            >
                              <option value={0}>Choose a driver...</option>
                              {availableDrivers.map((driver) => (
                                <option key={driver.id} value={driver.id}>
                                  {driver.discord_display_name || driver.discord_username || driver.name_discord} ({driver.name_gt7})
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="submit"
                            className="bg-brown-500 text-white px-6 py-2 rounded-lg hover:bg-brown-600 transition-colors font-medium disabled:opacity-50"
                            disabled={isRegistrationSubmitting || selectedDriver === 0}
                          >
                            {isRegistrationSubmitting ? 'Registering...' : 'Register'}
                          </button>
                        </form>
                      );
                    })()}
                  </div>
                  )}

                  {/* Current Registrations - only show when not loading */}
                  {!loadingDriverTournaments && (
                  <div>
                    <h4 className="text-lg font-semibold text-dark-500 mb-2">
                      Registered Drivers ({getTournamentRegistrations(selectedTournamentForRegistration.id).length})
                    </h4>
                    
                    {getTournamentRegistrations(selectedTournamentForRegistration.id).length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="text-left py-3 px-4 font-medium text-gray-600">#</th>
                              <th className="text-left py-3 px-4 font-medium text-gray-600">Discord Name</th>
                              <th className="text-left py-3 px-4 font-medium text-gray-600">PSN Name</th>
                              <th className="text-left py-3 px-4 font-medium text-gray-600">GT7 Name</th>
                              <th className="text-center py-3 px-4 font-medium text-gray-600">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {getTournamentRegistrations(selectedTournamentForRegistration.id)
                              .map((registration, index) => {
                                // Find the full driver data
                                const fullDriverData = drivers?.find(d => d.id === registration.id_driver);
                                if (!fullDriverData) return null; // Skip if driver not found
                                
                                return (
                                  <tr key={registration.id} className="border-b border-gray-100 hover:bg-gray-50">
                                    <td className="py-3 px-4 text-gray-600">{index + 1}</td>
                                    <td className="py-3 px-4 font-medium text-dark-500">
                                      {fullDriverData.discord_display_name || fullDriverData.discord_username || fullDriverData.name_discord}
                                    </td>
                                    <td className="py-3 px-4 text-gray-600">{fullDriverData.name_psn}</td>
                                    <td className="py-3 px-4 text-gray-600">{fullDriverData.name_gt7}</td>
                                    <td className="py-3 px-4 text-center">
                                      <button 
                                        onClick={() => handleRemoveRegistration(
                                          registration.id, 
                                          fullDriverData.discord_display_name || fullDriverData.discord_username || fullDriverData.name_discord
                                        )}
                                        className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600 transition-colors"
                                      >
                                        Remove
                                      </button>
                                    </td>
                                  </tr>
                                );
                              }).filter(Boolean)}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <p>No drivers registered yet</p>
                        <p className="text-sm">Start by registering drivers above</p>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Info Note */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-6">
                    <div className="flex">
                      <svg className="w-5 h-5 text-blue-400 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <h4 className="text-sm font-medium text-blue-800">Tournament Registration</h4>
                        <p className="text-sm text-blue-700 mt-1">
                          Register drivers for individual competition. Use the "Tournament Pairs" tab to configure pairs for special tournaments.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Tournament Pairs Tab */
                <div>
                  <div className="mb-4">
                    <h4 className="text-lg font-semibold text-dark-500 mb-2">Tournament Pairs Configuration</h4>
                    <p className="text-gray-600 text-sm">
                      Configure pairs for special tournaments where drivers compete both individually and in pairs. 
                      This is separate from individual driver registration.
                    </p>
                  </div>
                  
                  {/* Get registered drivers for this tournament */}
                  {(() => {
                    const tournamentRegistrations = getTournamentRegistrations(selectedTournamentForRegistration.id);
                    const registeredDrivers = tournamentRegistrations
                      .map(reg => drivers?.find(d => d.id === reg.id_driver))
                      .filter(Boolean) as Driver[];

                    if (registeredDrivers.length === 0) {
                      return (
                        <div className="text-center py-8 text-gray-500">
                          <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                          <p className="font-medium">No drivers registered yet</p>
                          <p className="text-sm">Register drivers first in the "Driver Registrations" tab to configure pairs.</p>
                        </div>
                      );
                    }

                    return (
                      <ConfiguradorParejas 
                        torneoId={selectedTournamentForRegistration.id.toString()}
                        inscripciones={registeredDrivers}
                      />
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-4 p-4 border-t border-gray-200">
              <button
                onClick={() => setIsRegistrationModalOpen(false)}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tournament Standings Modal */}
      {isStandingsModalOpen && selectedTournamentForStandings && (
        <TournamentStandingsModal 
          tournament={selectedTournamentForStandings}
          races={races}
          drivers={drivers}
          driverTournaments={driverTournaments}
          onClose={() => setIsStandingsModalOpen(false)}
        />
      )}

      {/* Lobby Settings Modal */}
      {showLobbySettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-gray-900">🏁 GT7 Lobby Settings</h3>
                <button
                  onClick={() => setShowLobbySettings(false)}
                  className="text-gray-400 hover:text-gray-600 text-xl"
                >
                  ×
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Vehicle Settings */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-800 border-b pb-2">🚗 Vehicle Settings</h4>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Car Category</label>
                    <select
                      value={formData.lobby_settings.car_category}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        lobby_settings: { ...prev.lobby_settings, car_category: e.target.value }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                    >
                      <option value="">Not set</option>
                      <option value="depends_on_race">🏁 Depends on each race</option>
                      <option value="all">All Cars</option>
                      <option value="gr1">Gr.1</option>
                      <option value="gr2">Gr.2</option>
                      <option value="gr3">Gr.3</option>
                      <option value="gr4">Gr.4</option>
                      <option value="grb">Gr.B</option>
                      <option value="sf19">SF19</option>
                      <option value="sf23">SF23</option>
                      <option value="f1500">F1500</option>
                      <option value="f3500">F3500</option>
                      <option value="n100">N100</option>
                      <option value="n200">N200</option>
                      <option value="n300">N300</option>
                      <option value="n400">N400</option>
                      <option value="n500">N500</option>
                      <option value="n600">N600</option>
                      <option value="n700">N700</option>
                      <option value="n800">N800</option>
                      <option value="n900">N900</option>
                      <option value="n1000">N1000</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Power Limit (HP)</label>
                      <input
                        type="number"
                        value={formData.lobby_settings.power_limit}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, power_limit: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                        placeholder="No limit"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Weight Limit (kg)</label>
                      <input
                        type="number"
                        value={formData.lobby_settings.weight_limit}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, weight_limit: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                        placeholder="No limit"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">PP Limit</label>
                      <input
                        type="number"
                        value={formData.lobby_settings.pp_limit}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, pp_limit: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                        placeholder="No limit"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tire Compound</label>
                    <select
                      value={formData.lobby_settings.tire_compound}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        lobby_settings: { ...prev.lobby_settings, tire_compound: e.target.value }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                    >
                      <option value="unrestricted">Unrestricted</option>
                      <option value="comfort_hard">Comfort Hard</option>
                      <option value="comfort_medium">Comfort Medium</option>
                      <option value="comfort_soft">Comfort Soft</option>
                      <option value="sport_hard">Sport Hard</option>
                      <option value="sport_medium">Sport Medium</option>
                      <option value="sport_soft">Sport Soft</option>
                      <option value="racing_hard">Racing Hard</option>
                      <option value="racing_medium">Racing Medium</option>
                      <option value="racing_soft">Racing Soft</option>
                      <option value="racing_intermediate">Racing Intermediate</option>
                      <option value="racing_wet">Racing Wet</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Fuel Consumption</label>
                      <select
                        value={formData.lobby_settings.fuel_consumption}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, fuel_consumption: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="x1">x1</option>
                        <option value="x2">x2</option>
                        <option value="x3">x3</option>
                        <option value="x4">x4</option>
                        <option value="x5">x5</option>
                        <option value="x6">x6</option>
                        <option value="x7">x7</option>
                        <option value="x8">x8</option>
                        <option value="x9">x9</option>
                        <option value="x10">x10</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Tire Wear</label>
                      <select
                        value={formData.lobby_settings.tire_wear}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, tire_wear: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="x1">x1</option>
                        <option value="x2">x2</option>
                        <option value="x3">x3</option>
                        <option value="x4">x4</option>
                        <option value="x5">x5</option>
                        <option value="x6">x6</option>
                        <option value="x7">x7</option>
                        <option value="x8">x8</option>
                        <option value="x9">x9</option>
                        <option value="x10">x10</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Refuel Rate</label>
                      <select
                        value={formData.lobby_settings.refuel_rate}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, refuel_rate: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="1">1 L/s</option>
                        <option value="2">2 L/s</option>
                        <option value="3">3 L/s</option>
                        <option value="4">4 L/s</option>
                        <option value="5">5 L/s</option>
                        <option value="6">6 L/s</option>
                        <option value="7">7 L/s</option>
                        <option value="8">8 L/s</option>
                        <option value="9">9 L/s</option>
                        <option value="10">10 L/s</option>
                        <option value="11">11 L/s</option>
                        <option value="12">12 L/s</option>
                        <option value="13">13 L/s</option>
                        <option value="14">14 L/s</option>
                        <option value="15">15 L/s</option>
                        <option value="16">16 L/s</option>
                        <option value="17">17 L/s</option>
                        <option value="18">18 L/s</option>
                        <option value="19">19 L/s</option>
                        <option value="20">20 L/s</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Race Settings */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-800 border-b pb-2">🏁 Race Settings</h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Type</label>
                      <select
                        value={formData.lobby_settings.start_type}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, start_type: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="grid">Grid Start</option>
                        <option value="rolling">Rolling Start</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Grid Order</label>
                      <select
                        value={formData.lobby_settings.grid_order}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, grid_order: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="fastest_first">Fastest First</option>
                        <option value="slowest_first">Slowest First</option>
                        <option value="reverse">Reverse</option>
                        <option value="random">Random</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Boost</label>
                      <select
                        value={formData.lobby_settings.boost}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, boost: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="weak">Weak</option>
                        <option value="strong">Strong</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Slipstream</label>
                      <select
                        value={formData.lobby_settings.slipstream}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, slipstream: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="weak">Weak</option>
                        <option value="real">Real</option>
                        <option value="strong">Strong</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Off-Track Grip</label>
                      <select
                        value={formData.lobby_settings.off_track_grip}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, off_track_grip: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="real">Real</option>
                        <option value="low_grip_reduction">Low Grip Reduction</option>
                        <option value="high_grip_reduction">High Grip Reduction</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Track Settings */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-800 border-b pb-2">🌍 Track Settings</h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Weather</label>
                      <select
                        value={formData.lobby_settings.weather}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, weather: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Not set</option>
                        <option value="depends_on_race">🏁 Depends on each race</option>
                        <option value="clear">Clear</option>
                        <option value="cloudy">Cloudy</option>
                        <option value="rain">Rain</option>
                        <option value="heavy_rain">Heavy Rain</option>
                        <option value="variable">Variable</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Time of Day</label>
                      <select
                        value={formData.lobby_settings.time_of_day}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, time_of_day: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Not set</option>
                        <option value="depends_on_race">🏁 Depends on each race</option>
                        <option value="morning">Morning</option>
                        <option value="noon">Noon</option>
                        <option value="afternoon">Afternoon</option>
                        <option value="evening">Evening</option>
                        <option value="night">Night</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Time Progression</label>
                    <select
                      value={formData.lobby_settings.time_progression}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        lobby_settings: { ...prev.lobby_settings, time_progression: e.target.value }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                    >
                      <option value="1x">1x</option>
                      <option value="2x">2x</option>
                      <option value="5x">5x</option>
                      <option value="10x">10x</option>
                      <option value="15x">15x</option>
                      <option value="20x">20x</option>
                      <option value="30x">30x</option>
                      <option value="60x">60x</option>
                    </select>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="surface_water"
                        checked={formData.lobby_settings.surface_water}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, surface_water: e.target.checked }
                        }))}
                        className="w-4 h-4 text-accent-600 bg-gray-100 border-gray-300 rounded focus:ring-accent-500 focus:ring-2"
                      />
                      <label htmlFor="surface_water" className="text-sm font-medium text-gray-700">
                        Surface Water
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="track_limits"
                        checked={formData.lobby_settings.track_limits}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, track_limits: e.target.checked }
                        }))}
                        className="w-4 h-4 text-accent-600 bg-gray-100 border-gray-300 rounded focus:ring-accent-500 focus:ring-2"
                      />
                      <label htmlFor="track_limits" className="text-sm font-medium text-gray-700">
                        Track Limits
                      </label>
                    </div>
                  </div>
                </div>

                {/* Assists & Penalties */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-800 border-b pb-2">🛡️ Assists & Penalties</h4>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Driving Aids</label>
                    <select
                      value={formData.lobby_settings.driving_aids}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        lobby_settings: { ...prev.lobby_settings, driving_aids: e.target.value }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                    >
                      <option value="">Select...</option>
                      <option value="prohibited">Prohibited</option>
                      <option value="optional">Optional</option>
                      <option value="required">Required</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">ABS (Anti-lock Braking System)</label>
                      <select
                        value={formData.lobby_settings.abs}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, abs: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="weak">Weak</option>
                        <option value="default">Default</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Traction Control (TCS)</label>
                      <select
                        value={formData.lobby_settings.tcs}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, tcs: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="on">On</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Active Stability Management (ASM)</label>
                      <select
                        value={formData.lobby_settings.asm}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, asm: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="on">On</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Transmission</label>
                      <select
                        value={formData.lobby_settings.transmission}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, transmission: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="manual">Manual</option>
                        <option value="automatic">Automatic</option>
                        <option value="any">Any</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Driving Line</label>
                      <select
                        value={formData.lobby_settings.driving_line}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, driving_line: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="corners_only">Corners Only</option>
                        <option value="full">Full</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Braking Indicator</label>
                      <select
                        value={formData.lobby_settings.braking_indicator}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, braking_indicator: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="on">On</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Ghosting</label>
                      <select
                        value={formData.lobby_settings.ghosting}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, ghosting: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="on">On</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Penalties</label>
                      <select
                        value={formData.lobby_settings.penalties}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          lobby_settings: { ...prev.lobby_settings, penalties: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                      >
                        <option value="">Select...</option>
                        <option value="off">Off</option>
                        <option value="weak">Weak</option>
                        <option value="strong">Strong</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowLobbySettings(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </ProtectedRoute>
  );
}
