import type { BoundingBox } from "./aircraft.types";

export type InfrastructureType =
  | "airport"
  | "seaport"
  | "power_plant"
  | "railway"
  | "undersea_cable"
  | "data_center";

export interface BaseInfrastructure {
  id: string;
  name: string | null;
  country: string | null;
}

export interface Airport extends BaseInfrastructure {
  iataCode: string | null;
  icaoCode: string | null;
  latitude: number;
  longitude: number;
  elevation: number | null;
  type: string | null;
  size: "major" | "regional" | "small" | null;
  city: string | null;
  timezone: string | null;
  runways: unknown;
}

export interface Seaport extends BaseInfrastructure {
  unlocode: string | null;
  latitude: number;
  longitude: number;
  type: string | null;
  size: "major" | "medium" | "small" | null;
  harborSize: string | null;
  harborType: string | null;
  cargoWharf: boolean | null;
}

export interface PowerPlant extends BaseInfrastructure {
  latitude: number;
  longitude: number;
  type: string | null;
  capacity: number | null;
  fuel: string | null;
  secondaryFuel: string | null;
  commissioningYear: number | null;
  owner: string | null;
  source: string | null;
}

export interface Railway extends BaseInfrastructure {
  geometry: unknown;
  type: string | null;
  gauge: number | null;
  electrified: boolean | null;
  voltage: string | null;
  maxSpeed: number | null;
  operator: string | null;
  lengthKm: number | null;
}

export interface UnderseaCable extends BaseInfrastructure {
  geometry: unknown;
  length: number | null;
  owners: string[] | null;
  activationYear: number | null;
  readyForService: number | null;
  capacity: string | null;
  isActive: boolean;
  color: string | null;
  cableId: string | null;
  landingPoints: unknown;
}

export interface DataCenter extends BaseInfrastructure {
  latitude: number;
  longitude: number;
  operator: string | null;
  tier: number | null;
  size: "small" | "medium" | "large" | "hyperscale" | null;
  totalCapacity: number | null;
  city: string | null;
  openedYear: number | null;
}

export interface InfrastructureSearchItem {
  id: string;
  name: string;
  type: InfrastructureType;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  rank: number;
}

export interface InfrastructureQueryOptions {
  bounds?: BoundingBox;
  zoom?: number;
  limit?: number;
}

export interface OSMBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface OSMElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: Array<{ lat: number; lon: number }>;
  nodes?: number[];
}

