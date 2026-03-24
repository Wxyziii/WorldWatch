import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    wildfires: [],
    timestamp: Date.now(),
    message: "Wildfires API placeholder for later phases.",
  });
}

