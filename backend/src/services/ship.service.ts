import type { Ship, ShipFilter, ShipUpdate } from "../types/ship.types";

const MAX_TRAIL_LENGTH = 50;
const STALE_THRESHOLD_SECONDS = 30 * 60;

const DEFAULT_SHIP: Omit<Ship, "mmsi" | "lastUpdate"> = {
  imo: null,
  name: "Unknown vessel",
  callsign: null,
  shipType: "other",
  latitude: 0,
  longitude: 0,
  sog: 0,
  cog: 0,
  heading: null,
  navStatus: "undefined",
  destination: null,
  eta: null,
  draught: null,
  length: null,
  width: null,
  trail: [],
};

export class ShipService {
  private readonly shipCache = new Map<string, Ship>();

  addOrUpdateShip(update: ShipUpdate): { ship: Ship; isNew: boolean } | null {
    if (!update.mmsi) {
      return null;
    }

    const existing = this.shipCache.get(update.mmsi);
    const isNew = !existing;
    if (isNew && (typeof update.latitude !== "number" || typeof update.longitude !== "number")) {
      return null;
    }

    const merged: Ship = {
      ...(existing ?? { ...DEFAULT_SHIP, mmsi: update.mmsi, lastUpdate: update.lastUpdate }),
      ...update,
      mmsi: update.mmsi,
      lastUpdate: update.lastUpdate,
    };

    const previousTrail = existing?.trail ? [...existing.trail] : [];
    if (typeof merged.latitude === "number" && typeof merged.longitude === "number") {
      previousTrail.push({
        latitude: merged.latitude,
        longitude: merged.longitude,
        timestamp: merged.lastUpdate,
      });
    }
    merged.trail = previousTrail.slice(-MAX_TRAIL_LENGTH);

    this.shipCache.set(merged.mmsi, merged);
    return { ship: merged, isNew };
  }

  getAllShips(): Ship[] {
    return Array.from(this.shipCache.values());
  }

  getShip(mmsi: string): Ship | null {
    return this.shipCache.get(mmsi) ?? null;
  }

  filterShips(filter: ShipFilter): Ship[] {
    const nameSearch = filter.nameSearch?.trim().toLowerCase();
    const shipTypeSet = filter.shipTypes ? new Set(filter.shipTypes) : null;
    const navStatusSet = filter.navStatuses ? new Set(filter.navStatuses) : null;

    return this.getAllShips().filter((ship) => {
      if (shipTypeSet && shipTypeSet.size > 0 && !shipTypeSet.has(ship.shipType)) {
        return false;
      }
      if (navStatusSet && navStatusSet.size > 0 && !navStatusSet.has(ship.navStatus)) {
        return false;
      }
      if (typeof filter.speedMin === "number" && ship.sog < filter.speedMin) {
        return false;
      }
      if (typeof filter.speedMax === "number" && ship.sog > filter.speedMax) {
        return false;
      }
      if (nameSearch && !(ship.name.toLowerCase().includes(nameSearch) || ship.mmsi.includes(nameSearch))) {
        return false;
      }
      if (filter.showAnchored === false && (ship.navStatus === "at_anchor" || ship.navStatus === "moored")) {
        return false;
      }
      return true;
    });
  }

  cleanupStaleShips(): string[] {
    const now = Math.floor(Date.now() / 1000);
    const removed: string[] = [];

    for (const [mmsi, ship] of this.shipCache.entries()) {
      if (now - ship.lastUpdate > STALE_THRESHOLD_SECONDS) {
        this.shipCache.delete(mmsi);
        removed.push(mmsi);
      }
    }

    return removed;
  }
}
