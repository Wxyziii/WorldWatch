import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const hasBounds =
    searchParams.has("lamin") &&
    searchParams.has("lomin") &&
    searchParams.has("lamax") &&
    searchParams.has("lomax");

  const endpoint = hasBounds ? "/api/ports/bounds" : "/api/ports";
  const url = hasBounds ? `${BACKEND_BASE}${endpoint}?${searchParams.toString()}` : `${BACKEND_BASE}${endpoint}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ports: [],
          timestamp: Date.now(),
          count: 0,
          error: `Backend ports error: ${response.status}`,
        },
        { status: response.status },
      );
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        ports: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to fetch ports from backend",
      },
      { status: 500 },
    );
  }
}
