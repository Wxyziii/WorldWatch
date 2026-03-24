import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    tle: [],
    timestamp: Date.now(),
    message: "Satellite TLE API placeholder for later phases.",
  });
}

