import axios, { AxiosInstance } from "axios";
import { config } from "../config/config.js";
import type { BoundingBox, OpenSkyResponse } from "../types/aircraft.types.js";

const REQUESTS_PER_MINUTE = 10;
const CACHE_TTL_MS = 10_000;

interface CacheEntry {
  timestamp: number;
  payload: OpenSkyResponse;
}

export class OpenSkyService {
  private readonly client: AxiosInstance;
  private readonly requestTimestamps: number[] = [];
  private readonly cache = new Map<string, CacheEntry>();

  constructor() {
    this.client = axios.create({
      baseURL: config.opensky.baseUrl,
      timeout: 15_000,
    });
  }

  private getCacheKey(bounds?: BoundingBox): string {
    if (!bounds) {
      return "global";
    }
    return `${bounds.lamin}:${bounds.lomin}:${bounds.lamax}:${bounds.lomax}`;
  }

  private async throttle(): Promise<void> {
    const now = Date.now();
    while (this.requestTimestamps.length > 0 && now - this.requestTimestamps[0] > 60_000) {
      this.requestTimestamps.shift();
    }

    if (this.requestTimestamps.length >= REQUESTS_PER_MINUTE) {
      const waitMs = 60_000 - (now - this.requestTimestamps[0]);
      await new Promise((resolve) => setTimeout(resolve, Math.max(50, waitMs)));
    }

    this.requestTimestamps.push(Date.now());
  }

  async getAllAircraft(bounds?: BoundingBox): Promise<OpenSkyResponse> {
    const cacheKey = this.getCacheKey(bounds);
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.payload;
    }

    await this.throttle();

    const params = bounds
      ? {
          lamin: bounds.lamin,
          lomin: bounds.lomin,
          lamax: bounds.lamax,
          lomax: bounds.lomax,
        }
      : undefined;

    const auth =
      config.opensky.username && config.opensky.password
        ? {
            username: config.opensky.username,
            password: config.opensky.password,
          }
        : undefined;

    let attempt = 0;
    while (attempt < 3) {
      try {
        const response = await this.client.get<OpenSkyResponse>("", {
          params,
          auth,
          headers: { Accept: "application/json" },
        });

        this.cache.set(cacheKey, {
          timestamp: Date.now(),
          payload: response.data,
        });
        return response.data;
      } catch (error) {
        attempt += 1;
        if (attempt >= 3) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
      }
    }

    throw new Error("OpenSky request failed");
  }

  async getAircraftByICAO(icao24: string): Promise<(string | number | boolean | null)[] | null> {
    const payload = await this.getAllAircraft();
    if (!payload.states) {
      return null;
    }
    return payload.states.find((state) => String(state[0]).toLowerCase() === icao24.toLowerCase()) ?? null;
  }
}
