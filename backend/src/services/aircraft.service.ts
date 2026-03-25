import type { Aircraft, BoundingBox } from "../types/aircraft.types.js";
import { OpenSkyService } from "./opensky.service.js";
import { parseOpenSkyState } from "../utils/dataTransform.js";

const STALE_THRESHOLD_SECONDS = 5 * 60;

export class AircraftService {
  private readonly aircraftCache = new Map<string, Aircraft>();
  private readonly openSkyService: OpenSkyService;

  constructor(openSkyService: OpenSkyService) {
    this.openSkyService = openSkyService;
  }

  async updateAircraftData(bounds?: BoundingBox): Promise<{
    all: Aircraft[];
    added: Aircraft[];
    removed: string[];
  }> {
    const payload = await this.openSkyService.getAllAircraft(bounds);
    const nextAircraft = new Map<string, Aircraft>();

    for (const rawState of payload.states ?? []) {
      const aircraft = parseOpenSkyState(rawState);
      if (!aircraft) {
        continue;
      }
      const previous = this.aircraftCache.get(aircraft.icao24);
      if (previous?.trail) {
        aircraft.trail = [...previous.trail];
      }
      if (!aircraft.trail) {
        aircraft.trail = [];
      }
      aircraft.trail.push({
        latitude: aircraft.latitude,
        longitude: aircraft.longitude,
        altitude: aircraft.altitude,
        timestamp: aircraft.lastUpdate,
      });
      if (aircraft.trail.length > 50) {
        aircraft.trail = aircraft.trail.slice(-50);
      }
      nextAircraft.set(aircraft.icao24, aircraft);
    }

    const added: Aircraft[] = [];
    const removed: string[] = [];

    for (const [icao24, aircraft] of nextAircraft.entries()) {
      if (!this.aircraftCache.has(icao24)) {
        added.push(aircraft);
      }
    }
    for (const icao24 of this.aircraftCache.keys()) {
      if (!nextAircraft.has(icao24)) {
        removed.push(icao24);
      }
    }

    this.aircraftCache.clear();
    for (const [icao24, aircraft] of nextAircraft.entries()) {
      this.aircraftCache.set(icao24, aircraft);
    }

    this.cleanupStaleAircraft();

    return {
      all: this.getAllAircraft(),
      added,
      removed,
    };
  }

  getAllAircraft(): Aircraft[] {
    return Array.from(this.aircraftCache.values());
  }

  getAircraft(icao24: string): Aircraft | null {
    return this.aircraftCache.get(icao24) ?? null;
  }

  getAircraftInBounds(bounds: BoundingBox): Aircraft[] {
    return this.getAllAircraft().filter(
      (aircraft) =>
        aircraft.latitude >= bounds.lamin &&
        aircraft.latitude <= bounds.lamax &&
        aircraft.longitude >= bounds.lomin &&
        aircraft.longitude <= bounds.lomax,
    );
  }

  filterAircraft(filters: {
    altitudeMin?: number;
    altitudeMax?: number;
    speedMin?: number;
    speedMax?: number;
    onGroundOnly?: boolean;
    callsignSearch?: string;
  }): Aircraft[] {
    return this.getAllAircraft().filter((aircraft) => {
      if (typeof filters.altitudeMin === "number" && aircraft.altitude < filters.altitudeMin) return false;
      if (typeof filters.altitudeMax === "number" && aircraft.altitude > filters.altitudeMax) return false;
      const speedKmh = aircraft.velocity * 3.6;
      if (typeof filters.speedMin === "number" && speedKmh < filters.speedMin) return false;
      if (typeof filters.speedMax === "number" && speedKmh > filters.speedMax) return false;
      if (filters.onGroundOnly && !aircraft.onGround) return false;
      if (filters.callsignSearch) {
        const search = filters.callsignSearch.toLowerCase();
        if (!(aircraft.callsign ?? "").toLowerCase().includes(search)) return false;
      }
      return true;
    });
  }

  cleanupStaleAircraft(): void {
    const nowUnix = Math.floor(Date.now() / 1000);
    for (const [icao24, aircraft] of this.aircraftCache.entries()) {
      if (nowUnix - aircraft.lastUpdate > STALE_THRESHOLD_SECONDS) {
        this.aircraftCache.delete(icao24);
      }
    }
  }
}
