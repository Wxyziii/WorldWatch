import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function POST(request: Request) {
  try {
    const payload = await request.json().catch(() => ({}));
    const response = await fetch(`${BACKEND_BASE}/api/news/search`, {
      method: "POST",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          events: [],
          timestamp: Date.now(),
          count: 0,
          error: `Backend news search error: ${response.status}`,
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
        error: error instanceof Error ? error.message : "Failed to search news via backend",
      },
      { status: 500 },
    );
  }
}
