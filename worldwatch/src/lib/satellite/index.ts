import type { Cartesian3 } from "cesium";

export interface SatellitePosition {
  id: string;
  latitude: number;
  longitude: number;
  altitudeKm: number;
  position?: Cartesian3;
}

export interface TleRecord {
  id: string;
  name: string;
  line1: string;
  line2: string;
}

export function createEmptySatellitePositions(): SatellitePosition[] {
  return [];
}

