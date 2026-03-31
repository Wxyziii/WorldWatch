import type { BoundingBox } from "./aircraft.types";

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

export interface Position2D {
  latitude: number;
  longitude: number;
  timestamp: number;
}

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

export interface ShipUpdate extends Partial<Omit<Ship, "mmsi" | "lastUpdate">> {
  mmsi: string;
  lastUpdate: number;
}

export interface ShipFilter {
  shipTypes?: ShipType[];
  navStatuses?: NavigationStatus[];
  speedMin?: number;
  speedMax?: number;
  nameSearch?: string;
  showAnchored?: boolean;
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

export interface AISFilter {
  boundingBoxes?: Array<[[number, number], [number, number]]>;
  mmsi?: string[];
  shipTypes?: number[];
  messageTypes?: string[];
}

export interface AISIncomingMessage {
  Message?: Record<string, unknown>;
  MetaData?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ShipSnapshot {
  ships: Ship[];
  timestamp: number;
  count: number;
}

export interface PortSnapshot {
  ports: Port[];
  timestamp: number;
  count: number;
}

export interface ShipBoundsQuery extends BoundingBox {}
