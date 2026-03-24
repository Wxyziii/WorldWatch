import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  return NextResponse.json({
    query: q,
    results: [],
    message: "Geocoding integration point placeholder.",
  });
}

