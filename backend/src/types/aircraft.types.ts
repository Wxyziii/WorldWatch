export interface BoundingBox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export interface OpenSkyResponse {
  time: number;
  states: (string | number | boolean | null)[][] | null;
}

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
  trail?: Position3D[];
}

export interface Position3D {
  longitude: number;
  latitude: number;
  altitude: number;
  timestamp: number;
}
