import { useState, useEffect, useCallback } from 'react';

// API base URL - use different URLs for server-side vs client-side
const getApiBase = () => {
  const isServer = typeof window === 'undefined';
  const apiBase = isServer 
    ? 'http://backend:4000/api'  // Server-side (from Docker container)
    : 'http://localhost:5000/api'; // Client-side (from browser)
  
  return apiBase;
};

// Type definitions
export interface Driver {
  id: number;
  name_psn: string;
  name_gt7: string;
  created_at: string;
  updated_at: string;
  active: boolean;
  // Nuevos campos de Discord
  discord_user_id?: string;
  discord_username?: string;
  discord_display_name?: string;
}

export interface Tournament {
  id: number;
  name: string;
  date_start: string;
  date_finish: string;
  rules?: string;
  settings?: string;
  status: 'active' | 'finished' | 'cancelled' | 'disabled';
  created_at: string;
  // Points systems configuration
  points_systems?: {
    name: string;
    description: string;
    points: number[]; // Array of 16 points for positions 1-16
  }[];
  // Drop one rule - excludes lowest score for each driver
  drop_one_rule?: boolean;
  // Multi-class tournament - drivers compete in different categories
  is_multi_class?: boolean;
  // GT7 Lobby Settings
  lobby_settings?: {
    // Vehicle Settings
    car_category?: string;
    power_limit?: number;
    weight_limit?: number;
    pp_limit?: number;
    tire_compound?: string;
    fuel_consumption?: string; // 'x1' | 'x2' | 'x3' | 'x4' | 'x5' | 'x6' | 'x7' | 'x8' | 'x9' | 'x10'
    tire_wear?: string; // 'x1' | 'x2' | 'x3' | 'x4' | 'x5' | 'x6' | 'x7' | 'x8' | 'x9' | 'x10'
    
    // Race Settings
    start_type?: string;
    grid_order?: string;
    boost?: string;
    slipstream?: string;
    off_track_grip?: string; // 'real' | 'low_grip_reduction' | 'high_grip_reduction'
    refuel_rate?: string; // '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12' | '13' | '14' | '15' | '16' | '17' | '18' | '19' | '20' (L/s)
    
    // Track Settings
    weather?: string;
    time_of_day?: string;
    time_progression?: string;
    surface_water?: boolean;
    track_limits?: boolean;
    
    // Assists & Penalties
    driving_aids?: string;
    abs?: string;
    tcs?: string;
    asm?: string;
    penalties?: string;
  };
}

export interface Race {
  id: number;
  tournament_id: number;
  datetime: string;
  track: string;
  round?: number;
  fast_lap_time?: string;
  fast_lap_driver?: number;
  pole_position_time?: string;
  pole_position_driver?: number;
  rules?: string;
  settings?: string;
  status?: string;
  created_at: string;
  // Points configuration
  points_system?: string; // Name of the points system (from tournament) or 'custom'
  custom_points?: number[];
  fast_lap_point?: boolean;
  pole_position_point?: boolean;
  // Race format configuration
  race_format?: 'laps' | 'duration';
  laps?: number;
  duration_minutes?: number;
  // Campos adicionales del JOIN
  tournament_name?: string;
  fast_lap_driver_name?: string;
  pole_position_driver_name?: string;
}

export interface DriverTournament {
  id: number;
  id_tournament: number;
  id_driver: number;
  points: number;
  golds: number;
  silvers: number;
  bronzes: number;
  races_participated: number;
  created_at: string;
  updated_at: string;
  // Campos adicionales del JOIN
  driver_name?: string;
  driver_gt7_name?: string;
  tournament_name?: string;
}

export interface Stats {
  total_drivers: number;
  active_tournaments: number;
  total_races: number;
  recent_races: number;
}

// Custom hook for API calls
export function useApi<T>(endpoint: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const apiBase = getApiBase();
      const url = `${apiBase}${endpoint}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      // Extract data from API response structure {success: true, data: [...]}
      if (result.success && result.data) {
        setData(result.data);
      } else {
        throw new Error(result.error || 'API response was not successful');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch };
}

// Specific hooks for each endpoint
export function useDrivers() {
  return useApi<Driver[]>('/drivers');
}

export function useTournaments() {
  return useApi<Tournament[]>('/tournaments');
}

export function useRaces() {
  return useApi<Race[]>('/races');
}

export function useStats() {
  return useApi<Stats>('/stats');
}

// Tournament CRUD operations
export const createTournament = async (tournamentData: {
  name: string;
  date_start: string;
  date_finish: string;
  rules?: string;
  settings?: string;
  points_systems?: {
    name: string;
    description: string;
    points: number[];
  }[];
}) => {
  const apiBase = getApiBase();
  
  // Map frontend field names to backend field names
  const backendData = {
    tournament_name: tournamentData.name,
    start_date: tournamentData.date_start,
    end_date: tournamentData.date_finish,
    rules: tournamentData.rules || '',
    status: 'active',
    drop_one_rule: false,
    is_multi_class: false
  };
  
  console.log('Sending tournament data:', backendData);
  
  const response = await fetch(`${apiBase}/tournaments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(backendData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

export const updateTournament = async (id: number, tournamentData: {
  name: string;
  date_start: string;
  date_finish: string;
  rules?: string;
  settings?: string;
  status?: string;
  points_systems?: {
    name: string;
    description: string;
    points: number[];
  }[];
}) => {
  const apiBase = getApiBase();
  
  // Map frontend field names to backend field names (same as createTournament)
  const backendData = {
    name: tournamentData.name,
    date_start: tournamentData.date_start,
    date_finish: tournamentData.date_finish,
    rules: tournamentData.rules,
    status: tournamentData.status || 'active',
    points_systems: tournamentData.points_systems
  };
  
  console.log('Updating tournament with data:', backendData);
  
  const response = await fetch(`${apiBase}/tournaments/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(backendData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

export const deleteTournament = async (id: number) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/tournaments/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};

// Race CRUD operations
export const createRace = async (raceData: {
  tournament_id: number;
  datetime: string;
  track: string;
  round?: number;
  rules?: string;
  settings?: string;
  status?: string;
  // Points configuration
  points_system?: string; // Name of the points system (from tournament) or 'custom'
  custom_points?: number[];
  fast_lap_point?: boolean;
  pole_position_point?: boolean;
  // Race format configuration
  race_format?: 'laps' | 'duration';
  laps?: number;
  duration_minutes?: number;
}) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/races`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(raceData),
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};

export const updateRace = async (id: number, raceData: {
  tournament_id?: number;
  datetime?: string;
  track?: string;
  round?: number;
  fast_lap_time?: string;
  fast_lap_driver?: number;
  pole_position_time?: string;
  pole_position_driver?: number;
  rules?: string;
  settings?: string;
  status?: string;
  // Points configuration
  points_system?: string; // Name of the points system (from tournament) or 'custom'
  custom_points?: number[];
  fast_lap_point?: boolean;
  pole_position_point?: boolean;
  // Race format configuration
  race_format?: 'laps' | 'duration';
  laps?: number;
  duration_minutes?: number;
}) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/races/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(raceData),
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};

export const deleteRace = async (id: number) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/races/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};

// Driver Tournament CRUD operations
export function useDriverTournaments() {
  return useApi<DriverTournament[]>('/driver-tournaments');
}

export const createDriverTournament = async (driverTournamentData: {
  id_tournament: number;
  id_driver: number;
}) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/inscriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tournament_id: driverTournamentData.id_tournament,
      pilot_id: driverTournamentData.id_driver
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    // Throw error with specific message from backend
    throw new Error(result.error || `HTTP error! status: ${response.status}`);
  }

  return result;
};

export const deleteDriverTournament = async (id: number) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/inscriptions/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};

// =========================
// RACE RESULTS API
// =========================

export interface RaceResult {
  id_driver: number;
  position: number;
  grid_position: number; // Starting position (renamed from started)
  started: boolean; // Whether the driver actually started the race
  points: number;
  finish_time?: string;
  best_lap_time?: string;
  car?: string; // Car used in the race
  dns?: boolean; // Did Not Start
  race_category?: 'GR1' | 'GR2' | 'GR3' | 'GR4' | null; // Multi-class category
  category_position?: number; // Position within the category for multiclass races
  medal?: 'gold' | 'silver' | 'bronze' | null; // Medal based on category position
  medals?: {
    gold: number;
    silver: number;
    bronze: number;
  };
}

export const saveRaceResults = async (raceId: number, results: RaceResult[], isEdit = false) => {
  const apiBase = getApiBase();
  const url = isEdit ? `${apiBase}/race-results/${raceId}` : `${apiBase}/race-results`;
  const method = isEdit ? 'PUT' : 'POST';
  
  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raceId,
      results
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

export const getRaceResults = async (raceId: number) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/race-results/${raceId}`);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const result = await response.json();
  
  // Return the full result object to maintain consistency with other API calls
  return result;
};

// Get tournament standings with drop one rule applied
export const getTournamentStandings = async (tournamentId: number) => {
  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}/tournaments/${tournamentId}/standings`);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
};
