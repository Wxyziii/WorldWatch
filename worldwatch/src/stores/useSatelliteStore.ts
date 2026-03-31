"use client";

import { create } from "zustand";
import type {
  Satellite,
  SatelliteCategory,
  SatelliteFilters,
  SatellitePosition,
} from "@/types/satellite.types";
import { DEFAULT_SATELLITE_FILTERS } from "@/types/satellite.types";

interface SatelliteStoreState {
  satellites: Map<string, Satellite>;
  orbits: Map<string, SatellitePosition[]>;
  coverage: Map<string, Array<{ latitude: number; longitude: number }>>;
  filters: SatelliteFilters;
  trackedSatelliteId: string | null;
  selectedSatelliteId: string | null;
  isLoading: boolean;
  error: string | null;
}

interface SatelliteStoreActions {
  setSatellites: (satellites: Satellite[]) => void;
  upsertSatellite: (satellite: Satellite) => void;
  setOrbit: (id: string, orbit: SatellitePosition[]) => void;
  setCoverage: (id: string, points: Array<{ latitude: number; longitude: number }>) => void;
  setFilters: (filters: Partial<SatelliteFilters>) => void;
  selectSatellite: (id: string | null) => void;
  trackSatellite: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  getSatellite: (id: string) => Satellite | undefined;
  getFilteredSatellites: () => Satellite[];
  getFeaturedSatellites: () => Satellite[];
}

type SatelliteStore = SatelliteStoreState & SatelliteStoreActions;

export const useSatelliteStore = create<SatelliteStore>((set, get) => ({
  satellites: new Map(),
  orbits: new Map(),
  coverage: new Map(),
  filters: DEFAULT_SATELLITE_FILTERS,
  trackedSatelliteId: null,
  selectedSatelliteId: null,
  isLoading: false,
  error: null,

  setSatellites: (satellites) => {
    const next = new Map<string, Satellite>();
    for (const satellite of satellites) {
      next.set(satellite.id, satellite);
    }
    set({ satellites: next, error: null });
  },

  upsertSatellite: (satellite) => {
    set((state) => {
      const next = new Map(state.satellites);
      next.set(satellite.id, satellite);
      return { satellites: next };
    });
  },

  setOrbit: (id, orbit) => {
    set((state) => {
      const next = new Map(state.orbits);
      next.set(id, orbit);
      return { orbits: next };
    });
  },

  setCoverage: (id, points) => {
    set((state) => {
      const next = new Map(state.coverage);
      next.set(id, points);
      return { coverage: next };
    });
  },

  setFilters: (filters) => {
    set((state) => ({ filters: { ...state.filters, ...filters } }));
  },

  selectSatellite: (id) => set({ selectedSatelliteId: id }),
  trackSatellite: (id) => set({ trackedSatelliteId: id }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  getSatellite: (id) => get().satellites.get(id),

  getFilteredSatellites: () => {
    const { satellites, filters } = get();
    const categories = new Set<SatelliteCategory>(filters.categories);
    const query = filters.nameSearch.trim().toLowerCase();
    return Array.from(satellites.values()).filter((satellite) => {
      if (!categories.has(satellite.category)) {
        return false;
      }
      if (satellite.altitude === null || satellite.altitude < filters.altitudeMin || satellite.altitude > filters.altitudeMax) {
        return false;
      }
      if (satellite.inclination < filters.inclinationMin || satellite.inclination > filters.inclinationMax) {
        return false;
      }
      if (query && !(`${satellite.name} ${satellite.id}`.toLowerCase().includes(query))) {
        return false;
      }
      return true;
    });
  },

  getFeaturedSatellites: () => {
    const names = ["iss", "tiangong", "hubble", "james webb", "jwst"];
    return Array.from(get().satellites.values()).filter((satellite) =>
      names.some((name) => satellite.name.toLowerCase().includes(name)),
    );
  },
}));
