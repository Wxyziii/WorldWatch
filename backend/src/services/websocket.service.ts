import { Server as HttpServer } from "node:http";
import { Server, Socket } from "socket.io";
import type { Aircraft } from "../types/aircraft.types.js";

export class WebSocketService {
  private io: Server | null = null;

  init(httpServer: HttpServer, corsOrigin: string): void {
    this.io = new Server(httpServer, {
      cors: {
        origin: corsOrigin,
        methods: ["GET", "POST"],
      },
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

  onConnection(socket: Socket): void {
    socket.on("aircraft:subscribe", () => {
      socket.join("aircraft");
    });
    socket.on("aircraft:track", (_icao24: string) => {
      // Reserved for targeted tracking.
    });
  }
}
