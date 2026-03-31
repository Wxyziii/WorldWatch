import { NextResponse } from "next/server";

const BACKEND_BASE = process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";

export async function GET(_request: Request, context: { params: { id: string } }) {
  const target = `${BACKEND_BASE}/api/satellites/orbit/${encodeURIComponent(context.params.id)}`;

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
          error: payload.error ?? `Backend satellites orbit error: ${response.status}`,
        },
        { status: response.status },
      );
    }

    return NextResponse.json(await response.json(), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch satellite orbit" },
      { status: 500 },
    );
  }
}
