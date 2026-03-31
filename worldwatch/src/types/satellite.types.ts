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

export interface SatellitePosition {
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

export interface Satellite {
  id: string;
  name: string;
  intlDesignator: string;
  category: SatelliteCategory;
  sourceGroup: string;
  tle: TLE;
  position: SatellitePosition | null;
  velocity: Velocity3D | null;
  altitude: number | null;
  visibility: boolean;
  period: number;
  inclination: number;
  apogee: number;
  perigee: number;
  lastUpdate: number;
}

export interface SatelliteFilters {
  categories: SatelliteCategory[];
  altitudeMin: number;
  altitudeMax: number;
  inclinationMin: number;
  inclinationMax: number;
  nameSearch: string;
  showOrbits: boolean;
  showCoverage: boolean;
}

export interface SatelliteApiResponse {
  satellites: Satellite[];
  timestamp: number;
  count: number;
  error?: string;
}

export interface SatelliteOrbitResponse {
  id: string;
  orbit: SatellitePosition[];
  coverage: Array<{ latitude: number; longitude: number }>;
  timestamp: number;
  error?: string;
}

export const SATELLITE_CATEGORY_LABEL: Record<SatelliteCategory, string> = {
  space_station: "Space Station",
  communication: "Communication",
  navigation: "Navigation",
  earth_obs: "Earth Observation",
  weather: "Weather",
  scientific: "Scientific",
  military: "Military",
  amateur: "Amateur",
  debris: "Debris",
};

export const SATELLITE_CATEGORY_COLOR: Record<SatelliteCategory, string> = {
  space_station: "#ef4444",
  communication: "#3b82f6",
  navigation: "#22c55e",
  earth_obs: "#8b5cf6",
  weather: "#eab308",
  scientific: "#a855f7",
  military: "#f97316",
  amateur: "#06b6d4",
  debris: "#9ca3af",
};

export const DEFAULT_SATELLITE_FILTERS: SatelliteFilters = {
  categories: ["space_station", "communication", "navigation", "weather", "scientific", "earth_obs"],
  altitudeMin: 0,
  altitudeMax: 45_000,
  inclinationMin: 0,
  inclinationMax: 180,
  nameSearch: "",
  showOrbits: true,
  showCoverage: true,
};
