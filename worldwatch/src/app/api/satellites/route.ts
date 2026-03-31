import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.toString();
  const target = `${BACKEND_BASE}/api/satellites${query ? `?${query}` : ""}`;

  try {
    const response = await fetch(target, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      return NextResponse.json(
        {
          satellites: [],
          timestamp: Date.now(),
          count: 0,
          error: payload.error ?? `Backend satellites error: ${response.status}`,
        },
        { status: response.status },
      );
    }

    return NextResponse.json(await response.json(), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        satellites: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to fetch satellites",
      },
      { status: 500 },
    );
  }
}
