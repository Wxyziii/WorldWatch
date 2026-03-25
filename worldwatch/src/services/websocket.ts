"use client";

import { io, Socket } from "socket.io-client";
import type { Aircraft } from "@/types/aircraft.types";
import { useAircraftStore } from "@/stores/useAircraftStore";

let socket: Socket | null = null;
let connecting = false;
let lastFailedConnectAt = 0;
const CONNECT_RETRY_COOLDOWN_MS = 30_000;

function getSocketUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";
}

function toHealthUrl(socketUrl: string): string {
  if (socketUrl.startsWith("ws://")) {
    return socketUrl.replace("ws://", "http://").replace(/\/+$/, "") + "/health";
  }
  if (socketUrl.startsWith("wss://")) {
    return socketUrl.replace("wss://", "https://").replace(/\/+$/, "") + "/health";
  }
  return socketUrl.replace(/\/+$/, "") + "/health";
}

async function pingBackendHealth(socketUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(toHealthUrl(socketUrl), {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function connectAircraftSocket() {
  if (socket) {
    return socket;
  }
  if (connecting) {
    return null;
  }

  const now = Date.now();
  if (now - lastFailedConnectAt < CONNECT_RETRY_COOLDOWN_MS) {
    return null;
  }

  const socketUrl = getSocketUrl();
  connecting = true;

  const backendReachable = await pingBackendHealth(socketUrl);
  if (!backendReachable) {
    lastFailedConnectAt = Date.now();
    connecting = false;
    useAircraftStore.getState().setConnected(false);
    return null;
  }

  socket = io(socketUrl, {
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 15_000,
    timeout: 10_000,
  });

  socket.on("connect", () => {
    socket?.emit("aircraft:subscribe");
    useAircraftStore.getState().setConnected(true);
  });

  socket.on("disconnect", () => {
    useAircraftStore.getState().setConnected(false);
  });

  socket.on("connect_error", () => {
    useAircraftStore.getState().setConnected(false);
  });

  socket.on("aircraft:update", (payload: Aircraft[]) => {
    useAircraftStore.getState().setAircraft(payload);
  });

  socket.on("aircraft:add", (payload: Aircraft[]) => {
    for (const aircraft of payload) {
      useAircraftStore.getState().addOrUpdateAircraft(aircraft);
    }
  });

  socket.on("aircraft:remove", (payload: string[]) => {
    for (const icao24 of payload) {
      useAircraftStore.getState().removeAircraft(icao24);
    }
  });

  connecting = false;
  return socket;
}

export function isAircraftSocketConnected(): boolean {
  return Boolean(socket?.connected);
}

export function disconnectAircraftSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
