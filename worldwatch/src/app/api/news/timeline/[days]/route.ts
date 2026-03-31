import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET(
  _request: Request,
  context: { params: Promise<{ days: string }> },
) {
  const params = await context.params;
  const days = params.days ?? "7";
  try {
    const response = await fetch(`${BACKEND_BASE}/api/news/timeline/${encodeURIComponent(days)}`, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          events: [],
          timestamp: Date.now(),
          count: 0,
          days: Number(days),
          error: `Backend timeline error: ${response.status}`,
        },
        { status: response.status },
      );
    }
    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        events: [],
        timestamp: Date.now(),
        count: 0,
        days: Number(days),
        error: error instanceof Error ? error.message : "Failed to fetch timeline via backend",
      },
      { status: 500 },
    );
  }
}
