import { Server as HttpServer } from "node:http";
import { Server, Socket } from "socket.io";
import type { Aircraft } from "../types/aircraft.types";
import type { Ship } from "../types/ship.types";
import type { ConflictEvent, HotspotRegion, NewsEvent } from "../types/news.types";
import { AuthService } from "./auth.service";
import { logger } from "../utils/logger";

export class WebSocketService {
  private io: Server | null = null;
  private readonly authService = new AuthService();

  init(httpServer: HttpServer, corsOrigin: string): void {
    this.io = new Server(httpServer, {
      cors: {
        origin: corsOrigin,
        methods: ["GET", "POST"],
      },
    });
    this.io.use((socket, next) => {
      const authToken = typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : undefined;
      const headerToken = this.extractBearerToken(socket.handshake.headers.authorization);
      const token = authToken ?? headerToken;

      if (!token) {
        next();
        return;
      }

      try {
        const payload = this.authService.verifyAccessToken(token);
        socket.data.auth = payload;
        next();
      } catch (error) {
        logger.warn("Socket authentication failed", {
          socketId: socket.id,
          error: error instanceof Error ? error.message : String(error),
        });
        next(new Error("Authentication error"));
      }
    });
    this.io.on("connection", (socket) => this.onConnection(socket));
  }

  broadcastAircraftUpdate(aircraft: Aircraft[]): void {
    this.io?.emit("aircraft:update", aircraft);
  }

  broadcastAircraftAdd(aircraft: Aircraft[]): void {
    if (aircraft.length > 0) {
      this.io?.emit("aircraft:add", aircraft);
    }
  }

  broadcastAircraftRemove(icao24List: string[]): void {
    if (icao24List.length > 0) {
      this.io?.emit("aircraft:remove", icao24List);
    }
  }

  broadcastShipsUpdate(ships: Ship[]): void {
    this.io?.emit("ships:update", ships);
  }

  broadcastShipsAdd(ships: Ship[]): void {
    if (ships.length > 0) {
      this.io?.emit("ships:add", ships);
    }
  }

  broadcastShipsRemove(mmsiList: string[]): void {
    if (mmsiList.length > 0) {
      this.io?.emit("ships:remove", mmsiList);
    }
  }

  broadcastNewsUpdate(events: NewsEvent[]): void {
    this.io?.emit("news:update", events);
  }

  broadcastNewsAdd(events: NewsEvent[]): void {
    if (events.length > 0) {
      this.io?.emit("news:add", events);
    }
  }

  broadcastConflictsUpdate(events: ConflictEvent[]): void {
    this.io?.emit("conflicts:update", events);
  }

  broadcastHotspotsUpdate(hotspots: HotspotRegion[]): void {
    this.io?.emit("conflicts:hotspots", hotspots);
  }

  onConnection(socket: Socket): void {
    if (socket.data.auth) {
      logger.info("Authenticated socket connected", {
        socketId: socket.id,
        userId: socket.data.auth.userId,
      });
    }
    socket.on("aircraft:subscribe", () => {
      socket.join("aircraft");
    });
    socket.on("aircraft:track", (_icao24: string) => {
      // Reserved for targeted tracking.
    });
    socket.on("aircraft:unsubscribe", () => {
      socket.leave("aircraft");
    });
    socket.on("ships:subscribe", () => {
      socket.join("ships");
    });
    socket.on("ships:unsubscribe", () => {
      socket.leave("ships");
    });
    socket.on("news:subscribe", () => {
      socket.join("news");
    });
    socket.on("news:unsubscribe", () => {
      socket.leave("news");
    });
    socket.on("conflicts:subscribe", () => {
      socket.join("conflicts");
    });
    socket.on("conflicts:unsubscribe", () => {
      socket.leave("conflicts");
    });
  }

  private extractBearerToken(authorizationHeader: unknown): string | undefined {
    if (typeof authorizationHeader !== "string" || !authorizationHeader.startsWith("Bearer ")) {
      return undefined;
    }
    return authorizationHeader.slice("Bearer ".length);
  }
}
