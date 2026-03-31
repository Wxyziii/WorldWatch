import type { BoundingBox } from "@/types/aircraft.types";
import type {
  PortApiResponse,
  Position2D,
  Ship,
  ShipApiResponse,
} from "@/types/ship.types";

const SHIPS_API_URL = "/api/ships";
const PORTS_API_URL = "/api/ports";
const MAX_EXTRAPOLATION_SECONDS = 120;
const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function fetchAllShips(): Promise<ShipApiResponse> {
  let response = await fetch(SHIPS_API_URL, { cache: "no-store" });
  if (response.status === 404) {
    response = await fetch(`${BACKEND_BASE_URL}/api/ships`, { cache: "no-store" });
  }
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error ?? `Failed to fetch ships: ${response.status}`);
  }
  return response.json();
}

export async function fetchPorts(bounds?: BoundingBox): Promise<PortApiResponse> {
  const params = new URLSearchParams();
  if (bounds) {
    params.set("lamin", bounds.lamin.toString());
    params.set("lomin", bounds.lomin.toString());
    params.set("lamax", bounds.lamax.toString());
    params.set("lomax", bounds.lomax.toString());
  }
  const url = params.toString() ? `${PORTS_API_URL}/bounds?${params.toString()}` : PORTS_API_URL;
  let response = await fetch(url, { cache: "no-store" });
  if (response.status === 404) {
    const fallbackUrl = params.toString()
      ? `${BACKEND_BASE_URL}/api/ports/bounds?${params.toString()}`
      : `${BACKEND_BASE_URL}/api/ports`;
    response = await fetch(fallbackUrl, { cache: "no-store" });
  }
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error ?? `Failed to fetch ports: ${response.status}`);
  }
  return response.json();
}

function normalizeLongitude(longitude: number): number {
  if (longitude > 180) return longitude - 360;
  if (longitude < -180) return longitude + 360;
  return longitude;
}

export function interpolateShipPosition(ship: Ship, currentTimeMs: number): Position2D {
  if (!Number.isFinite(ship.sog) || ship.sog <= 0 || !Number.isFinite(ship.cog)) {
    return {
      latitude: ship.latitude,
      longitude: ship.longitude,
      timestamp: ship.lastUpdate,
    };
  }

  const elapsedSeconds = Math.max(0, (currentTimeMs - ship.lastUpdate * 1000) / 1000);
  const projectedSeconds = Math.min(elapsedSeconds, MAX_EXTRAPOLATION_SECONDS);
  if (projectedSeconds <= 0) {
    return {
      latitude: ship.latitude,
      longitude: ship.longitude,
      timestamp: ship.lastUpdate,
    };
  }

  const speedMs = ship.sog * 0.514444;
  const distanceMeters = speedMs * projectedSeconds;
  const headingRad = (ship.cog * Math.PI) / 180;

  const earthRadius = 6371000;
  const latRad = (ship.latitude * Math.PI) / 180;
  const lonRad = (ship.longitude * Math.PI) / 180;
  const cosLat = Math.cos(latRad);

  const newLatRad = latRad + (distanceMeters / earthRadius) * Math.cos(headingRad);
  const newLonRad =
    Math.abs(cosLat) < 1e-6
      ? lonRad
      : lonRad + ((distanceMeters / earthRadius) * Math.sin(headingRad)) / cosLat;

  return {
    latitude: (newLatRad * 180) / Math.PI,
    longitude: normalizeLongitude((newLonRad * 180) / Math.PI),
    timestamp: Math.floor(currentTimeMs / 1000),
  };
}
