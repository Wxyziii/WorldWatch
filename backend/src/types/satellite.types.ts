import type { BoundingBox } from "./aircraft.types";

export type SatelliteCategory =
  | "space_station"
  | "communication"
  | "navigation"
  | "earth_obs"
  | "weather"
  | "scientific"
  | "military"
  | "amateur"
  | "debris";

export interface TLE {
  line1: string;
  line2: string;
  epoch: number;
}

export interface Position3D {
  latitude: number;
  longitude: number;
  altitude: number;
  timestamp: number;
}

export interface Velocity3D {
  x: number;
  y: number;
  z: number;
  speed: number;
}

export interface Position2D {
  latitude: number;
  longitude: number;
}

export interface Satellite {
  id: string;
  name: string;
  intlDesignator: string;
  category: SatelliteCategory;
  sourceGroup: string;
  tle: TLE;
  position: Position3D | null;
  velocity: Velocity3D | null;
  altitude: number | null;
  visibility: boolean;
  period: number;
  inclination: number;
  apogee: number;
  perigee: number;
  lastUpdate: number;
}

export interface SatelliteSnapshot {
  satellites: Satellite[];
  timestamp: number;
  count: number;
}

export interface OrbitPathSnapshot {
  id: string;
  points: Position3D[];
  timestamp: number;
}

export interface VisibilityRequest {
  latitude: number;
  longitude: number;
  minElevationDeg?: number;
}

export interface TLEFetchResult {
  group: string;
  fetchedAt: number;
  items: TLEItem[];
}

export interface TLEItem {
  id: string;
  name: string;
  line1: string;
  line2: string;
}

export interface SatelliteFilter {
  categories?: SatelliteCategory[];
  nameSearch?: string;
  altitudeMin?: number;
  altitudeMax?: number;
  bounds?: BoundingBox;
}
