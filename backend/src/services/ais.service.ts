import WebSocket from "ws";
import { config } from "../config/config";
import type { AISFilter, AISIncomingMessage, NavigationStatus, ShipType, ShipUpdate } from "../types/ship.types";

const MESSAGE_TYPES = ["PositionReport", "ShipStaticData"];

function mapShipTypeCode(code: number | undefined): ShipType {
  if (typeof code !== "number") return "other";
  if (code >= 70 && code <= 79) return "cargo";
  if (code >= 80 && code <= 89) return "tanker";
  if (code >= 60 && code <= 69) return "passenger";
  if (code === 30) return "fishing";
  if (code === 31 || code === 32) return "tug";
  if (code === 36) return "sailing";
  if (code === 37) return "pleasure";
  if (code === 35) return "military";
  return "other";
}

function mapNavigationStatus(code: number | undefined): NavigationStatus {
  switch (code) {
    case 0:
      return "underway_engine";
    case 1:
      return "at_anchor";
    case 2:
      return "not_under_command";
    case 3:
      return "restricted";
    case 4:
      return "constrained";
    case 5:
      return "moored";
    case 6:
      return "aground";
    case 7:
      return "fishing";
    case 8:
      return "underway_sailing";
    default:
      return "undefined";
  }
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseAisMessage(data: AISIncomingMessage): ShipUpdate | null {
  const message = data.Message as Record<string, unknown> | undefined;
  if (!message) {
    return null;
  }

  const position = (message.PositionReport as Record<string, unknown> | undefined) ?? null;
  const staticData = (message.ShipStaticData as Record<string, unknown> | undefined) ?? null;
  if (!position && !staticData) {
    return null;
  }

  const mmsi = String(
    (position?.UserID as number | string | undefined) ??
      (staticData?.UserID as number | string | undefined) ??
      "",
  ).trim();
  if (!mmsi) {
    return null;
  }

  const latitude = asNumber(position?.Latitude);
  const longitude = asNumber(position?.Longitude);
  const updateUnix = Math.floor(Date.now() / 1000);

  const dimensions = (staticData?.Dimension as Record<string, unknown> | undefined) ?? {};
  const toBow = asNumber(dimensions.A);
  const toStern = asNumber(dimensions.B);
  const toPort = asNumber(dimensions.C);
  const toStarboard = asNumber(dimensions.D);

  const length = toBow !== null && toStern !== null ? toBow + toStern : null;
  const width = toPort !== null && toStarboard !== null ? toPort + toStarboard : null;

  const etaRaw = staticData?.ETA as Record<string, unknown> | undefined;
  const eta =
    etaRaw &&
    typeof etaRaw.Month === "number" &&
    typeof etaRaw.Day === "number" &&
    typeof etaRaw.Hour === "number" &&
    typeof etaRaw.Minute === "number"
      ? `${String(etaRaw.Month).padStart(2, "0")}-${String(etaRaw.Day).padStart(2, "0")} ${String(
          etaRaw.Hour,
        ).padStart(2, "0")}:${String(etaRaw.Minute).padStart(2, "0")} UTC`
      : null;

  const update: ShipUpdate = {
    mmsi,
    lastUpdate: updateUnix,
    sog: asNumber(position?.Sog) ?? 0,
    cog: asNumber(position?.Cog) ?? 0,
    heading: asNumber(position?.TrueHeading),
    navStatus: mapNavigationStatus(asNumber(position?.NavigationalStatus) ?? undefined),
    destination:
      typeof staticData?.Destination === "string" && staticData.Destination.trim()
        ? staticData.Destination.trim()
        : null,
    eta,
    draught: asNumber(staticData?.MaximumStaticDraught),
    imo:
      typeof staticData?.ImoNumber === "number" || typeof staticData?.ImoNumber === "string"
        ? String(staticData.ImoNumber)
        : null,
    name: typeof staticData?.Name === "string" && staticData.Name.trim() ? staticData.Name.trim() : "Unknown vessel",
    callsign:
      typeof staticData?.CallSign === "string" && staticData.CallSign.trim()
        ? staticData.CallSign.trim()
        : null,
    shipType: mapShipTypeCode(asNumber(staticData?.Type) ?? undefined),
    length,
    width,
  };

  if (latitude !== null && longitude !== null) {
    update.latitude = latitude;
    update.longitude = longitude;
  }

  return update;
}

export class AISService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private readonly listeners = new Set<(ship: ShipUpdate) => void>();
  private shouldReconnect = true;
  private readonly filter: AISFilter;
  private readonly apiKey: string | null;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.apiKey = config.aisstream.apiKey ?? null;
    this.filter = {
      boundingBoxes: config.aisstream.boundingBoxes,
      messageTypes: MESSAGE_TYPES,
    };
  }

  connect(): void {
    this.shouldReconnect = true;
    if (!this.apiKey) {
      console.warn("AISStream API key missing. Ship tracking disabled.");
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.ws = new WebSocket(config.aisstream.wsUrl);

    this.ws.on("open", () => {
      this.reconnectAttempts = 0;
      this.subscribe(this.filter);
    });

    this.ws.on("message", (rawMessage) => {
      try {
        const payload = JSON.parse(String(rawMessage)) as AISIncomingMessage;
        const shipUpdate = parseAisMessage(payload);
        if (!shipUpdate) {
          return;
        }
        for (const listener of this.listeners) {
          listener(shipUpdate);
        }
      } catch (error) {
        console.warn("AIS message parse error:", error instanceof Error ? error.message : error);
      }
    });

    this.ws.on("close", () => {
      this.ws = null;
      if (this.shouldReconnect) {
        this.reconnect();
      }
    });

    this.ws.on("error", (error) => {
      console.warn("AIS websocket error:", error instanceof Error ? error.message : error);
    });
  }

  disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  subscribe(filter: AISFilter): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.apiKey) {
      return;
    }

    const payload: Record<string, unknown> = {
      APIKey: this.apiKey,
      BoundingBoxes: filter.boundingBoxes ?? this.filter.boundingBoxes,
      FilterMessageTypes: filter.messageTypes ?? MESSAGE_TYPES,
    };
    if (filter.mmsi && filter.mmsi.length > 0) {
      payload["FiltersShipMMSI"] = filter.mmsi;
    }
    if (filter.shipTypes && filter.shipTypes.length > 0) {
      payload["FiltersShipType"] = filter.shipTypes;
    }

    this.ws.send(JSON.stringify(payload));
  }

  onMessage(callback: (ship: ShipUpdate) => void): void {
    this.listeners.add(callback);
  }

  reconnect(): void {
    const maxDelay = 30_000;
    const delay = Math.min(maxDelay, 1000 * 2 ** this.reconnectAttempts);
    this.reconnectAttempts += 1;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}
