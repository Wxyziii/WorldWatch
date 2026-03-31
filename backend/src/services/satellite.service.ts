import type { ScheduledTask } from "node-cron";
import cron from "node-cron";
import type {
  OrbitPathSnapshot,
  Position3D,
  Satellite,
  SatelliteCategory,
  SatelliteFilter,
  TLE,
  TLEItem,
  VisibilityRequest,
} from "../types/satellite.types";
import { OrbitalService } from "./orbital.service";
import { SATELLITE_GROUPS, TLEService } from "./tle.service";

const DEFAULT_GROUPS = ["stations", "visual", "gps-ops", "glo-ops", "galileo", "weather", "science", "starlink"] as const;
const ORBIT_CACHE_TTL_MS = 10 * 60_000;

export class SatelliteService {
  private readonly satellites = new Map<string, Satellite>();
  private readonly orbitCache = new Map<string, OrbitPathSnapshot>();
  private readonly tleService: TLEService;
  private readonly orbitalService: OrbitalService;
  private loadingPromise: Promise<void> | null = null;
  private updateTask: ScheduledTask | null = null;

  constructor(tleService = new TLEService(), orbitalService = new OrbitalService()) {
    this.tleService = tleService;
    this.orbitalService = orbitalService;
  }

  async loadSatellites(groups: readonly string[] = DEFAULT_GROUPS): Promise<void> {
    if (this.loadingPromise) {
      return this.loadingPromise;
    }
    this.loadingPromise = (async () => {
      const next = new Map<string, Satellite>();
      const selectedGroups = SATELLITE_GROUPS.filter((group) => groups.includes(group));
      const settled = await Promise.allSettled(
        selectedGroups.map((group) => this.tleService.fetchTLEData(group)),
      );
      const results = settled
        .filter(
          (item): item is PromiseFulfilledResult<Awaited<ReturnType<TLEService["fetchTLEData"]>>> =>
            item.status === "fulfilled",
        )
        .map((item) => item.value);

      for (const result of results) {
        for (const item of result.items) {
          if (next.has(item.id)) {
            continue;
          }
          const tle = this.toTLE(item);
          const period = this.orbitalService.calculateOrbitalPeriod(tle);
          const { apogee, perigee } = this.orbitalService.estimateApogeePerigee(tle);
          const inclination = Number(item.line2.slice(8, 16).trim()) || 0;
          next.set(item.id, {
            id: item.id,
            name: item.name,
            intlDesignator: item.line1.slice(9, 17).trim(),
            category: this.resolveCategory(result.group, item),
            sourceGroup: result.group,
            tle,
            position: null,
            velocity: null,
            altitude: null,
            visibility: false,
            period,
            inclination,
            apogee,
            perigee,
            lastUpdate: 0,
          });
        }
      }

      this.satellites.clear();
      for (const [id, satellite] of next) {
        this.satellites.set(id, satellite);
      }
      this.updatePositions(new Date());
    })();

    try {
      await this.loadingPromise;
    } finally {
      this.loadingPromise = null;
    }
  }

  async ensureLoaded(): Promise<void> {
    if (this.satellites.size === 0) {
      await this.loadSatellites();
    }
  }

  updatePositions(time: Date): void {
    for (const satellite of this.satellites.values()) {
      const position = this.orbitalService.calculatePosition(satellite.tle, time);
      const velocity = this.orbitalService.calculateVelocity(satellite.tle, time);
      if (!position) {
        continue;
      }
      satellite.position = position;
      satellite.velocity = velocity;
      satellite.altitude = position.altitude;
      satellite.visibility = this.orbitalService.isInSunlight(position, time);
      satellite.lastUpdate = time.getTime();
    }
  }

  getAllSatellites(filter?: SatelliteFilter): Satellite[] {
    const list = Array.from(this.satellites.values());
    if (!filter) {
      return list;
    }
    const categorySet = filter.categories ? new Set(filter.categories) : null;
    const query = filter.nameSearch?.trim().toLowerCase();

    return list.filter((satellite) => {
      if (categorySet && !categorySet.has(satellite.category)) {
        return false;
      }
      if (
        typeof filter.altitudeMin === "number" &&
        (satellite.altitude === null || satellite.altitude < filter.altitudeMin)
      ) {
        return false;
      }
      if (
        typeof filter.altitudeMax === "number" &&
        (satellite.altitude === null || satellite.altitude > filter.altitudeMax)
      ) {
        return false;
      }
      if (
        filter.bounds &&
        satellite.position &&
        (satellite.position.latitude < filter.bounds.lamin ||
          satellite.position.latitude > filter.bounds.lamax ||
          satellite.position.longitude < filter.bounds.lomin ||
          satellite.position.longitude > filter.bounds.lomax)
      ) {
        return false;
      }
      if (query) {
        const candidate = `${satellite.name} ${satellite.id}`.toLowerCase();
        if (!candidate.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }

  getSatellite(id: string): Satellite | null {
    return this.satellites.get(id) ?? null;
  }

  filterByCategory(category: SatelliteCategory): Satellite[] {
    return this.getAllSatellites({ categories: [category] });
  }

  getOrbitPath(id: string): Position3D[] {
    const now = Date.now();
    const cached = this.orbitCache.get(id);
    if (cached && now - cached.timestamp < ORBIT_CACHE_TTL_MS) {
      return cached.points;
    }
    const satellite = this.satellites.get(id);
    if (!satellite) {
      return [];
    }
    const points = this.orbitalService.generateOrbitPath(satellite.tle, 240);
    this.orbitCache.set(id, {
      id,
      points,
      timestamp: now,
    });
    return points;
  }

  getCoverageArea(id: string): { latitude: number; longitude: number }[] {
    const satellite = this.satellites.get(id);
    if (!satellite?.position || satellite.altitude === null) {
      return [];
    }
    return this.orbitalService.calculateCoverageArea(satellite.position, satellite.altitude);
  }

  getVisibleFromLocation(request: VisibilityRequest): Satellite[] {
    const minElevation = request.minElevationDeg ?? 0;
    const earthRadius = 6371;
    return this.getAllSatellites().filter((satellite) => {
      const position = satellite.position;
      if (!position || satellite.altitude === null) {
        return false;
      }
      const centralAngle = this.angularDistance(
        request.latitude,
        request.longitude,
        position.latitude,
        position.longitude,
      );
      const horizonAngle = Math.acos(earthRadius / (earthRadius + satellite.altitude));
      const minElevationPenalty = (minElevation * Math.PI) / 360;
      return centralAngle <= Math.max(0, horizonAngle - minElevationPenalty);
    });
  }

  startTLEUpdateJob(): void {
    if (this.updateTask) {
      return;
    }
    this.updateTask = cron.schedule("0 0 * * *", async () => {
      try {
        await this.refreshTLEData();
      } catch (error) {
        console.error("Scheduled TLE refresh failed:", error);
      }
    });
  }

  async refreshTLEData(): Promise<void> {
    await this.tleService.updateAllCategories(DEFAULT_GROUPS);
    await this.loadSatellites(DEFAULT_GROUPS);
  }

  stopTLEUpdateJob(): void {
    this.updateTask?.stop();
    this.updateTask = null;
  }

  private toTLE(item: TLEItem): TLE {
    return {
      line1: item.line1,
      line2: item.line2,
      epoch: this.parseEpoch(item.line1),
    };
  }

  private parseEpoch(line1: string): number {
    const yearPart = Number(line1.slice(18, 20));
    const dayPart = Number(line1.slice(20, 32));
    if (!Number.isFinite(yearPart) || !Number.isFinite(dayPart)) {
      return Date.now();
    }
    const year = yearPart < 57 ? 2000 + yearPart : 1900 + yearPart;
    const dayInt = Math.floor(dayPart);
    const dayFraction = dayPart - dayInt;
    const start = Date.UTC(year, 0, 1);
    return start + (dayInt - 1) * 86_400_000 + dayFraction * 86_400_000;
  }

  private resolveCategory(group: string, item: TLEItem): SatelliteCategory {
    const name = item.name.toLowerCase();
    if (group === "stations" || name.includes("iss") || name.includes("tiangong")) {
      return "space_station";
    }
    if (group === "gps-ops" || group === "glo-ops" || group === "galileo") {
      return "navigation";
    }
    if (group === "weather" || name.includes("noaa") || name.includes("metop")) {
      return "weather";
    }
    if (group === "science" || name.includes("hubble") || name.includes("jwst") || name.includes("james webb")) {
      return "scientific";
    }
    if (group === "starlink" || name.includes("starlink") || name.includes("oneweb") || name.includes("iridium")) {
      return "communication";
    }
    return "earth_obs";
  }

  private angularDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const phi1 = toRad(lat1);
    const phi2 = toRad(lat2);
    const dLambda = toRad(lon2 - lon1);
    return Math.acos(
      Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda),
    );
  }
}
