"use client";

import { io, Socket } from "socket.io-client";
import type { Aircraft } from "@/types/aircraft.types";
import type { Ship } from "@/types/ship.types";
import type { ConflictEvent, HotspotRegion, NewsEvent } from "@/types/news.types";
import { useAircraftStore } from "@/stores/useAircraftStore";
import { useShipStore } from "@/stores/useShipStore";
import { useNewsEventStore } from "@/stores/useNewsEventStore";

let socket: Socket | null = null;
let connecting = false;
let lastFailedConnectAt = 0;
let aircraftSubscribed = false;
let shipsSubscribed = false;
let newsSubscribed = false;
let conflictsSubscribed = false;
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

function subscribePendingChannels(): void {
  if (!socket?.connected) {
    return;
  }
  if (aircraftSubscribed) {
    socket.emit("aircraft:subscribe");
    useAircraftStore.getState().setConnected(true);
  }
  if (shipsSubscribed) {
    socket.emit("ships:subscribe");
    useShipStore.getState().setConnected(true);
  }
  if (newsSubscribed) {
    socket.emit("news:subscribe");
    useNewsEventStore.getState().setConnected(true);
  }
  if (conflictsSubscribed) {
    socket.emit("conflicts:subscribe");
    useNewsEventStore.getState().setConnected(true);
  }
}

function maybeDisconnectSocket(): void {
  if (!socket) return;
  if (aircraftSubscribed || shipsSubscribed || newsSubscribed || conflictsSubscribed) return;
  socket.disconnect();
  socket = null;
}

async function connectSocket(): Promise<Socket | null> {
  if (socket) {
    subscribePendingChannels();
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
    useShipStore.getState().setConnected(false);
    useNewsEventStore.getState().setConnected(false);
    return null;
  }

  socket = io(socketUrl, {
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 15_000,
    timeout: 10_000,
    autoConnect: true,
  });

  socket.on("connect", () => {
    subscribePendingChannels();
  });

  socket.on("disconnect", () => {
    useAircraftStore.getState().setConnected(false);
    useShipStore.getState().setConnected(false);
    useNewsEventStore.getState().setConnected(false);
  });

  socket.on("connect_error", () => {
    useAircraftStore.getState().setConnected(false);
    useShipStore.getState().setConnected(false);
    useNewsEventStore.getState().setConnected(false);
    socket = null;
    connecting = false;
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

  socket.on("ships:update", (payload: Ship[]) => {
    useShipStore.getState().setShips(payload);
  });

  socket.on("ships:add", (payload: Ship[]) => {
    for (const ship of payload) {
      useShipStore.getState().addOrUpdateShip(ship);
    }
  });

  socket.on("ships:remove", (payload: string[]) => {
    for (const mmsi of payload) {
      useShipStore.getState().removeShip(mmsi);
    }
  });

  socket.on("news:update", (payload: NewsEvent[]) => {
    useNewsEventStore.getState().setEvents(payload);
  });

  socket.on("news:add", (payload: NewsEvent[]) => {
    for (const event of payload) {
      useNewsEventStore.getState().addEvent(event);
    }
  });

  socket.on("conflicts:update", (payload: ConflictEvent[]) => {
    useNewsEventStore.getState().setConflicts(payload);
  });

  socket.on("conflicts:hotspots", (payload: HotspotRegion[]) => {
    useNewsEventStore.getState().setHotspots(payload);
  });

  connecting = false;
  return socket;
}

export async function connectAircraftSocket() {
  aircraftSubscribed = true;
  const connectedSocket = await connectSocket();
  if (connectedSocket?.connected) {
    connectedSocket.emit("aircraft:subscribe");
    useAircraftStore.getState().setConnected(true);
  }
  return connectedSocket;
}

export function isAircraftSocketConnected(): boolean {
  return Boolean(socket?.connected && aircraftSubscribed);
}

export function disconnectAircraftSocket() {
  aircraftSubscribed = false;
  if (socket?.connected) {
    socket.emit("aircraft:unsubscribe");
  }
  useAircraftStore.getState().setConnected(false);
  maybeDisconnectSocket();
}

export async function connectShipsSocket() {
  shipsSubscribed = true;
  const connectedSocket = await connectSocket();
  if (connectedSocket?.connected) {
    connectedSocket.emit("ships:subscribe");
    useShipStore.getState().setConnected(true);
  }
  return connectedSocket;
}

export function isShipsSocketConnected(): boolean {
  return Boolean(socket?.connected && shipsSubscribed);
}

export function disconnectShipsSocket() {
  shipsSubscribed = false;
  if (socket?.connected) {
    socket.emit("ships:unsubscribe");
  }
  useShipStore.getState().setConnected(false);
  maybeDisconnectSocket();
}

export async function connectNewsSocket() {
  newsSubscribed = true;
  const connectedSocket = await connectSocket();
  if (connectedSocket?.connected) {
    connectedSocket.emit("news:subscribe");
    useNewsEventStore.getState().setConnected(true);
  }
  return connectedSocket;
}

export function isNewsSocketConnected(): boolean {
  return Boolean(socket?.connected && newsSubscribed);
}

export function disconnectNewsSocket() {
  newsSubscribed = false;
  if (socket?.connected) {
    socket.emit("news:unsubscribe");
  }
  maybeDisconnectSocket();
}

export async function connectConflictsSocket() {
  conflictsSubscribed = true;
  const connectedSocket = await connectSocket();
  if (connectedSocket?.connected) {
    connectedSocket.emit("conflicts:subscribe");
    useNewsEventStore.getState().setConnected(true);
  }
  return connectedSocket;
}

export function isConflictsSocketConnected(): boolean {
  return Boolean(socket?.connected && conflictsSubscribed);
}

export function disconnectConflictsSocket() {
  conflictsSubscribed = false;
  if (socket?.connected) {
    socket.emit("conflicts:unsubscribe");
  }
  maybeDisconnectSocket();
}
