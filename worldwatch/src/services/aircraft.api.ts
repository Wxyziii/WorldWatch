import type {
  Aircraft,
  AircraftApiResponse,
  AircraftPosition,
  BoundingBox,
} from "@/types/aircraft.types";

const AIRCRAFT_API_URL = "/api/aircraft";
const MAX_EXTRAPOLATION_SECONDS = 90;

export async function fetchAllAircraft(bounds?: BoundingBox): Promise<AircraftApiResponse> {
  const params = new URLSearchParams();

  if (bounds) {
    params.set("lamin", bounds.lamin.toString());
    params.set("lomin", bounds.lomin.toString());
    params.set("lamax", bounds.lamax.toString());
    params.set("lomax", bounds.lomax.toString());
  }

  const url = params.toString()
    ? `${AIRCRAFT_API_URL}?${params.toString()}`
    : AIRCRAFT_API_URL;

  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error ?? `Failed to fetch aircraft: ${response.status}`);
  }

  return response.json();
}

export async function fetchAircraftByIcao(icao24: string): Promise<Aircraft | null> {
  const response = await fetchAllAircraft();

  if (response.error) {
    throw new Error(response.error);
  }

  return response.aircraft.find((ac) => ac.icao24 === icao24) ?? null;
}

function normalizeLongitude(longitude: number): number {
  if (longitude > 180) return longitude - 360;
  if (longitude < -180) return longitude + 360;
  return longitude;
}

export function interpolatePositionRaw(
  current: AircraftPosition,
  next: AircraftPosition,
  progress: number,
): AircraftPosition {
  const clamped = Math.max(0, Math.min(1, progress));
  let lonDelta = next.longitude - current.longitude;
  if (Math.abs(lonDelta) > 180) {
    lonDelta = lonDelta > 0 ? lonDelta - 360 : lonDelta + 360;
  }

  return {
    latitude: current.latitude + (next.latitude - current.latitude) * clamped,
    longitude: normalizeLongitude(current.longitude + lonDelta * clamped),
    altitude: current.altitude + (next.altitude - current.altitude) * clamped,
  };
}

export function interpolateAircraftPosition(
  aircraft: Aircraft,
  currentTime: number,
): AircraftPosition {
  if (
    !Number.isFinite(aircraft.velocity) ||
    aircraft.velocity <= 0 ||
    !Number.isFinite(aircraft.heading)
  ) {
    return {
      latitude: aircraft.latitude,
      longitude: aircraft.longitude,
      altitude: aircraft.altitude,
    };
  }

  const timeSinceUpdate = (currentTime - aircraft.lastUpdate * 1000) / 1000;
  if (timeSinceUpdate <= 0) {
    return {
      latitude: aircraft.latitude,
      longitude: aircraft.longitude,
      altitude: aircraft.altitude,
    };
  }

  const projectedSeconds = Math.min(timeSinceUpdate, MAX_EXTRAPOLATION_SECONDS);
  const distanceMeters = aircraft.velocity * projectedSeconds;
  const headingRad = (aircraft.heading * Math.PI) / 180;

  const earthRadius = 6371000;
  const latRad = (aircraft.latitude * Math.PI) / 180;
  const lonRad = (aircraft.longitude * Math.PI) / 180;
  const cosLat = Math.cos(latRad);

  const newLatRad =
    latRad + (distanceMeters / earthRadius) * Math.cos(headingRad);
  const newLonRad =
    Math.abs(cosLat) < 1e-6
      ? lonRad
      : lonRad + ((distanceMeters / earthRadius) * Math.sin(headingRad)) / cosLat;

  const altitudeChange = aircraft.verticalRate * projectedSeconds;

  return {
    latitude: (newLatRad * 180) / Math.PI,
    longitude: normalizeLongitude((newLonRad * 180) / Math.PI),
    altitude: Math.max(0, aircraft.altitude + altitudeChange),
  };
}

export const interpolatePosition = interpolateAircraftPosition;

export function getBoundsFromCamera(
  latitude: number,
  longitude: number,
  altitude: number,
): BoundingBox {
  // Calculate view radius based on altitude
  // At ground level (~1000m): ~2 degrees
  // At city level (~50,000m): ~5 degrees  
  // At country level (~500,000m): ~15 degrees
  // At continent level (~5,000,000m): ~40 degrees
  // At world level (~20,000,000m): ~60 degrees (max)
  
  let radiusDegrees: number;
  
  if (altitude < 50_000) {
    // Very zoomed in - small area
    radiusDegrees = 2 + (altitude / 50_000) * 3;
  } else if (altitude < 500_000) {
    // City to country view
    radiusDegrees = 5 + ((altitude - 50_000) / 450_000) * 10;
  } else if (altitude < 5_000_000) {
    // Country to continent view
    radiusDegrees = 15 + ((altitude - 500_000) / 4_500_000) * 25;
  } else {
    // World view - cap at 45 degrees for reasonable data
    radiusDegrees = 40 + Math.min(20, (altitude - 5_000_000) / 1_000_000);
  }
  
  // Cap at 60 degrees max (will cover a large region but not the whole world)
  radiusDegrees = Math.min(60, radiusDegrees);

  return {
    lamin: Math.max(-90, latitude - radiusDegrees),
    lamax: Math.min(90, latitude + radiusDegrees),
    lomin: Math.max(-180, longitude - radiusDegrees),
    lomax: Math.min(180, longitude + radiusDegrees),
  };
}
