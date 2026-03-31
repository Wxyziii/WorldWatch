import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET() {
  try {
    const response = await fetch(`${BACKEND_BASE}/api/conflicts/hotspots`, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          hotspots: [],
          timestamp: Date.now(),
          count: 0,
          error: `Backend hotspot error: ${response.status}`,
        },
        { status: response.status },
      );
    }
    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        hotspots: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to fetch hotspots from backend",
      },
      { status: 500 },
    );
  }
}
