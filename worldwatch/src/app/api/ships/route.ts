import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ships: [],
    timestamp: Date.now(),
    message: "Ships API placeholder for later phases.",
  });
}

