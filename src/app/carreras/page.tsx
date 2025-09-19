"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import HairpinLogo from '@/components/HairpinLogo';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  useRaces, 
  useTournaments, 
  useDrivers,
  useDriverTournaments,
  createRace, 
  updateRace, 
  deleteRace,
  saveRaceResults,
  getRaceResults,
  RaceResult as ApiRaceResult
} from '@/hooks/useApi';

interface RaceFormData {
  tournament_id: number;
  datetime: string;
  track: string;
  round?: number;
  rules?: string;
  settings?: string;
  status: 'scheduled' | 'ongoing' | 'finished' | 'cancelled';
  fast_lap_time?: string;
  fast_lap_driver?: number;
  pole_position_time?: string;
  pole_position_driver?: number;
  // Points configuration
  points_system: string; // Tournament system name or 'custom'
  custom_points?: number[]; // Array of 16 custom points for positions 1-16
  fast_lap_point: boolean;
  pole_position_point: boolean;
  // Race format configuration
  race_format: 'laps' | 'duration';
  laps?: number; // Number of laps if race_format is 'laps'
  duration_minutes?: number; // Duration in minutes if race_format is 'duration'
}

interface RaceResult {
  id_driver: number;
  position: number;
  grid_position: number; // Starting position (renamed from started)
  points: number;
  finish_time?: string;
  best_lap_time?: string;
  pole_position_time?: string; // Pole position time
  car?: string; // Car used in the race
  dns?: boolean; // Did Not Start
  manual_points?: boolean; // True if points are set manually
  race_category?: 'GR1' | 'GR2' | 'GR3' | 'GR4' | null; // Multi-class category
}

// Componente para filas draggables
function SortableTableRow({ result, index, drivers, updateResult, allResults, isMultiClass }: {
  result: RaceResult;
  index: number;
  drivers?: any[];
  updateResult: (driverId: number, field: keyof RaceResult, value: any) => void;
  allResults: RaceResult[];
  isMultiClass?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: result.id_driver });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const driver = drivers?.find(d => d.id === result.id_driver);
  
  // Calculate final position only for non-DNS drivers
  const nonDnsResultsBeforeThis = allResults.slice(0, index).filter(r => !r.dns);
  const finalPosition = result.dns ? null : (nonDnsResultsBeforeThis.length + 1);
  const positionChange = result.grid_position > 0 && finalPosition && finalPosition > 0 
    ? result.grid_position - finalPosition 
    : 0;

  return (
    <tr 
      ref={setNodeRef} 
      style={style}
      {...attributes}
      className={`border-b border-gray-100 hover:bg-gray-50 ${isDragging ? 'bg-blue-50' : ''} ${result.dns ? 'opacity-60 bg-gray-50' : ''}`}
    >
      <td className="py-3 px-2 text-center w-16">
        <div className="flex items-center justify-center">
          {result.dns ? (
            <span className="text-red-500 font-medium text-sm">DNS</span>
          ) : (
            <span className="bg-blue-100 text-blue-800 font-bold text-sm px-2 py-1 rounded-full min-w-[24px]">
              {finalPosition || '-'}
            </span>
          )}
        </div>
      </td>
      <td className="py-3 px-4 text-center">
        <div className="flex items-center justify-center space-x-2">
          <button
            {...listeners}
            className="cursor-grab hover:cursor-grabbing p-1 text-gray-400 hover:text-gray-600"
            title="Arrastra para reordenar"
          >
            ⋮⋮
          </button>
          <input
            type="number"
            min="1"
            value={result.grid_position || ''}
            onChange={(e) => updateResult(result.id_driver, 'grid_position', parseInt(e.target.value) || 0)}
            className="w-16 px-2 py-1 border border-gray-300 rounded text-center focus:ring-2 focus:ring-brown-500"
            placeholder="0"
          />
        </div>
      </td>
      <td className="py-3 px-4 font-medium text-dark-500">{driver?.discord_display_name || driver?.discord_username || driver?.name_gt7}</td>
      <td className="py-3 px-4 text-gray-600">{driver?.name_gt7}</td>
      {isMultiClass && (
        <td className="py-3 px-4 text-center">
          <select
            value={result.race_category || ''}
            onChange={(e) => updateResult(result.id_driver, 'race_category', e.target.value || null)}
            className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brown-500 bg-white"
          >
            <option value="">Select Category</option>
            <option value="GR1">GR1</option>
            <option value="GR2">GR2</option>
            <option value="GR3">GR3</option>
            <option value="GR4">GR4</option>
          </select>
        </td>
      )}
      <td className="py-3 px-4 text-center">
        {/* Points section with manual override option */}
        <div className="space-y-2">
          <div className="flex items-center justify-center space-x-2">
            <input
              type="checkbox"
              checked={result.manual_points || false}
              onChange={(e) => updateResult(result.id_driver, 'manual_points', e.target.checked)}
              disabled={result.dns}
              className={`w-4 h-4 text-orange-600 bg-gray-100 border-gray-300 rounded focus:ring-orange-500 focus:ring-2 ${result.dns ? 'opacity-50 cursor-not-allowed' : ''}`}
              title="Enable manual points override"
            />
            <span className="text-xs text-gray-600">Manual</span>
          </div>
          
          {result.manual_points && !result.dns ? (
            <input
              type="number"
              min="0"
              max="50"
              value={result.points || 0}
              onChange={(e) => updateResult(result.id_driver, 'points', parseInt(e.target.value) || 0)}
              className="w-16 px-2 py-1 border border-orange-300 rounded text-center focus:ring-2 focus:ring-orange-500 bg-orange-50"
              placeholder="0"
            />
          ) : (
            <div className="flex items-center justify-center">
              <span className={`font-medium px-2 py-1 rounded text-sm ${
                result.dns 
                  ? 'text-red-600 bg-red-50' 
                  : 'text-blue-700 bg-blue-50'
              }`}>
                {result.dns ? 'DNS (0 pts)' : 'Auto-calculated'}
              </span>
            </div>
          )}
        </div>
      </td>
      <td className="py-3 px-4 text-center">
        <input
          type="checkbox"
          checked={result.dns || false}
          onChange={(e) => updateResult(result.id_driver, 'dns', e.target.checked)}
          className="w-4 h-4 text-red-600 bg-gray-100 border-gray-300 rounded focus:ring-red-500 focus:ring-2"
        />
      </td>
      <td className="py-3 px-4">
        <input
          type="text"
          value={result.car || ''}
          onChange={(e) => updateResult(result.id_driver, 'car', e.target.value)}
          className="w-32 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brown-500"
          placeholder="e.g., McLaren 720S"
        />
      </td>
      <td className="py-3 px-4">
        <input
          type="text"
          value={result.dns ? '' : (result.pole_position_time || '')}
          onChange={(e) => updateResult(result.id_driver, 'pole_position_time', e.target.value)}
          disabled={result.dns}
          className={`w-24 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brown-500 ${result.dns ? 'bg-gray-100 cursor-not-allowed' : ''}`}
          placeholder={result.dns ? "DNS" : "mm:ss.xxx"}
        />
      </td>
      <td className="py-3 px-4">
        <input
          type="text"
          value={result.dns ? '' : (result.best_lap_time || '')}
          onChange={(e) => updateResult(result.id_driver, 'best_lap_time', e.target.value)}
          disabled={result.dns}
          className={`w-24 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brown-500 ${result.dns ? 'bg-gray-100 cursor-not-allowed' : ''}`}
          placeholder={result.dns ? "DNS" : "mm:ss.xxx"}
        />
      </td>
    </tr>
  );
}

export default function RacesPage() {
  // Helper function to parse datetime and treat it as EDT
  const parseAsEDT = (datetimeString: string) => {
    if (!datetimeString) return new Date();
    
    // Simple approach: just parse the datetime and assume it represents EDT time
    // The real fix should be in the backend storage, but for now we'll handle display
    
    const date = new Date(datetimeString);
    
    // If the stored time is in UTC but should represent EDT, 
    // we need to adjust by adding the timezone difference
    // EDT is UTC-4, so if stored time is UTC, add 4 hours to get display time
    if (datetimeString.endsWith('Z')) {
      date.setHours(date.getHours() + 4);
    }
    
    return date;
  };

  // Lista de pistas de Gran Turismo 7
  const GT7_TRACKS = [
    "24 Heures du Mans Racing Circuit - Full Course",
    "24 Heures du Mans Racing Circuit - No Chicane",
    "Alsace - Village",
    "Alsace - Test Course",
    "Autodrome Lago Maggiore - Full Course",
    "Autodrome Lago Maggiore - Centre",
    "Autodrome Lago Maggiore - East End",
    "Autodrome Lago Maggiore - West End",
    "Autodrome Lago Maggiore - East",
    "Autodrome Lago Maggiore - West",
    "Autódromo de Interlagos - Full Course",
    "Autodromo Nazionale Monza - Full Course",
    "Autodromo Nazionale Monza - No Chicane",
    "Autopolis International Racing Course - Full Course",
    "Autopolis International Racing Course - Shortcut Course",
    "Blue Moon Bay Speedway - Full Course",
    "Blue Moon Bay Speedway - Infield A",
    "Blue Moon Bay Speedway - Infield B",
    "Brands Hatch - Grand Prix Circuit",
    "Brands Hatch - Indy Circuit",
    "Broad Bean Raceway - Full Course",
    "Circuit de Barcelona-Catalunya - Grand Prix Layout",
    "Circuit de Barcelona-Catalunya - Grand Prix Layout No Chicane",
    "Circuit de Barcelona-Catalunya - National Layout",
    "Circuit de Barcelona-Catalunya - Rallycross Layout",
    "Circuit de la Sarthe",
    "Circuit de la Sarthe - No Chicanes",
    "Circuit de Sainte-Croix - Layout A",
    "Circuit de Sainte-Croix - Layout B",
    "Circuit de Sainte-Croix - Layout C",
    "Circuit de Spa-Francorchamps - Full Course",
    "Circuit de Spa-Francorchamps - 24h Layout",
    "Colorado Springs - Lake",
    "Daytona International Speedway - Tri-Oval",
    "Daytona International Speedway - Road Course",
    "Deep Forest Raceway - Full Course",
    "Dragon Trail - Seaside",
    "Dragon Trail - Gardens",
    "Eiger Nordwand - Full Course",
    "Fishermans Ranch - Full Course",
    "Fuji International Speedway - Full Course",
    "Fuji International Speedway - Short Course",
    "Goodwood Motor Circuit - Full Course",
    "Grand Valley - Highway 1",
    "Grand Valley - South",
    "High Speed Ring - Full Course",
    "Kyoto Driving Park - Yamagiwa",
    "Kyoto Driving Park - Miyabi",
    "Kyoto Driving Park - Yamagiwa + Miyabi",
    "Lake Louise - Tri-Oval",
    "Lake Louise - Short Track",
    "Lake Louise - Long Track",
    "Michelin Raceway Road Atlanta - Full Course",
    "Mount Panorama Circuit - Full Course",
    "Northern Isle Speedway - Full Course",
    "Nürburgring - Nordschleife",
    "Nürburgring - Nordschleife Tourist",
    "Nürburgring - 24h",
    "Nürburgring - Grand Prix",
    "Nürburgring - Endurance",
    "Nürburgring - Sprint",
    "Red Bull Ring - Full Course",
    "Red Bull Ring - Short Track",
    "Sardegna - Road Track A",
    "Sardegna - Road Track B",
    "Sardegna - Road Track C",
    "Sardegna - Windmills Full Course",
    "Silverstone - Grand Prix Circuit",
    "Silverstone - International Circuit",
    "Silverstone - National Circuit",
    "Special Stage Route X - Full Course",
    "Suzuka Circuit - Full Course",
    "Suzuka Circuit - East Course",
    "Tokyo Expressway - Central Clockwise",
    "Tokyo Expressway - East Clockwise",
    "Tokyo Expressway - South Clockwise",
    "Tokyo Expressway - Central Counterclockwise",
    "Tokyo Expressway - East Counterclockwise",
    "Tokyo Expressway - South Counterclockwise",
    "Tokyo Expressway - Central Inner Loop",
    "Tokyo Expressway - Central Outer Loop",
    "Tokyo Expressway - East Outer Loop",
    "Tokyo Expressway - South Inner Loop",
    "Tokyo Expressway - South Outer Loop",
    "Trial Mountain Circuit - Full Course",
    "Tsukuba Circuit - Full Course",
    "Watkins Glen International - Long Course",
    "Watkins Glen International - Short Course",
    "WeatherTech Raceway Laguna Seca - Full Course",
    "Willow Springs International Raceway - Big Willow",
    "Willow Springs International Raceway - Streets of Willow Springs"
  ].sort();

  // Sensores para drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const { data: races, loading, error, refetch } = useRaces();
  const { data: tournaments } = useTournaments();
  const { data: drivers } = useDrivers();
  const { data: driverTournaments, refetch: refetchDriverTournaments } = useDriverTournaments();
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRace, setEditingRace] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'upcoming' | 'ongoing' | 'finished'>('all');
  const [tournamentFilter, setTournamentFilter] = useState<number>(0); // 0 = all tournaments
  const [searchTerm, setSearchTerm] = useState('');
  
  // Results modal states
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);
  const [selectedRaceForResults, setSelectedRaceForResults] = useState<any>(null);
  const [raceResults, setRaceResults] = useState<RaceResult[]>([]);
  const [isSubmittingResults, setIsSubmittingResults] = useState(false);
  const [isEditingResults, setIsEditingResults] = useState(false);
  
  // Results viewing modal states
  const [isViewResultsModalOpen, setIsViewResultsModalOpen] = useState(false);
  const [viewingRaceResults, setViewingRaceResults] = useState<any[]>([]);
  const [racesWithResults, setRacesWithResults] = useState<Set<number>>(new Set());
  
  const [formData, setFormData] = useState<RaceFormData>({
    tournament_id: 0,
    datetime: '',
    track: '',
    round: undefined,
    rules: '',
    settings: '',
    status: 'scheduled',
    fast_lap_time: '',
    fast_lap_driver: undefined,
    pole_position_time: '',
    pole_position_driver: undefined,
    points_system: 'custom',
    custom_points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0],
    fast_lap_point: false,
    pole_position_point: false,
    race_format: 'laps',
    laps: 10,
    duration_minutes: undefined,
  });

  const [loading_action, setLoadingAction] = useState(false);
  const { userRole, isAdmin, canEdit, logout } = useAuth();

  // Points systems
  const MAIN_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
  const SPRINT_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0];

  // Handle tournament change
  const handleTournamentChange = (tournamentId: number) => {
    setFormData(prev => {
      let newPointsSystem = prev.points_system;
      let newCustomPoints = prev.custom_points || MAIN_POINTS;
      
      // If a tournament is selected, try to use its first points system
      if (tournamentId > 0) {
        const selectedTournament = tournaments?.find(t => t.id === tournamentId);
        if (selectedTournament?.points_systems && selectedTournament.points_systems.length > 0) {
          const firstSystem = selectedTournament.points_systems[0];
          newPointsSystem = firstSystem.name;
          newCustomPoints = [...firstSystem.points];
        }
      } else {
        // No tournament selected, default to custom
        newPointsSystem = 'custom';
        newCustomPoints = [...MAIN_POINTS];
      }
      
      return {
        ...prev,
        tournament_id: tournamentId,
        points_system: newPointsSystem,
        custom_points: newCustomPoints
      };
    });
  };

  // Handle points system change
  const handlePointsSystemChange = (system: string) => {
    let newCustomPoints = formData.custom_points || MAIN_POINTS;
    
    // For backward compatibility with hardcoded systems
    if (system === 'main') {
      newCustomPoints = [...MAIN_POINTS];
    } else if (system === 'sprint') {
      newCustomPoints = [...SPRINT_POINTS];
    } else if (system !== 'custom') {
      // It's a tournament system - find the points from the selected tournament
      const selectedTournament = tournaments?.find(t => t.id === formData.tournament_id);
      const tournamentSystem = selectedTournament?.points_systems?.find(ps => ps.name === system);
      if (tournamentSystem) {
        newCustomPoints = [...tournamentSystem.points];
      }
    }
    
    setFormData(prev => ({
      ...prev,
      points_system: system,
      custom_points: newCustomPoints
    }));
  };

  // Handle custom points change
  const handleCustomPointChange = (position: number, points: number) => {
    const newCustomPoints = [...(formData.custom_points || MAIN_POINTS)];
    newCustomPoints[position] = points;
    setFormData(prev => ({
      ...prev,
      custom_points: newCustomPoints
    }));
  };

  const openCreateModal = () => {
    setFormData({
      tournament_id: 0,
      datetime: '',
      track: '',
      round: undefined,
      rules: '',
      settings: '',
      status: 'scheduled',
      fast_lap_time: '',
      fast_lap_driver: undefined,
      pole_position_time: '',
      pole_position_driver: undefined,
      points_system: 'custom',
      custom_points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0],
      fast_lap_point: false,
      pole_position_point: false,
      race_format: 'laps',
      laps: 10,
      duration_minutes: undefined,
    });
    setIsCreateModalOpen(true);
  };

  const openEditModal = (race: any) => {
    setEditingRace(race);
    setFormData({
      tournament_id: race.tournament_id || 0,
      datetime: race.datetime ? new Date(race.datetime).toISOString().slice(0, 16) : '',
      track: race.track || '',
      round: race.round || undefined,
      rules: race.rules || '',
      settings: race.settings || '',
      status: race.status || 'scheduled',
      fast_lap_time: race.fast_lap_time || '',
      fast_lap_driver: race.fast_lap_driver || undefined,
      pole_position_time: race.pole_position_time || '',
      pole_position_driver: race.pole_position_driver || undefined,
      points_system: race.points_system || 'custom',
      custom_points: (() => {
        // Ensure custom_points is properly parsed as an array
        if (Array.isArray(race.custom_points)) {
          return race.custom_points;
        } else if (typeof race.custom_points === 'string') {
          try {
            const parsed = JSON.parse(race.custom_points);
            return Array.isArray(parsed) ? parsed : [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
          } catch {
            return [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
          }
        }
        return [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
      })(),
      fast_lap_point: race.fast_lap_point || false,
      pole_position_point: race.pole_position_point || false,
      race_format: race.race_format || 'laps',
      laps: race.laps || 10,
      duration_minutes: race.duration_minutes || undefined,
    });
    setIsEditModalOpen(true);
  };

  const closeModals = () => {
    setIsCreateModalOpen(false);
    setIsEditModalOpen(false);
    setEditingRace(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction(true);

    try {
      // Validate race format fields
      if (formData.race_format === 'laps' && (!formData.laps || formData.laps < 1)) {
        alert('Please enter a valid number of laps (minimum 1)');
        setLoadingAction(false);
        return;
      }
      
      if (formData.race_format === 'duration' && (!formData.duration_minutes || formData.duration_minutes < 1)) {
        alert('Please enter a valid duration in minutes (minimum 1)');
        setLoadingAction(false);
        return;
      }

      const submitData = {
        ...formData,
        tournament_id: Number(formData.tournament_id),
        // Keep the datetime as-is - treat the input as EDT
        datetime: formData.datetime,
        round: formData.round ? Number(formData.round) : undefined,
        fast_lap_driver: formData.fast_lap_driver ? Number(formData.fast_lap_driver) : undefined,
        pole_position_driver: formData.pole_position_driver ? Number(formData.pole_position_driver) : undefined,
        laps: formData.race_format === 'laps' ? Number(formData.laps) : undefined,
        duration_minutes: formData.race_format === 'duration' ? Number(formData.duration_minutes) : undefined,
        // Ensure custom_points is properly formatted as an array
        custom_points: Array.isArray(formData.custom_points) ? formData.custom_points : [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0],
      };

      // Debug logging to help identify issues
      console.log('Form datetime value:', formData.datetime);
      console.log('typeof formData.datetime:', typeof formData.datetime);
      console.log('Submit data before sending:', submitData);
      console.log('Datetime being sent:', submitData.datetime);
      console.log('typeof submitData.datetime:', typeof submitData.datetime);

      if (isEditModalOpen && editingRace) {
        await updateRace(editingRace.id, submitData);
      } else {
        await createRace(submitData);
      }
      
      await refetch();
      closeModals();
    } catch (error) {
      console.error('Error saving race:', error);
      alert('Error saving race. Please try again.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this race?')) return;
    
    setLoadingAction(true);
    try {
      await deleteRace(id);
      await refetch();
    } catch (error) {
      console.error('Error deleting race:', error);
      alert('Error deleting race. Please try again.');
    } finally {
      setLoadingAction(false);
    }
  };

  // Handle add/edit results
  const handleAddResults = async (race: any, isEdit = false) => {
    setSelectedRaceForResults(race);
    setIsEditingResults(isEdit);
    
    if (isEdit) {
      // Load existing results and combine with all registered drivers
      try {
        const existingResultsResponse = await getRaceResults(race.id);
        const existingResults = existingResultsResponse.data || [];
        
        // Get all registered drivers for this tournament
        const registeredDrivers = driverTournaments?.filter(dt => dt.id_tournament === race.tournament_id) || [];
        
        // Create a map of existing results by driver ID
        const existingResultsMap = new Map();
        existingResults.forEach((result: any) => {
          existingResultsMap.set(result.id_driver, result);
        });
        
        // Create results array with all registered drivers
        const processedResults = registeredDrivers.map(dt => {
          const existingResult = existingResultsMap.get(dt.id_driver);
          
          if (existingResult) {
            // Driver has existing results
            return {
              id_driver: existingResult.id_driver,
              position: existingResult.position,
              grid_position: existingResult.grid_position,
              points: existingResult.points,
              finish_time: existingResult.finish_time || '',
              best_lap_time: existingResult.best_lap_time || '',
              pole_position_time: existingResult.pole_position_time || '',
              car: existingResult.car || '',
              dns: !existingResult.started, // Convert started boolean to dns
              manual_points: false // Assume auto-calculated for existing results (can be changed in UI)
            };
          } else {
            // Driver doesn't have results yet, create default entry
            return {
              id_driver: dt.id_driver,
              position: 0,
              grid_position: 0,
              points: 0,
              finish_time: '',
              best_lap_time: '',
              pole_position_time: '',
              car: '',
              dns: false,
              manual_points: false
            };
          }
        });
        
        // Sort by position for editing (drivers with results first, then new drivers)
        processedResults.sort((a: any, b: any) => {
          if (a.dns && !b.dns) return 1;
          if (!a.dns && b.dns) return -1;
          if (a.position === 0 && b.position > 0) return 1;
          if (b.position === 0 && a.position > 0) return -1;
          return a.position - b.position;
        });
        
        setRaceResults(processedResults);
      } catch (error) {
        console.error('Error loading race results:', error);
        alert('Error loading race results');
        return;
      }
    } else {
      // Get registered drivers for this tournament
      const registeredDrivers = driverTournaments?.filter(dt => dt.id_tournament === race.tournament_id) || [];
      
      // Initialize results with all registered drivers
      const initialResults: RaceResult[] = registeredDrivers.map(dt => ({
        id_driver: dt.id_driver,
        position: 0,
        grid_position: 0, // Starting position
        points: 0, // Editable points
        finish_time: '',
        best_lap_time: '',
        pole_position_time: '',
        car: '',
        manual_points: false // Start with auto-calculated points
      }));
      
      setRaceResults(initialResults);
    }
    
    setIsResultsModalOpen(true);
  };

  // Handle submit results
  const handleSubmitResults = async () => {
    if (!selectedRaceForResults) return;
    
    // Separate DNS and participated drivers
    const participatedResults = raceResults.filter(result => !result.dns && result.grid_position > 0);
    const dnsResults = raceResults.filter(result => result.dns);
    
    if (participatedResults.length === 0 && dnsResults.length === 0) {
      alert('No drivers in this race (need at least grid position or DNS marked)');
      return;
    }

    // Automatically assign final positions based on order (1, 2, 3, etc.) only for non-DNS drivers
    const resultsWithPositions = [
      ...participatedResults.map((result, index) => ({
        ...result,
        position: index + 1 // Auto-assign position based on order
      })),
      // DNS drivers don't get a position but are included
      ...dnsResults.map(result => ({
        ...result,
        position: 0, // DNS drivers get position 0
        points: 0,   // DNS drivers get no points
        finish_time: undefined,
        best_lap_time: undefined,
        pole_position_time: undefined
      }))
    ];

    setIsSubmittingResults(true);
    try {
      // Use manually entered points and calculate medals based on final positions
      const resultsWithMedals = resultsWithPositions.map(result => {
        let medals = { gold: 0, silver: 0, bronze: 0 };
        
        // Medals for top 3
        if (result.position === 1) medals.gold = 1;
        else if (result.position === 2) medals.silver = 1;
        else if (result.position === 3) medals.bronze = 1;

        // Add 'started' property: true if not DNS, false if DNS
        const started = !result.dns;

        return { ...result, medals, started };
      });

      // Save race results via API
      await saveRaceResults(selectedRaceForResults.id, resultsWithMedals, isEditingResults);
      
      // Immediately update races with results to show the buttons correctly
      const racesWithResultsSet = new Set(racesWithResults);
      racesWithResultsSet.add(selectedRaceForResults.id);
      setRacesWithResults(racesWithResultsSet);
      
      // After successful submission, refresh data
      await refetch();
      await refetchDriverTournaments();
      
      // Close modal and reset
      setIsResultsModalOpen(false);
      setRaceResults([]);
      setSelectedRaceForResults(null);
      setIsEditingResults(false);
      
      alert('Race results saved successfully!');
      
    } catch (error) {
      console.error('Error saving race results:', error);
      alert('Error saving race results. Please try again.');
    } finally {
      setIsSubmittingResults(false);
    }
  };

  // Update result for a specific driver
  const updateResult = (driverId: number, field: keyof RaceResult, value: any) => {
    setRaceResults(prev => {
      const updated = prev.map(result => {
        if (result.id_driver === driverId) {
          const updatedResult = { ...result, [field]: value };
          
          // If marking as DNS, clear finish times and disable manual points
          if (field === 'dns' && value === true) {
            updatedResult.finish_time = '';
            updatedResult.best_lap_time = '';
            updatedResult.pole_position_time = '';
            updatedResult.points = 0;
            updatedResult.manual_points = false; // Disable manual points when DNS
          }
          
          // If adding finish time, best lap, or pole position time, unmark DNS
          if ((field === 'finish_time' || field === 'best_lap_time' || field === 'pole_position_time') && value && value.trim() !== '') {
            updatedResult.dns = false;
          }
          
          return updatedResult;
        }
        return result;
      });

      // If DNS field is updated, automatically move DNS drivers to the end
      if (field === 'dns') {
        // Separate DNS and non-DNS drivers
        const nonDnsDrivers = updated.filter(result => !result.dns);
        const dnsDrivers = updated.filter(result => result.dns);
        
        // Return with DNS drivers at the end
        return [...nonDnsDrivers, ...dnsDrivers];
      }

      return updated;
    });
  };

  // Handle drag end event
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setRaceResults((items) => {
        const oldIndex = items.findIndex(item => item.id_driver === active.id);
        const newIndex = items.findIndex(item => item.id_driver === over.id);

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const filteredRaces = races?.filter(race => {
    const matchesSearch = race.track?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         race.tournament_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;

    // Tournament filter
    if (tournamentFilter !== 0 && race.tournament_id !== tournamentFilter) return false;
    
    if (statusFilter === 'all') return true;
    
    const raceDate = parseAsEDT(race.datetime);
    const now = new Date();
    
    switch (statusFilter) {
      case 'scheduled':
        return race.status === 'scheduled';
      case 'upcoming':
        return raceDate > now && Math.abs(now.getTime() - raceDate.getTime()) < 7 * 24 * 60 * 60 * 1000;
      case 'ongoing':
        return race.status === 'ongoing';
      case 'finished':
        return race.status === 'finished' || raceDate <= now;
      default:
        return true;
    }
  }) || [];

  // Handle view results
  const handleViewResults = async (race: any) => {
    try {
      const resultsResponse = await getRaceResults(race.id);
      const results = resultsResponse.data || [];
      
      // Also get tournament info to ensure we have is_multi_class
      let tournamentInfo = null;
      if (race.tournament_id) {
        try {
          const apiBase = 'http://localhost:5000/api';
          const tournamentResponse = await fetch(`${apiBase}/tournaments/${race.tournament_id}`);
          if (tournamentResponse.ok) {
            const tournamentData = await tournamentResponse.json();
            tournamentInfo = tournamentData.data;
          }
        } catch (e) {
          console.warn('Could not load tournament info:', e);
        }
      }
      
      // Process and sort results
      const processedResults = results.map((result: any) => ({
        ...result,
        dns: !result.started
      })).sort((a: any, b: any) => {
        if (a.dns && !b.dns) return 1;
        if (!a.dns && b.dns) return -1;
        return a.position - b.position;
      });
      
      setViewingRaceResults(processedResults);
      setSelectedRaceForResults({
        ...race,
        tournament: tournamentInfo // Add tournament info directly to race object
      });
      setIsViewResultsModalOpen(true);
    } catch (error) {
      console.error('Error loading race results:', error);
      alert('Error loading race results');
    }
  };

  // Check if race has results
  const raceHasResults = async (raceId: number): Promise<boolean> => {
    try {
      const resultsResponse = await getRaceResults(raceId);
      const results = resultsResponse.data || [];
      return results.length > 0;
    } catch (error) {
      return false;
    }
  };

  // Load which races have results
  useEffect(() => {
    const loadRacesWithResults = async () => {
      if (!races) return;
      
      const racesWithResultsSet = new Set<number>();
      
      for (const race of races) {
        try {
          const results = await getRaceResults(race.id);
          // Fix: check results.data instead of results directly
          if (results.data && results.data.length > 0) {
            racesWithResultsSet.add(race.id);
          }
        } catch (error) {
          // Ignore errors, just means no results
        }
      }
      
      setRacesWithResults(racesWithResultsSet);
    };

    loadRacesWithResults();
  }, [races]);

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
                <p className="text-gray-500 text-sm">Race Management</p>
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
          <h2 className="text-3xl font-bold text-dark-500 mb-2">Race Management</h2>
          <p className="text-gray-600">Schedule individual races, configure circuits and monitor results in real time.</p>
        </div>

        {/* Action Bar */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center space-x-4">
              <button 
                onClick={openCreateModal}
                className="bg-brown-500 text-white px-6 py-2 rounded-lg hover:bg-brown-500/90 transition-colors font-medium"
              >
                + Schedule Race
              </button>
            </div>
            <div className="flex items-center space-x-4">
              <select 
                value={tournamentFilter}
                onChange={(e) => setTournamentFilter(Number(e.target.value))}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
              >
                <option value={0}>All tournaments</option>
                {tournaments?.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>
                    {tournament.name}
                  </option>
                ))}
              </select>
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
              >
                <option value="all">All races</option>
                <option value="upcoming">Upcoming</option>
                <option value="ongoing">Live</option>
                <option value="finished">Finished</option>
                <option value="scheduled">Scheduled</option>
              </select>
              <input
                type="search"
                placeholder="Search races..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* Races Grid */}
        <div className="grid gap-6 mb-8">
          {loading ? (
            <div className="text-center text-gray-500 py-8">
              Loading races...
            </div>
          ) : error ? (
            <div className="text-center text-red-500 py-8">
              Error loading races: {error}
            </div>
          ) : filteredRaces.length > 0 ? (
            filteredRaces.map((race) => {
              const raceDate = parseAsEDT(race.datetime);
              
              // Debug: log the datetime values
              console.log('Race datetime from backend:', race.datetime);
              console.log('Parsed raceDate:', raceDate);
              console.log('RaceDate toLocaleTimeString:', raceDate.toLocaleTimeString('en-US', {
                hour: '2-digit', 
                minute: '2-digit'
              }));
              console.log('Race points_system:', race.points_system); // Debug points system
              
              const now = new Date();
              
              let status = race.status || 'scheduled';
              let statusColor = 'bg-green-100 text-green-800';
              
              // Override status to 'finished' if race has results
              if (racesWithResults.has(race.id)) {
                status = 'finished';
              }
              
              switch (status) {
                case 'finished':
                  statusColor = 'bg-gray-100 text-gray-800';
                  break;
                case 'ongoing':
                  statusColor = 'bg-red-100 text-red-800';
                  break;
                case 'scheduled':
                  if (raceDate > now && Math.abs(now.getTime() - raceDate.getTime()) < 7 * 24 * 60 * 60 * 1000) {
                    status = 'upcoming';
                    statusColor = 'bg-blue-100 text-blue-800';
                  }
                  break;
              }
              
              return (
                <div key={race.id} className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
                  <div className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Race Info */}
                      <div className="flex-1">
                        <div className="flex items-center gap-4 mb-4">
                          <h3 className="text-xl font-bold text-dark-500">{race.track}</h3>
                          <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${statusColor}`}>
                            {status}
                          </span>
                          {race.round && (
                            <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-primary-500/10 text-primary-500">
                              Round {race.round}
                            </span>
                          )}
                          {(race.points_system === 'sprint' || (race.points_system && race.points_system.toLowerCase().includes('sprint'))) && (
                            <span className="inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full bg-orange-100 text-orange-800">
                              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-8.293l-3-3a1 1 0 00-1.414 1.414L10.586 9.5H7a1 1 0 100 2h3.586l-1.293 1.293a1 1 0 101.414 1.414l3-3a1 1 0 000-1.414z" clipRule="evenodd" />
                              </svg>
                              SPRINT
                            </span>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Date:</span>
                            <p className="font-medium text-dark-500">{raceDate.toLocaleDateString()}</p>
                          </div>
                          <div>
                            <span className="text-gray-600">Time:</span>
                            <div className="font-medium text-dark-500">
                              <p>{raceDate.toLocaleTimeString('en-US', {
                                hour: '2-digit', 
                                minute: '2-digit'
                              })} EDT</p>
                              <p className="text-xs text-gray-500">
                                {new Date(raceDate.getTime() - 3 * 60 * 60 * 1000).toLocaleTimeString('en-US', {
                                  hour: '2-digit', 
                                  minute: '2-digit'
                                })} PDT
                              </p>
                            </div>
                          </div>
                          <div>
                            <span className="text-gray-600">Track:</span>
                            <p className="font-medium text-dark-500">{race.track}</p>
                          </div>
                          <div>
                            <span className="text-gray-600">Tournament:</span>
                            <p className="font-medium text-dark-500">{race.tournament_name || `ID: ${race.tournament_id}`}</p>
                          </div>
                          <div>
                            <span className="text-gray-600">Format:</span>
                            <p className="font-medium text-dark-500">
                              {race.race_format === 'laps' 
                                ? `🏁 ${race.laps || 10} Laps` 
                                : `⏱️ ${race.duration_minutes || 20} Minutes`
                              }
                            </p>
                          </div>
                          {race.settings && (
                            <div>
                              <span className="text-gray-600">Settings:</span>
                              <p className="font-medium text-dark-500 text-xs">{race.settings}</p>
                            </div>
                          )}
                          {race.rules && (
                            <div>
                              <span className="text-gray-600">Rules:</span>
                              <p className="font-medium text-dark-500 text-xs">{race.rules}</p>
                            </div>
                          )}
                        </div>

                        {/* Results info for finished races */}
                        {(race.fast_lap_time || race.pole_position_time) && (
                          <div className="mt-4 grid grid-cols-2 gap-4 text-sm bg-gray-50 p-3 rounded-lg">
                            {race.fast_lap_time && (
                              <div>
                                <span className="text-gray-600">Fast Lap:</span>
                                <p className="font-medium text-dark-500">{race.fast_lap_time} {race.fast_lap_driver_name && `(${race.fast_lap_driver_name})`}</p>
                              </div>
                            )}
                            {race.pole_position_time && (
                              <div>
                                <span className="text-gray-600">Pole Position:</span>
                                <p className="font-medium text-dark-500">{race.pole_position_time} {race.pole_position_driver_name && `(${race.pole_position_driver_name})`}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col items-end gap-4">
                        <div className="flex gap-2">
                          {racesWithResults.has(race.id) ? (
                            <>
                              <button 
                                onClick={() => handleViewResults(race)}
                                className="text-white px-4 py-2 rounded-lg hover:opacity-90 transition-colors text-sm font-medium"
                                style={{ backgroundColor: '#2596be' }}
                              >
                                View Results
                              </button>
                              <button 
                                onClick={() => handleAddResults(race, true)}
                                className="bg-brown-500 text-white px-4 py-2 rounded-lg hover:bg-brown-600 transition-colors text-sm font-medium"
                              >
                                Edit Results
                              </button>
                            </>
                          ) : (
                            <button 
                              onClick={() => handleAddResults(race, false)}
                              className="bg-brown-500 text-white px-4 py-2 rounded-lg hover:bg-brown-600 transition-colors text-sm font-medium"
                            >
                              Add Results
                            </button>
                          )}
                          <button 
                            onClick={() => openEditModal(race)}
                            className="bg-accent-500 text-white px-4 py-2 rounded-lg hover:bg-accent-500/90 transition-colors text-sm font-medium"
                          >
                            Edit
                          </button>
                          <button 
                            onClick={() => handleDelete(race.id)}
                            className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center text-gray-500 py-8">
              No races found
            </div>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-brown-500/10 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-brown-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Races</p>
                <p className="text-2xl font-bold text-dark-500">{races?.length || 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Upcoming</p>
                <p className="text-2xl font-bold text-dark-500">
                  {races?.filter(r => {
                    const raceDate = parseAsEDT(r.datetime);
                    const now = new Date();
                    return raceDate > now && Math.abs(now.getTime() - raceDate.getTime()) < 7 * 24 * 60 * 60 * 1000;
                  }).length || 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-accent-500/10 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Finished</p>
                <p className="text-2xl font-bold text-dark-500">
                  {races?.filter(r => r.status === 'finished').length || 0}
                </p>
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
                <p className="text-sm font-medium text-gray-600">Unique Tracks</p>
                <p className="text-2xl font-bold text-dark-500">
                  {races ? [...new Set(races.map(r => r.track))].length : 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Create/Edit Race Modal */}
      {(isCreateModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-dark-500">
                  {isEditModalOpen ? 'Edit Race' : 'Schedule New Race'}
                </h3>
                <button
                  onClick={closeModals}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Tournament Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tournament *
                  </label>
                  <select
                    value={formData.tournament_id}
                    onChange={(e) => handleTournamentChange(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    required
                  >
                    <option value={0}>Select a tournament</option>
                    {tournaments?.map((tournament) => (
                      <option key={tournament.id} value={tournament.id}>
                        {tournament.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Track Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Track *
                  </label>
                  <select
                    value={formData.track}
                    onChange={(e) => setFormData(prev => ({ ...prev, track: e.target.value }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select a track</option>
                    {GT7_TRACKS.map((track) => (
                      <option key={track} value={track}>
                        {track}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date and Time */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.datetime}
                    onChange={(e) => setFormData(prev => ({ ...prev, datetime: e.target.value }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    required
                  />
                </div>

                {/* Round Number */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Round Number
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.round || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, round: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    placeholder="e.g., 1, 2, 3..."
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="finished">Finished</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Post-Race Results (only show when status is finished) */}
                {formData.status === 'finished' && (
                  <>
                    <div className="border-t pt-6">
                      <h4 className="text-lg font-medium text-dark-500 mb-4">Race Results</h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Fast Lap */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Fast Lap Time
                          </label>
                          <input
                            type="text"
                            value={formData.fast_lap_time || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, fast_lap_time: e.target.value }))
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                            placeholder="e.g., 1:23.456"
                          />
                        </div>

                        {/* Pole Position */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Pole Position Time
                          </label>
                          <input
                            type="text"
                            value={formData.pole_position_time || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, pole_position_time: e.target.value }))
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                            placeholder="e.g., 1:20.123"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Points Configuration */}
                <div className="border-t pt-6">
                  <h4 className="text-lg font-medium text-dark-500 mb-4">Points System</h4>
                  
                  {/* Points System Selection */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Points System *
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {/* Tournament Points Systems */}
                      {(() => {
                        const selectedTournament = tournaments?.find(t => t.id === formData.tournament_id);
                        const tournamentSystems = selectedTournament?.points_systems || [];
                        
                        return tournamentSystems.map((system, index) => (
                          <div key={`tournament-${index}`} className="relative">
                            <input
                              type="radio"
                              id={`tournament-points-${index}`}
                              name="points_system"
                              value={system.name}
                              checked={formData.points_system === system.name}
                              onChange={(e) => handlePointsSystemChange(e.target.value)}
                              className="sr-only"
                            />
                            <label
                              htmlFor={`tournament-points-${index}`}
                              className={`block p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                formData.points_system === system.name
                                  ? 'border-brown-500 bg-brown-50'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                            >
                              <div className="font-medium text-dark-500 mb-2">{system.name}</div>
                              <div className="text-sm text-gray-600 mb-1">
                                {system.description || 'Tournament points system'}
                              </div>
                              <div className="text-xs text-gray-500">
                                {system.points.slice(0, 5).join(', ')}...
                              </div>
                            </label>
                          </div>
                        ));
                      })()}
                      
                      {/* Custom Points System */}
                      <div className="relative">
                        <input
                          type="radio"
                          id="custom-points"
                          name="points_system"
                          value="custom"
                          checked={formData.points_system === 'custom'}
                          onChange={(e) => handlePointsSystemChange(e.target.value)}
                          className="sr-only"
                        />
                        <label
                          htmlFor="custom-points"
                          className={`block p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                            formData.points_system === 'custom'
                              ? 'border-brown-500 bg-brown-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <div className="font-medium text-dark-500 mb-2">🔧 Custom</div>
                          <div className="text-sm text-gray-600">Define your own points</div>
                        </label>
                      </div>
                      
                      {/* Message when no tournament selected */}
                      {(!formData.tournament_id || formData.tournament_id === 0) && (
                        <div className="col-span-full p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                          <p className="text-sm text-yellow-700">
                            💡 Please select a tournament first to see available points systems
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Custom Points Grid */}
                  {formData.points_system === 'custom' && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Custom Points (Positions 1-16)
                      </label>
                      <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
                        {(formData.custom_points || MAIN_POINTS).map((points, index) => (
                          <div key={index} className="flex flex-col">
                            <label className="text-xs text-gray-500 mb-1">P{index + 1}</label>
                            <input
                              type="number"
                              min="0"
                              max="50"
                              value={points}
                              onChange={(e) => handleCustomPointChange(index, parseInt(e.target.value) || 0)}
                              className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Additional Points */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id="fast_lap_point"
                        checked={formData.fast_lap_point}
                        onChange={(e) => setFormData(prev => ({ ...prev, fast_lap_point: e.target.checked }))}
                        className="w-4 h-4 text-brown-600 bg-gray-100 border-gray-300 rounded focus:ring-brown-500 focus:ring-2"
                      />
                      <label htmlFor="fast_lap_point" className="ml-2 text-sm font-medium text-gray-700">
                        +1 point for fastest lap
                      </label>
                    </div>
                    
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id="pole_position_point"
                        checked={formData.pole_position_point}
                        onChange={(e) => setFormData(prev => ({ ...prev, pole_position_point: e.target.checked }))}
                        className="w-4 h-4 text-brown-600 bg-gray-100 border-gray-300 rounded focus:ring-brown-500 focus:ring-2"
                      />
                      <label htmlFor="pole_position_point" className="ml-2 text-sm font-medium text-gray-700">
                        +1 point for pole position
                      </label>
                    </div>
                  </div>
                </div>

                {/* Race Format Configuration */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Race Format *
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="relative">
                      <input
                        type="radio"
                        id="laps-format"
                        name="race_format"
                        value="laps"
                        checked={formData.race_format === 'laps'}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          race_format: e.target.value as 'laps' | 'duration',
                          duration_minutes: e.target.value === 'laps' ? undefined : prev.duration_minutes || 20
                        }))}
                        className="sr-only"
                      />
                      <label
                        htmlFor="laps-format"
                        className={`block p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                          formData.race_format === 'laps'
                            ? 'border-brown-500 bg-brown-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="font-medium text-dark-500 mb-2">🏁 Laps</div>
                        <div className="text-sm text-gray-600">Race with a fixed number of laps</div>
                      </label>
                    </div>
                    
                    <div className="relative">
                      <input
                        type="radio"
                        id="duration-format"
                        name="race_format"
                        value="duration"
                        checked={formData.race_format === 'duration'}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          race_format: e.target.value as 'laps' | 'duration',
                          laps: e.target.value === 'duration' ? undefined : prev.laps || 10
                        }))}
                        className="sr-only"
                      />
                      <label
                        htmlFor="duration-format"
                        className={`block p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                          formData.race_format === 'duration'
                            ? 'border-brown-500 bg-brown-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="font-medium text-dark-500 mb-2">⏱️ Duration</div>
                        <div className="text-sm text-gray-600">Race with a fixed time duration</div>
                      </label>
                    </div>
                  </div>

                  {/* Race Format Inputs */}
                  <div className="mt-4">
                    {formData.race_format === 'laps' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Number of Laps *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="200"
                          value={formData.laps || ''}
                          onChange={(e) => setFormData(prev => ({ 
                            ...prev, 
                            laps: e.target.value ? Number(e.target.value) : undefined 
                          }))}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                          placeholder="e.g., 10, 25, 50..."
                          required
                        />
                      </div>
                    )}

                    {formData.race_format === 'duration' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Duration (minutes) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="480"
                          value={formData.duration_minutes || ''}
                          onChange={(e) => setFormData(prev => ({ 
                            ...prev, 
                            duration_minutes: e.target.value ? Number(e.target.value) : undefined 
                          }))}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                          placeholder="e.g., 20, 30, 60..."
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Rules */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Rules
                  </label>
                  <textarea
                    value={formData.rules || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, rules: e.target.value }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    rows={3}
                    placeholder="Enter specific rules for this race..."
                  />
                </div>

                {/* Submit Buttons */}
                <div className="flex justify-end space-x-4 pt-6">
                  <button
                    type="button"
                    onClick={closeModals}
                    className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    disabled={loading_action}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-brown-500 text-white rounded-lg hover:bg-brown-500/90 transition-colors disabled:opacity-50"
                    disabled={loading_action}
                  >
                    {loading_action ? 'Saving...' : (isEditModalOpen ? 'Update Race' : 'Schedule Race')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Race Results Modal */}
      {isResultsModalOpen && selectedRaceForResults && (() => {
        // Check if the current tournament is multi-class
        const currentTournament = tournaments?.find(t => t.id === selectedRaceForResults.tournament_id);
        const isMultiClass = currentTournament?.is_multi_class || false;

        return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <div className="flex items-center space-x-4">
                <HairpinLogo width={40} height={40} />
                <div>
                  <h3 className="text-xl font-bold text-dark-500">
                    {isEditingResults ? 'Edit Race Results' : 'Add Race Results'}
                    {isMultiClass && <span className="ml-2 text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded">Multi-Class</span>}
                  </h3>
                  <p className="text-gray-600">{selectedRaceForResults.tournament_name} • {selectedRaceForResults.track} • Round {selectedRaceForResults.round}</p>
                </div>
              </div>
              <button
                onClick={() => setIsResultsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
              {/* Instructions */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <div className="flex">
                  <svg className="w-5 h-5 text-blue-400 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <h4 className="text-sm font-medium text-blue-800">How it works</h4>
                    <p className="text-sm text-blue-700 mt-1">
                      🖱️ <strong>Drag and drop</strong> rows to set final race positions. 
                      🏆 Points are calculated automatically based on the race's points system configuration. Use the "Manual" checkbox to override for specific drivers.
                      🚀 Bonus points for fastest lap and pole position are added automatically if enabled.
                    </p>
                  </div>
                </div>
              </div>

              {/* Results Table with Drag and Drop */}
              <DndContext 
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-center py-3 px-2 font-medium text-gray-600 w-16">#</th>
                      <th className="text-center py-3 px-4 font-medium text-gray-600">Grid Position</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Driver</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">GT7 Name</th>
                      {isMultiClass && <th className="text-center py-3 px-4 font-medium text-gray-600">Category</th>}
                      <th className="text-center py-3 px-4 font-medium text-gray-600">Points (Auto/Manual)</th>
                      <th className="text-center py-3 px-4 font-medium text-gray-600">DNS</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Car</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Pole Position Time</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Best Lap</th>
                    </tr>
                  </thead>
                  <tbody>
                    <SortableContext 
                      items={raceResults.map(r => r.id_driver)}
                      strategy={verticalListSortingStrategy}
                    >
                      {raceResults.map((result, index) => (
                        <SortableTableRow
                          key={result.id_driver}
                          result={result}
                          index={index}
                          drivers={drivers ?? undefined}
                          updateResult={updateResult}
                          allResults={raceResults}
                          isMultiClass={isMultiClass}
                        />
                      ))}
                    </SortableContext>
                  </tbody>
                </table>
              </div>
              </DndContext>

              {raceResults.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                  <p>No registered drivers found for this tournament</p>
                  <p className="text-sm">Drivers must be registered to the tournament first</p>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-4 p-6 border-t border-gray-200">
              <button
                onClick={() => setIsResultsModalOpen(false)}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitResults}
                disabled={isSubmittingResults || raceResults.filter(r => r.grid_position > 0).length === 0}
                className="px-6 py-2 bg-brown-500 text-white rounded-lg hover:bg-brown-600 transition-colors font-medium disabled:opacity-50"
              >
                {isSubmittingResults ? 'Saving Results...' : 'Save Results'}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* View Results Modal */}
      {isViewResultsModalOpen && selectedRaceForResults && (() => {
        // Check if the current tournament is multi-class
        // First try to get it from the directly loaded tournament info
        let currentTournament = selectedRaceForResults.tournament;
        // Fallback to searching in the tournaments array
        if (!currentTournament) {
          currentTournament = tournaments?.find(t => t.id === selectedRaceForResults.tournament_id);
        }
        const isMultiClass = currentTournament?.is_multi_class || false;

        // Don't render if tournaments haven't loaded yet AND we don't have direct tournament info
        if (!currentTournament && (!tournaments || tournaments.length === 0)) {
          return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-xl shadow-xl p-6">
                <div className="text-center">Loading tournament data...</div>
              </div>
            </div>
          );
        }

        return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-7xl w-full max-h-[95vh] overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <div className="flex items-center space-x-4">
                <HairpinLogo width={40} height={40} />
                <div>
                  <h3 className="text-xl font-bold text-dark-500">
                    Race Results
                    {isMultiClass && <span className="ml-2 text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded">Multi-Class</span>}
                  </h3>
                  <p className="text-gray-600">{selectedRaceForResults.tournament_name} • {selectedRaceForResults.track} • Round {selectedRaceForResults.round}</p>
                </div>
              </div>
              <button
                onClick={() => setIsViewResultsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6" style={{ maxHeight: 'calc(95vh - 140px)', overflowY: 'auto' }}>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-center py-2 px-4 font-medium text-gray-600">Position</th>
                      <th className="text-left py-2 px-4 font-medium text-gray-600">Driver</th>
                      {isMultiClass && <th className="text-center py-2 px-4 font-medium text-gray-600">Category</th>}
                      <th className="text-center py-2 px-4 font-medium text-gray-600">+/-</th>
                      <th className="text-center py-2 px-4 font-medium text-gray-600">Points</th>
                      {/* Only show Car column if at least one driver has a car */}
                      {viewingRaceResults.some(result => result.car && result.car.trim() !== '' && !result.dns) && (
                        <th className="text-left py-2 px-4 font-medium text-gray-600">Car</th>
                      )}
                      <th className="text-center py-2 px-4 font-medium text-gray-600">Best Lap ⚡</th>
                      <th className="text-center py-2 px-4 font-medium text-gray-600">Pole Position ⏱️</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingRaceResults
                      .filter(result => !result.dns) // Show all drivers that are not DNS
                      .map((result, index) => {
                        // Find driver info
                        const driver = drivers?.find(d => d.id === result.id_driver);
                        
                        // Find who has the actual fastest lap time across all drivers
                        const allLapTimes = viewingRaceResults
                          .filter(r => r.best_lap_time && !r.dns)
                          .map(r => r.best_lap_time);
                        const fastestLapTime = allLapTimes.length > 0 ? 
                          allLapTimes.reduce((fastest, current) => {
                            // Simple string comparison for MM:SS.mmm format
                            return current < fastest ? current : fastest;
                          }) : null;
                        const hasFastestLap = result.best_lap_time === fastestLapTime && result.best_lap_time;

                        // Check if we should show the car column
                        const showCarColumn = viewingRaceResults.some(r => r.car && r.car.trim() !== '' && !r.dns);

                        return (
                          <tr 
                            key={result.id_driver} 
                            className={`border-b border-gray-100 hover:bg-gray-50 ${
                              index % 2 === 0 ? 'bg-white' : 'bg-cyan-100/40'
                            }`}
                          >
                            <td className="py-2 px-4 text-center">
                              <div className="flex items-center justify-center space-x-2">
                                {(() => {
                                  // For multiclass, use the medal field from backend
                                  if (isMultiClass && result.medal) {
                                    if (result.medal === 'gold') return <span className="text-2xl">🥇</span>;
                                    if (result.medal === 'silver') return <span className="text-2xl">🥈</span>;
                                    if (result.medal === 'bronze') return <span className="text-2xl">🥉</span>;
                                  }
                                  // For single class or no medal, use overall position
                                  else if (!isMultiClass && result.position === 1) return <span className="text-2xl">🥇</span>;
                                  else if (!isMultiClass && result.position === 2) return <span className="text-2xl">🥈</span>;
                                  else if (!isMultiClass && result.position === 3) return <span className="text-2xl">🥉</span>;
                                  
                                  // Default: show position number
                                  return <span className="font-medium text-dark-500">{result.position}</span>;
                                })()}
                              </div>
                            </td>
                            <td className="py-2 px-4 font-medium text-dark-500">{driver?.discord_display_name || driver?.discord_username || driver?.name_gt7}</td>
                            {isMultiClass && (
                              <td className="py-2 px-4 text-center">
                                {result.race_category && (
                                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                                    result.race_category === 'GR1' ? 'bg-red-100 text-red-800' :
                                    result.race_category === 'GR2' ? 'bg-orange-100 text-orange-800' :
                                    result.race_category === 'GR3' ? 'bg-blue-100 text-blue-800' :
                                    result.race_category === 'GR4' ? 'bg-green-100 text-green-800' :
                                    'bg-gray-100 text-gray-800'
                                  }`}>
                                    {result.race_category}
                                  </span>
                                )}
                              </td>
                            )}
                            <td className="py-2 px-4 text-center">
                              {result.grid_position > 0 && result.position > 0 ? (
                                (() => {
                                  const positionChange = result.grid_position - result.position;
                                  if (positionChange > 0) {
                                    return (
                                      <div className="flex items-center justify-center space-x-1">
                                        <span className="text-green-600 font-medium">+{positionChange}</span>
                                        <span className="text-green-600">↗</span>
                                      </div>
                                    );
                                  } else if (positionChange < 0) {
                                    return (
                                      <div className="flex items-center justify-center space-x-1">
                                        <span className="text-red-600 font-medium">{positionChange}</span>
                                        <span className="text-red-600">↘</span>
                                      </div>
                                    );
                                  } else {
                                    return (
                                      <span className="text-gray-400 font-medium">--</span>
                                    );
                                  }
                                })()
                              ) : (
                                <span className="text-gray-400 font-medium">--</span>
                              )}
                            </td>
                            <td className="py-2 px-4 text-center">
                              <span className="font-medium text-dark-500">{result.points || 0}</span>
                            </td>
                            {/* Only show Car cell if the column is visible */}
                            {showCarColumn && (
                              <td className="py-2 px-4">
                                <span className="font-medium text-dark-500">{result.car || '-'}</span>
                              </td>
                            )}
                            <td className="py-2 px-4 text-center">
                              <div className="flex items-center justify-center space-x-2">
                                <span className="font-medium text-dark-500">{result.best_lap_time || '-'}</span>
                                {hasFastestLap && <span>⚡</span>}
                              </div>
                            </td>
                            <td className="py-2 px-4 text-center">
                              <span className="font-medium text-dark-500">{result.pole_position_time || '-'}</span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
    </ProtectedRoute>
  );
}
