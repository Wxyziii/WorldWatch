"use client";

import { create } from "zustand";
import type { Port, Position2D, Ship, ShipFilters, ShipType, NavigationStatus } from "@/types/ship.types";
import { DEFAULT_SHIP_FILTERS } from "@/types/ship.types";

const MAX_TRAIL_LENGTH = 50;

interface ShipStoreState {
  ships: Map<string, Ship>;
  ports: Map<string, Port>;
  filters: ShipFilters;
  selectedShipMmsi: string | null;
  selectedPortId: string | null;
  showTrails: boolean;
  isConnected: boolean;
  error: string | null;
}

interface ShipStoreActions {
  setShips: (ships: Ship[]) => void;
  addOrUpdateShip: (ship: Ship) => void;
  removeShip: (mmsi: string) => void;
  setPorts: (ports: Port[]) => void;
  selectShip: (mmsi: string | null) => void;
  selectPort: (portId: string | null) => void;
  setFilters: (filters: Partial<ShipFilters>) => void;
  resetFilters: () => void;
  setShowTrails: (show: boolean) => void;
  setConnected: (connected: boolean) => void;
  setError: (error: string | null) => void;
  getShip: (mmsi: string) => Ship | undefined;
  getFilteredShips: () => Ship[];
}

type ShipStore = ShipStoreState & ShipStoreActions;

function withTrail(existingTrail: Position2D[] | undefined, ship: Ship): Position2D[] {
  const trail = existingTrail ? [...existingTrail] : [];
  trail.push({
    latitude: ship.latitude,
    longitude: ship.longitude,
    timestamp: ship.lastUpdate,
  });
  return trail.slice(-MAX_TRAIL_LENGTH);
}

export const useShipStore = create<ShipStore>((set, get) => ({
  ships: new Map(),
  ports: new Map(),
  filters: DEFAULT_SHIP_FILTERS,
  selectedShipMmsi: null,
  selectedPortId: null,
  showTrails: true,
  isConnected: false,
  error: null,

  setShips: (ships) => {
    const existing = get().ships;
    const next = new Map<string, Ship>();
    for (const ship of ships) {
      const prev = existing.get(ship.mmsi);
      next.set(ship.mmsi, { ...ship, trail: withTrail(prev?.trail, ship) });
    }
    set({ ships: next, error: null });
  },

  addOrUpdateShip: (ship) => {
    set((state) => {
      const next = new Map(state.ships);
      const prev = next.get(ship.mmsi);
      next.set(ship.mmsi, { ...ship, trail: withTrail(prev?.trail, ship) });
      return { ships: next };
    });
  },

  removeShip: (mmsi) => {
    set((state) => {
      const next = new Map(state.ships);
      next.delete(mmsi);
      return { ships: next };
    });
  },

  setPorts: (ports) => {
    const map = new Map<string, Port>();
    for (const port of ports) {
      map.set(port.id, port);
    }
    set({ ports: map });
  },

  selectShip: (mmsi) => set({ selectedShipMmsi: mmsi }),
  selectPort: (portId) => set({ selectedPortId: portId }),
  setFilters: (filters) => set((state) => ({ filters: { ...state.filters, ...filters } })),
  resetFilters: () => set({ filters: DEFAULT_SHIP_FILTERS }),
  setShowTrails: (show) => set({ showTrails: show }),
  setConnected: (connected) => set({ isConnected: connected }),
  setError: (error) => set({ error }),
  getShip: (mmsi) => get().ships.get(mmsi),

  getFilteredShips: () => {
    const { ships, filters } = get();
    const shipTypes = filters.shipTypes.length > 0 ? new Set<ShipType>(filters.shipTypes) : null;
    const navStatuses = filters.navStatuses.length > 0 ? new Set<NavigationStatus>(filters.navStatuses) : null;
    const query = filters.nameSearch.trim().toLowerCase();

    return Array.from(ships.values()).filter((ship) => {
      if (shipTypes && !shipTypes.has(ship.shipType)) {
        return false;
      }
      if (navStatuses && !navStatuses.has(ship.navStatus)) {
        return false;
      }
      if (ship.sog < filters.speedMin || ship.sog > filters.speedMax) {
        return false;
      }
      if (!filters.showAnchored && (ship.navStatus === "at_anchor" || ship.navStatus === "moored")) {
        return false;
      }
      if (query && !(ship.name.toLowerCase().includes(query) || ship.mmsi.includes(query))) {
        return false;
      }
      return true;
    });
  },
}));
