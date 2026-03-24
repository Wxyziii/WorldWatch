import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    weather: [],
    timestamp: Date.now(),
    message: "Weather API placeholder for later phases.",
  });
}

