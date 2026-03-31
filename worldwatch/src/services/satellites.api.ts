import type {
  Satellite,
  SatelliteApiResponse,
  SatelliteOrbitResponse,
} from "@/types/satellite.types";

const SATELLITE_API_URL = "/api/satellites";
const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

async function parseJsonSafe(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function fetchSatellites(): Promise<SatelliteApiResponse> {
  let response = await fetch(SATELLITE_API_URL, { cache: "no-store" });
  if (response.status === 404) {
    response = await fetch(`${BACKEND_BASE_URL}/api/satellites`, { cache: "no-store" });
  }
  if (!response.ok) {
    const payload = (await parseJsonSafe(response)) as { error?: string };
    throw new Error(payload.error ?? `Failed to fetch satellites: ${response.status}`);
  }
  return (await response.json()) as SatelliteApiResponse;
}

export async function fetchSatelliteById(id: string): Promise<Satellite | null> {
  let response = await fetch(`${SATELLITE_API_URL}/${id}`, { cache: "no-store" });
  if (response.status === 404) {
    response = await fetch(`${BACKEND_BASE_URL}/api/satellites/${id}`, { cache: "no-store" });
  }
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    const payload = (await parseJsonSafe(response)) as { error?: string };
    throw new Error(payload.error ?? `Failed to fetch satellite ${id}: ${response.status}`);
  }
  return (await response.json()) as Satellite;
}

export async function fetchSatelliteOrbit(id: string): Promise<SatelliteOrbitResponse> {
  let response = await fetch(`${SATELLITE_API_URL}/orbit/${id}`, { cache: "no-store" });
  if (response.status === 404) {
    response = await fetch(`${BACKEND_BASE_URL}/api/satellites/orbit/${id}`, { cache: "no-store" });
  }
  if (!response.ok) {
    const payload = (await parseJsonSafe(response)) as { error?: string };
    throw new Error(payload.error ?? `Failed to fetch satellite orbit ${id}: ${response.status}`);
  }
  return (await response.json()) as SatelliteOrbitResponse;
}
