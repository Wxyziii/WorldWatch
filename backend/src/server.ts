import { createServer } from "node:http";
import { createApp, aircraftService } from "./app.js";
import { config } from "./config/config.js";
import { WebSocketService } from "./services/websocket.service.js";

const app = createApp();
const httpServer = createServer(app);
const websocketService = new WebSocketService();
websocketService.init(httpServer, config.corsOrigin);

async function tickUpdate(): Promise<void> {
  try {
    const { all, added, removed } = await aircraftService.updateAircraftData();
    websocketService.broadcastAircraftAdd(added);
    websocketService.broadcastAircraftRemove(removed);
    websocketService.broadcastAircraftUpdate(all);
  } catch (error) {
    console.error("Aircraft update error:", error);
  }
}

void tickUpdate();
setInterval(() => {
  void tickUpdate();
}, config.updateIntervalMs);

setInterval(() => {
  const snapshot = aircraftService.getAllAircraft();
  websocketService.broadcastAircraftUpdate(snapshot);
}, config.broadcastIntervalMs);

httpServer.listen(config.port, () => {
  console.log(`WorldWatch backend listening on ${config.port}`);
});
