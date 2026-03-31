import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
  type EciVec3,
  type SatRec,
} from "satellite.js";
import type { Position2D, Position3D, TLE, Velocity3D } from "../types/satellite.types";

const EARTH_RADIUS_KM = 6371;
const MU_EARTH = 398600.4418;

export class OrbitalService {
  private readonly satrecCache = new Map<string, SatRec>();

  calculatePosition(tle: TLE, date: Date): Position3D | null {
    const satrec = this.getSatrec(tle);
    const state = propagate(satrec, date);
    if (!this.isEciVec3(state.position)) {
      return null;
    }
    const gmst = gstime(date);
    const geodetic = eciToGeodetic(state.position, gmst);
    const latitude = degreesLat(geodetic.latitude);
    const longitude = this.normalizeLongitude(degreesLong(geodetic.longitude));
    return {
      latitude,
      longitude,
      altitude: geodetic.height,
      timestamp: date.getTime(),
    };
  }

  calculateVelocity(tle: TLE, date: Date): Velocity3D | null {
    const satrec = this.getSatrec(tle);
    const state = propagate(satrec, date);
    if (!this.isEciVec3(state.velocity)) {
      return null;
    }
    const { x, y, z } = state.velocity;
    return {
      x,
      y,
      z,
      speed: Math.sqrt(x * x + y * y + z * z),
    };
  }

  isInSunlight(position: Position3D, date: Date): boolean {
    const dayOfYear = this.getDayOfYear(date);
    const solarDeclination = 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
    const hourAngle = ((date.getUTCHours() + date.getUTCMinutes() / 60 - 12) * Math.PI) / 12;

    const lat = this.toRad(position.latitude);
    const decl = this.toRad(solarDeclination);
    const sunElevation = Math.asin(
      Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle),
    );
    return sunElevation > -this.toRad(10);
  }

  calculateOrbitalPeriod(tle: TLE): number {
    const meanMotion = Number(tle.line2.slice(52, 63).trim());
    if (!Number.isFinite(meanMotion) || meanMotion <= 0) {
      return 0;
    }
    return 1440 / meanMotion;
  }

  generateOrbitPath(tle: TLE, steps = 180): Position3D[] {
    const periodMinutes = this.calculateOrbitalPeriod(tle);
    if (!Number.isFinite(periodMinutes) || periodMinutes <= 0) {
      return [];
    }
    const start = Date.now();
    const stepMs = (periodMinutes * 60_000) / steps;
    const points: Position3D[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const point = this.calculatePosition(tle, new Date(start + i * stepMs));
      if (point) {
        points.push(point);
      }
    }
    return points;
  }

  calculateGroundTrack(tle: TLE, durationMinutes = 120, steps = 240): Position2D[] {
    const start = Date.now();
    const stepMs = (durationMinutes * 60_000) / steps;
    const points: Position2D[] = [];
    let previousLon: number | null = null;

    for (let i = 0; i <= steps; i += 1) {
      const point = this.calculatePosition(tle, new Date(start + i * stepMs));
      if (!point) {
        continue;
      }
      if (previousLon !== null && Math.abs(point.longitude - previousLon) > 180) {
        // Dateline crossing split marker by adding edge point.
        points.push({
          latitude: point.latitude,
          longitude: point.longitude > 0 ? 180 : -180,
        });
      }
      points.push({
        latitude: point.latitude,
        longitude: point.longitude,
      });
      previousLon = point.longitude;
    }
    return points;
  }

  calculateCoverageArea(position: Position3D, altitudeKm: number, points = 72): Position2D[] {
    const angularDistance = Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + Math.max(0, altitudeKm)));
    const lat1 = this.toRad(position.latitude);
    const lon1 = this.toRad(position.longitude);
    const result: Position2D[] = [];

    for (let i = 0; i < points; i += 1) {
      const bearing = (2 * Math.PI * i) / points;
      const lat2 = Math.asin(
        Math.sin(lat1) * Math.cos(angularDistance) +
          Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing),
      );
      const lon2 =
        lon1 +
        Math.atan2(
          Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
          Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
        );
      result.push({
        latitude: this.toDeg(lat2),
        longitude: this.normalizeLongitude(this.toDeg(lon2)),
      });
    }

    return result;
  }

  estimateApogeePerigee(tle: TLE): { apogee: number; perigee: number } {
    const eccentricity = Number(`0.${tle.line2.slice(26, 33).trim()}`);
    const meanMotion = Number(tle.line2.slice(52, 63).trim());
    const nRadSec = (meanMotion * 2 * Math.PI) / 86400;
    const a = Math.cbrt(MU_EARTH / (nRadSec * nRadSec));
    return {
      apogee: a * (1 + eccentricity) - EARTH_RADIUS_KM,
      perigee: a * (1 - eccentricity) - EARTH_RADIUS_KM,
    };
  }

  private getSatrec(tle: TLE): SatRec {
    const key = `${tle.line1}|${tle.line2}`;
    const cached = this.satrecCache.get(key);
    if (cached) {
      return cached;
    }
    const satrec = twoline2satrec(tle.line1, tle.line2);
    this.satrecCache.set(key, satrec);
    return satrec;
  }

  private normalizeLongitude(longitude: number): number {
    if (longitude > 180) return longitude - 360;
    if (longitude < -180) return longitude + 360;
    return longitude;
  }

  private isEciVec3(value: unknown): value is EciVec3<number> {
    if (!value || typeof value !== "object") {
      return false;
    }
    const candidate = value as { x?: unknown; y?: unknown; z?: unknown };
    return (
      typeof candidate.x === "number" &&
      typeof candidate.y === "number" &&
      typeof candidate.z === "number"
    );
  }

  private toRad(value: number): number {
    return (value * Math.PI) / 180;
  }

  private toDeg(value: number): number {
    return (value * 180) / Math.PI;
  }

  private getDayOfYear(date: Date): number {
    const start = Date.UTC(date.getUTCFullYear(), 0, 0);
    return Math.floor((date.getTime() - start) / 86_400_000);
  }
}
