import { NextRequest, NextResponse } from "next/server";
import type { Aircraft, OpenSkyResponse } from "@/types/aircraft.types";

const OPENSKY_API_URL = "https://opensky-network.org/api/states/all";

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

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lamin = searchParams.get("lamin");
  const lomin = searchParams.get("lomin");
  const lamax = searchParams.get("lamax");
  const lomax = searchParams.get("lomax");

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
      next: { revalidate: 10 },
    });

    if (!response.ok) {
      if (response.status === 429) {
        return NextResponse.json(
          { aircraft: [], timestamp: Date.now(), count: 0, error: "Rate limited by OpenSky" },
          { status: 429 },
        );
      }
      throw new Error(`OpenSky API error: ${response.status}`);
    }

    const data: OpenSkyResponse = await response.json();

    if (!data.states || data.states.length === 0) {
      return NextResponse.json({
        aircraft: [],
        timestamp: data.time * 1000,
        count: 0,
      });
    }

    const aircraft: Aircraft[] = [];
    for (const state of data.states) {
      const parsed = parseOpenSkyState(state);
      if (parsed) {
        aircraft.push(parsed);
      }
    }

    return NextResponse.json({
      aircraft,
      timestamp: data.time * 1000,
      count: aircraft.length,
    });
  } catch (error) {
    console.error("Aircraft API error:", error);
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


