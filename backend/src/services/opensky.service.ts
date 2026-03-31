import axios, { AxiosInstance } from "axios";
import { config } from "../config/config";
import type { BoundingBox, OpenSkyResponse } from "../types/aircraft.types";

const REQUESTS_PER_MINUTE = 4;
const CACHE_TTL_MS = 60_000;
const RATE_LIMIT_COOLDOWN_MS = 5 * 60_000;
const TOKEN_REFRESH_MARGIN_MS = 30_000;

interface CacheEntry {
  timestamp: number;
  payload: OpenSkyResponse;
}

interface OAuthTokenState {
  token: string;
  expiresAtMs: number;
}

interface OAuthTokenResponse {
  access_token?: string;
  expires_in?: number;
}

export class OpenSkyRateLimitError extends Error {
  readonly retryAfterMs: number;

  constructor(retryAfterMs: number) {
    super(`OpenSky rate limited. Retry after ${Math.ceil(retryAfterMs / 1000)} seconds.`);
    this.name = "OpenSkyRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class OpenSkyService {
  private readonly client: AxiosInstance;
  private readonly requestTimestamps: number[] = [];
  private readonly cache = new Map<string, CacheEntry>();
  private rateLimitedUntil = 0;
  private oauthToken: OAuthTokenState | null = null;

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

  private parseRetryAfterMs(headerValue: unknown): number {
    if (typeof headerValue === "number" && Number.isFinite(headerValue) && headerValue > 0) {
      return headerValue * 1_000;
    }

    if (Array.isArray(headerValue) && headerValue.length > 0) {
      return this.parseRetryAfterMs(headerValue[0]);
    }

    if (typeof headerValue !== "string") {
      return RATE_LIMIT_COOLDOWN_MS;
    }

    const asSeconds = Number(headerValue);
    if (Number.isFinite(asSeconds) && asSeconds > 0) {
      return asSeconds * 1_000;
    }

    const asDate = Date.parse(headerValue);
    if (!Number.isNaN(asDate)) {
      const delta = asDate - Date.now();
      if (delta > 0) {
        return delta;
      }
    }

    return RATE_LIMIT_COOLDOWN_MS;
  }

  private async getOAuthToken(): Promise<string> {
    const now = Date.now();
    if (this.oauthToken && now < this.oauthToken.expiresAtMs) {
      return this.oauthToken.token;
    }

    const clientId = config.opensky.clientId;
    const clientSecret = config.opensky.clientSecret;
    if (!clientId || !clientSecret) {
      throw new Error("OpenSky OAuth credentials missing");
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    });

    const response = await axios.post<OAuthTokenResponse>(config.opensky.oauthTokenUrl, body.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      timeout: 15_000,
    });

    const accessToken = response.data.access_token;
    if (!accessToken) {
      throw new Error("OpenSky OAuth token response missing access_token");
    }

    const expiresInSeconds = response.data.expires_in ?? 1800;
    const expiresAtMs = Date.now() + Math.max(60_000, expiresInSeconds * 1000 - TOKEN_REFRESH_MARGIN_MS);
    this.oauthToken = {
      token: accessToken,
      expiresAtMs,
    };

    return accessToken;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    if (config.opensky.clientId && config.opensky.clientSecret) {
      const token = await this.getOAuthToken();
      return { Authorization: `Bearer ${token}` };
    }

    if (config.opensky.username && config.opensky.password) {
      const credentials = Buffer.from(`${config.opensky.username}:${config.opensky.password}`).toString("base64");
      return { Authorization: `Basic ${credentials}` };
    }

    return {};
  }

  async getAllAircraft(bounds?: BoundingBox): Promise<OpenSkyResponse> {
    const cacheKey = this.getCacheKey(bounds);
    const now = Date.now();
    const cached = this.cache.get(cacheKey);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return cached.payload;
    }

    if (now < this.rateLimitedUntil) {
      if (cached) {
        return cached.payload;
      }
      throw new OpenSkyRateLimitError(this.rateLimitedUntil - now);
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

    let attempt = 0;
    while (attempt < 3) {
      try {
        const authHeaders = await this.getAuthHeaders();
        const response = await this.client.get<OpenSkyResponse>("", {
          params,
          headers: {
            Accept: "application/json",
            ...authHeaders,
          },
        });

        this.cache.set(cacheKey, {
          timestamp: Date.now(),
          payload: response.data,
        });
        this.rateLimitedUntil = 0;
        return response.data;
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 429) {
          const retryAfterHeader =
            error.response.headers["x-rate-limit-retry-after-seconds"] ?? error.response.headers["retry-after"];
          const retryAfterMs = this.parseRetryAfterMs(retryAfterHeader);
          this.rateLimitedUntil = Date.now() + retryAfterMs;
          if (cached) {
            return cached.payload;
          }
          throw new OpenSkyRateLimitError(retryAfterMs);
        }
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          this.oauthToken = null;
        }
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
