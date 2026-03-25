import { NextRequest, NextResponse } from "next/server";
import type { Aircraft, OpenSkyResponse } from "@/types/aircraft.types";

const OPENSKY_API_URL = "https://opensky-network.org/api/states/all";
const CACHE_TTL_MS = 20_000;
const STALE_CACHE_TTL_MS = 5 * 60_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;

interface AircraftSnapshot {
  aircraft: Aircraft[];
  timestamp: number;
  count: number;
  error?: string;
  stale?: boolean;
}

const routeCache = new Map<string, { timestamp: number; data: AircraftSnapshot }>();
let rateLimitedUntil = 0;

function parseOpenSkyState(state: (string | number | boolean | null)[]): Aircraft | null {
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
    _sensors, // eslint-disable-line @typescript-eslint/no-unused-vars
    geoAltitude,
    squawk,
    spi,
    positionSource,
    category,
  ] = state;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    latitude === null ||
    longitude === null
  ) {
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
    altitude: (geoAltitude as number) ?? (baroAltitude as number) ?? 0,
    onGround: Boolean(onGround),
    velocity: (velocity as number) ?? 0,
    heading: (trueTrack as number) ?? 0,
    verticalRate: (verticalRate as number) ?? 0,
    lastContact: (lastContact as number) ?? Date.now() / 1000,
    lastUpdate: (timePosition as number) ?? (lastContact as number) ?? Date.now() / 1000,
    squawk: squawk ? String(squawk) : null,
    spiFlag: Boolean(spi),
    positionSource: (positionSource as number) ?? 0,
    category: (category as number) ?? 0,
  };
}

function roundedBoundsKey(
  lamin: string | null,
  lomin: string | null,
  lamax: string | null,
  lomax: string | null,
): string {
  if (!lamin || !lomin || !lamax || !lomax) {
    return "global";
  }
  const round = (value: string) => (Math.round(Number(value) * 10) / 10).toFixed(1);
  return `${round(lamin)}:${round(lomin)}:${round(lamax)}:${round(lomax)}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lamin = searchParams.get("lamin");
  const lomin = searchParams.get("lomin");
  const lamax = searchParams.get("lamax");
  const lomax = searchParams.get("lomax");
  const cacheKey = roundedBoundsKey(lamin, lomin, lamax, lomax);
  const now = Date.now();
  const cached = routeCache.get(cacheKey);

  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, { status: 200 });
  }

  if (now < rateLimitedUntil) {
    if (cached && now - cached.timestamp < STALE_CACHE_TTL_MS) {
      return NextResponse.json(
        {
          ...cached.data,
          error: "Rate limited by OpenSky, serving cached aircraft data.",
          stale: true,
        } satisfies AircraftSnapshot,
        { status: 200 },
      );
    }
    return NextResponse.json(
      {
        aircraft: [],
        timestamp: now,
        count: 0,
        error: "Rate limited by OpenSky",
      } satisfies AircraftSnapshot,
      { status: 200 },
    );
  }

  try {
    const params = new URLSearchParams();

    if (lamin && lomin && lamax && lomax) {
      params.set("lamin", lamin);
      params.set("lomin", lomin);
      params.set("lamax", lamax);
      params.set("lomax", lomax);
    }

    const url = params.toString()
      ? `${OPENSKY_API_URL}?${params.toString()}`
      : OPENSKY_API_URL;

    const headers: HeadersInit = {
      Accept: "application/json",
    };

    const username = process.env.OPENSKY_USERNAME;
    const password = process.env.OPENSKY_PASSWORD;
    if (username && password) {
      const credentials = Buffer.from(`${username}:${password}`).toString("base64");
      headers.Authorization = `Basic ${credentials}`;
    }

    const response = await fetch(url, {
      headers,
      cache: "no-store",
    });

    if (!response.ok) {
      if (response.status === 429) {
        const retryAfterHeader = response.headers.get("retry-after");
        const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN;
        const cooldownMs = Number.isFinite(retryAfterSeconds)
          ? Math.max(15_000, retryAfterSeconds * 1000)
          : RATE_LIMIT_COOLDOWN_MS;
        rateLimitedUntil = Date.now() + cooldownMs;

        if (cached && now - cached.timestamp < STALE_CACHE_TTL_MS) {
          return NextResponse.json(
            {
              ...cached.data,
              error: "Rate limited by OpenSky, serving cached aircraft data.",
              stale: true,
            } satisfies AircraftSnapshot,
            { status: 200 },
          );
        }

        return NextResponse.json(
          {
            aircraft: [],
            timestamp: Date.now(),
            count: 0,
            error: "Rate limited by OpenSky",
          } satisfies AircraftSnapshot,
          { status: 200 },
        );
      }
      throw new Error(`OpenSky API error: ${response.status}`);
    }

    const data: OpenSkyResponse = await response.json();

    if (!data.states || data.states.length === 0) {
      const snapshot: AircraftSnapshot = {
        aircraft: [],
        timestamp: data.time * 1000,
        count: 0,
      };
      routeCache.set(cacheKey, { timestamp: Date.now(), data: snapshot });
      return NextResponse.json(snapshot, { status: 200 });
    }

    const aircraft: Aircraft[] = [];
    for (const state of data.states) {
      const parsed = parseOpenSkyState(state);
      if (parsed) {
        aircraft.push(parsed);
      }
    }

    const snapshot: AircraftSnapshot = {
      aircraft,
      timestamp: data.time * 1000,
      count: aircraft.length,
    };
    routeCache.set(cacheKey, { timestamp: Date.now(), data: snapshot });
    return NextResponse.json(snapshot, { status: 200 });
  } catch (error) {
    console.error("Aircraft API error:", error);
    if (cached && Date.now() - cached.timestamp < STALE_CACHE_TTL_MS) {
      return NextResponse.json(
        {
          ...cached.data,
          error: "OpenSky unavailable, serving cached aircraft data.",
          stale: true,
        } satisfies AircraftSnapshot,
        { status: 200 },
      );
    }
    return NextResponse.json(
      {
        aircraft: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}


