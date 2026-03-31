export interface Position2D {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export type ShipType =
  | "cargo"
  | "tanker"
  | "passenger"
  | "fishing"
  | "tug"
  | "pleasure"
  | "military"
  | "sailing"
  | "other";

export type NavigationStatus =
  | "underway_engine"
  | "at_anchor"
  | "not_under_command"
  | "restricted"
  | "constrained"
  | "moored"
  | "aground"
  | "fishing"
  | "underway_sailing"
  | "undefined";

export interface Ship {
  mmsi: string;
  imo: string | null;
  name: string;
  callsign: string | null;
  shipType: ShipType;
  latitude: number;
  longitude: number;
  sog: number;
  cog: number;
  heading: number | null;
  navStatus: NavigationStatus;
  destination: string | null;
  eta: string | null;
  draught: number | null;
  length: number | null;
  width: number | null;
  lastUpdate: number;
  trail?: Position2D[];
}

export interface Port {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  type: "seaport" | "river_port" | "container_terminal";
  unlocode: string;
  importance: number;
}

export interface ShipFilters {
  shipTypes: ShipType[];
  navStatuses: NavigationStatus[];
  speedMin: number;
  speedMax: number;
  nameSearch: string;
  showAnchored: boolean;
}

export interface ShipApiResponse {
  ships: Ship[];
  timestamp: number;
  count: number;
  error?: string;
}

export interface PortApiResponse {
  ports: Port[];
  timestamp: number;
  count: number;
  error?: string;
}

export const DEFAULT_SHIP_FILTERS: ShipFilters = {
  shipTypes: [],
  navStatuses: [],
  speedMin: 0,
  speedMax: 50,
  nameSearch: "",
  showAnchored: true,
};

export const SHIP_TYPE_LABEL: Record<ShipType, string> = {
  cargo: "Cargo",
  tanker: "Tanker",
  passenger: "Passenger",
  fishing: "Fishing",
  tug: "Tug",
  pleasure: "Pleasure",
  military: "Military",
  sailing: "Sailing",
  other: "Other",
};

export const NAV_STATUS_LABEL: Record<NavigationStatus, string> = {
  underway_engine: "Underway (engine)",
  at_anchor: "At anchor",
  not_under_command: "Not under command",
  restricted: "Restricted maneuverability",
  constrained: "Constrained by draught",
  moored: "Moored",
  aground: "Aground",
  fishing: "Engaged in fishing",
  underway_sailing: "Underway sailing",
  undefined: "Undefined",
};

export const NAV_STATUS_COLOR: Record<NavigationStatus, string> = {
  underway_engine: "#22c55e",
  at_anchor: "#eab308",
  not_under_command: "#ef4444",
  restricted: "#f97316",
  constrained: "#f59e0b",
  moored: "#3b82f6",
  aground: "#dc2626",
  fishing: "#14b8a6",
  underway_sailing: "#0ea5e9",
  undefined: "#9ca3af",
};

export function knotsToKmh(knots: number): number {
  return Math.round(knots * 1.852);
}

export function getShipCardinalDirection(degrees: number): string {
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round((degrees % 360) / 45) % 8;
  return directions[index];
}
