import type { Aircraft } from "../types/aircraft.types.js";

export function parseOpenSkyState(state: (string | number | boolean | null)[]): Aircraft | null {
  const [
    icao24,
    callsign,
    originCountry,
    timePosition,
    lastContact,
    longitude,
    latitude,
    baroAltitude,
    onGround,
    velocity,
    trueTrack,
    verticalRate,
    _sensors,
    geoAltitude,
    squawk,
  ] = state;

  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return null;
  }

  return {
    icao24: String(icao24),
    callsign: callsign ? String(callsign).trim() : null,
    origin: null,
    destination: null,
    originCountry: String(originCountry),
    longitude,
    latitude,
    altitude:
      (typeof geoAltitude === "number" ? geoAltitude : null) ??
      (typeof baroAltitude === "number" ? baroAltitude : null) ??
      0,
    onGround: Boolean(onGround),
    velocity: typeof velocity === "number" ? velocity : 0,
    heading: typeof trueTrack === "number" ? trueTrack : 0,
    verticalRate: typeof verticalRate === "number" ? verticalRate : 0,
    lastContact: typeof lastContact === "number" ? lastContact : Math.floor(Date.now() / 1000),
    lastUpdate:
      typeof timePosition === "number"
        ? timePosition
        : typeof lastContact === "number"
          ? lastContact
          : Math.floor(Date.now() / 1000),
    squawk: squawk ? String(squawk) : null,
  };
}
