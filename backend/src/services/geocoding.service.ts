import axios, { type AxiosInstance } from "axios";
import type { Coordinates } from "../types/news.types";

interface CachedGeocode extends Coordinates {
  displayName: string;
  source: "cache" | "nominatim";
  cachedAt: number;
}

const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const NOMINATIM_MIN_INTERVAL_MS = 1_100;
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60_000;

export class GeocodingService {
  private readonly cache = new Map<string, CachedGeocode>();
  private readonly client: AxiosInstance;
  private lastRequestAt = 0;

  constructor() {
    this.client = axios.create({
      timeout: 10_000,
      headers: {
        "User-Agent": "OSINT-Globe/1.0 (educational project)",
      },
    });
  }

  async geocode(location: string): Promise<Coordinates | null> {
    const normalized = this.normalizeLocation(location);
    if (!normalized) {
      return null;
    }

    const cached = this.cache.get(normalized);
    if (cached && Date.now() - cached.cachedAt < CACHE_MAX_AGE_MS) {
      return { latitude: cached.latitude, longitude: cached.longitude };
    }

    const result = await this.callNominatimAPI(normalized);
    if (!result) {
      return null;
    }

    this.cache.set(normalized, {
      ...result,
      source: "nominatim",
      cachedAt: Date.now(),
    });

    return { latitude: result.latitude, longitude: result.longitude };
  }

  async reverseGeocode(lat: number, lon: number): Promise<string> {
    await this.waitForRateLimit();
    const response = await this.client.get(NOMINATIM_REVERSE_URL, {
      params: {
        format: "jsonv2",
        lat,
        lon,
        zoom: 10,
      },
    });

    const displayName = String(response.data?.display_name ?? "").trim();
    return displayName || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  }

  private async callNominatimAPI(location: string): Promise<(Coordinates & { displayName: string }) | null> {
    await this.waitForRateLimit();
    const response = await this.client.get(NOMINATIM_SEARCH_URL, {
      params: {
        q: location,
        format: "jsonv2",
        limit: 1,
      },
    });

    const first = Array.isArray(response.data) ? response.data[0] : null;
    if (!first) {
      return null;
    }

    const latitude = Number(first.lat);
    const longitude = Number(first.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    const displayName = String(first.display_name ?? location);
    return { latitude, longitude, displayName };
  }

  private normalizeLocation(location: string): string {
    return location.trim().toLowerCase().replace(/\s+/g, " ");
  }

  private async waitForRateLimit(): Promise<void> {
    const now = Date.now();
    const waitMs = NOMINATIM_MIN_INTERVAL_MS - (now - this.lastRequestAt);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    this.lastRequestAt = Date.now();
  }
}
