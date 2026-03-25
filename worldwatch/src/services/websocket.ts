"use client";

import { io, Socket } from "socket.io-client";
import type { Aircraft } from "@/types/aircraft.types";
import { useAircraftStore } from "@/stores/useAircraftStore";

let socket: Socket | null = null;

function getSocketUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_WS_URL ?? "http://localhost:8080";
}

export function connectAircraftSocket() {
  if (socket) {
    return socket;
  }

  socket = io(getSocketUrl(), {
    transports: ["websocket"],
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

  return socket;
}

export function disconnectAircraftSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
