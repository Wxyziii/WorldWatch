import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const zoom = searchParams.get("zoom") ?? "4";

  try {
    const response = await fetch(`${BACKEND_BASE}/api/news/clusters?zoom=${encodeURIComponent(zoom)}`, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          clusters: [],
          timestamp: Date.now(),
          count: 0,
          zoomLevel: Number(zoom),
          error: `Backend clusters error: ${response.status}`,
        },
        { status: response.status },
      );
    }
    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        clusters: [],
        timestamp: Date.now(),
        count: 0,
        zoomLevel: Number(zoom),
        error: error instanceof Error ? error.message : "Failed to fetch clusters from backend",
      },
      { status: 500 },
    );
  }
}
