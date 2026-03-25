"use client";

import { create } from "zustand";
import type {
  Aircraft,
  AircraftFilters,
  Position3D,
} from "@/types/aircraft.types";

const MAX_TRAIL_LENGTH = 50;

interface AircraftState {
  aircraft: Map<string, Aircraft>;
  filters: AircraftFilters;
  isConnected: boolean;
  isLoading: boolean;
  lastUpdate: number | null;
  error: string | null;
  selectedAircraftId: string | null;
  showTrails: boolean;
}

interface AircraftActions {
  setAircraft: (aircraft: Aircraft[]) => void;
  addOrUpdateAircraft: (aircraft: Aircraft) => void;
  removeAircraft: (icao24: string) => void;
  clearAircraft: () => void;
  setFilters: (filters: Partial<AircraftFilters>) => void;
  resetFilters: () => void;
  setConnected: (connected: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  selectAircraft: (icao24: string | null) => void;
  setShowTrails: (show: boolean) => void;
  getAircraft: (icao24: string) => Aircraft | undefined;
  getFilteredAircraft: () => Aircraft[];
  getFilteredAircraftList: () => Aircraft[];
  cleanupStaleAircraft: (maxAgeMs?: number) => void;
}

type AircraftStore = AircraftState & AircraftActions;

const initialFilters: AircraftFilters = {
  altitudeMin: 0,
  altitudeMax: 50000,
  speedMin: 0,
  speedMax: 2000,
  onGroundOnly: false,
  airborneOnly: false,
  callsignSearch: "",
  countryFilter: "",
};

export const useAircraftStore = create<AircraftStore>((set, get) => ({
  aircraft: new Map(),
  filters: initialFilters,
  isConnected: false,
  isLoading: false,
  lastUpdate: null,
  error: null,
  selectedAircraftId: null,
  showTrails: true,

  setAircraft: (aircraftList) => {
    const newMap = new Map<string, Aircraft>();
    const existingMap = get().aircraft;

    for (const ac of aircraftList) {
      const existing = existingMap.get(ac.icao24);
      let trail: Position3D[] = [];

      if (existing?.trail) {
        trail = [...existing.trail];
      }

      if (Number.isFinite(ac.latitude) && Number.isFinite(ac.longitude)) {
        trail.push({
          latitude: ac.latitude,
          longitude: ac.longitude,
          altitude: ac.altitude,
          timestamp: ac.lastUpdate,
        });

        if (trail.length > MAX_TRAIL_LENGTH) {
          trail = trail.slice(-MAX_TRAIL_LENGTH);
        }
      }

      newMap.set(ac.icao24, { ...ac, trail });
    }

    set({
      aircraft: newMap,
      lastUpdate: Date.now(),
      error: null,
    });
  },

  addOrUpdateAircraft: (aircraft) => {
    set((state) => {
      const newMap = new Map(state.aircraft);
      const existing = newMap.get(aircraft.icao24);
      let trail: Position3D[] = existing?.trail ?? [];

      if (Number.isFinite(aircraft.latitude) && Number.isFinite(aircraft.longitude)) {
        trail = [
          ...trail,
          {
            latitude: aircraft.latitude,
            longitude: aircraft.longitude,
            altitude: aircraft.altitude,
            timestamp: aircraft.lastUpdate,
          },
        ];

        if (trail.length > MAX_TRAIL_LENGTH) {
          trail = trail.slice(-MAX_TRAIL_LENGTH);
        }
      }

      newMap.set(aircraft.icao24, { ...aircraft, trail });
      return { aircraft: newMap, lastUpdate: Date.now() };
    });
  },

  removeAircraft: (icao24) => {
    set((state) => {
      const newMap = new Map(state.aircraft);
      newMap.delete(icao24);
      return { aircraft: newMap };
    });
  },

  clearAircraft: () => {
    set({ aircraft: new Map(), lastUpdate: null });
  },

  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
    }));
  },

  resetFilters: () => {
    set({ filters: initialFilters });
  },

  setConnected: (connected) => {
    set({ isConnected: connected });
  },

  setLoading: (loading) => {
    set({ isLoading: loading });
  },

  setError: (error) => {
    set({ error });
  },

  selectAircraft: (icao24) => {
    set({ selectedAircraftId: icao24 });
  },

  setShowTrails: (show) => {
    set({ showTrails: show });
  },

  getAircraft: (icao24) => {
    return get().aircraft.get(icao24);
  },

  getFilteredAircraft: () => {
    const { aircraft, filters } = get();
    const result: Aircraft[] = [];

    for (const ac of aircraft.values()) {
      if (ac.altitude < filters.altitudeMin || ac.altitude > filters.altitudeMax) {
        continue;
      }

      const speedKmh = ac.velocity * 3.6;
      if (speedKmh < filters.speedMin || speedKmh > filters.speedMax) {
        continue;
      }

      if (filters.onGroundOnly && !ac.onGround) {
        continue;
      }

      if (filters.airborneOnly && ac.onGround) {
        continue;
      }

      if (filters.callsignSearch) {
        const search = filters.callsignSearch.toLowerCase();
        const callsign = ac.callsign?.toLowerCase() ?? "";
        const icao = ac.icao24.toLowerCase();
        if (!callsign.includes(search) && !icao.includes(search)) {
          continue;
        }
      }

      if (filters.countryFilter) {
        if (!ac.originCountry.toLowerCase().includes(filters.countryFilter.toLowerCase())) {
          continue;
        }
      }

      result.push(ac);
    }

    return result;
  },

  getFilteredAircraftList: () => {
    return get().getFilteredAircraft();
  },

  cleanupStaleAircraft: (maxAgeMs = 5 * 60 * 1000) => {
    const now = Date.now();
    set((state) => {
      const newMap = new Map(state.aircraft);
      for (const [icao24, ac] of newMap) {
        if (now - ac.lastUpdate * 1000 > maxAgeMs) {
          newMap.delete(icao24);
        }
      }
      return { aircraft: newMap };
    });
  },
}));
