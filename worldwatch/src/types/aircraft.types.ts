/**
 * Aircraft tracking types for Phase 2
 * Based on OpenSky Network API response format
 */

export interface Aircraft {
  icao24: string;
  callsign: string | null;
  origin: string | null;
  destination: string | null;
  originCountry: string;
  longitude: number;
  latitude: number;
  altitude: number;
  onGround: boolean;
  velocity: number;
  heading: number;
  verticalRate: number;
  lastContact: number;
  lastUpdate: number;
  squawk: string | null;
  spiFlag: boolean;
  positionSource: number;
  category: number;
  trail?: Position3D[];
}

export interface Position3D {
  longitude: number;
  latitude: number;
  altitude: number;
  timestamp: number;
}

export interface AircraftFilters {
  altitudeMin: number;
  altitudeMax: number;
  speedMin: number;
  speedMax: number;
  onGroundOnly: boolean;
  airborneOnly: boolean;
  callsignSearch: string;
  countryFilter: string;
}

export interface AircraftPosition {
  longitude: number;
  latitude: number;
  altitude: number;
}

export const DEFAULT_AIRCRAFT_FILTERS: AircraftFilters = {
  altitudeMin: 0,
  altitudeMax: 50000,
  speedMin: 0,
  speedMax: 2000,
  onGroundOnly: false,
  airborneOnly: false,
  callsignSearch: "",
  countryFilter: "",
};

export interface BoundingBox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export interface OpenSkyState {
  icao24: string;
  callsign: string | null;
  origin_country: string;
  time_position: number | null;
  last_contact: number;
  longitude: number | null;
  latitude: number | null;
  baro_altitude: number | null;
  on_ground: boolean;
  velocity: number | null;
  true_track: number | null;
  vertical_rate: number | null;
  sensors: number[] | null;
  geo_altitude: number | null;
  squawk: string | null;
  spi: boolean;
  position_source: number;
  category: number;
}

export interface OpenSkyResponse {
  time: number;
  states: (string | number | boolean | null)[][] | null;
}

export interface AircraftApiResponse {
  aircraft: Aircraft[];
  timestamp: number;
  count: number;
  error?: string;
}

export type AltitudeCategory = "ground" | "low" | "medium" | "high" | "veryHigh";

export function getAltitudeCategory(altitude: number, onGround: boolean): AltitudeCategory {
  if (onGround || altitude <= 0) return "ground";
  if (altitude < 3000) return "low";
  if (altitude < 10000) return "medium";
  if (altitude < 12000) return "high";
  return "veryHigh";
}

export const ALTITUDE_COLORS: Record<AltitudeCategory, string> = {
  ground: "#6b7280",
  low: "#22c55e",
  medium: "#eab308",
  high: "#3b82f6",
  veryHigh: "#ef4444",
};

export function getCardinalDirection(heading: number): string {
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(heading / 45) % 8;
  return directions[index];
}

export function metersToFeet(meters: number): number {
  return Math.round(meters * 3.28084);
}

export function msToKmh(ms: number): number {
  return Math.round(ms * 3.6);
}

export function msToKnots(ms: number): number {
  return Math.round(ms * 1.94384);
}
