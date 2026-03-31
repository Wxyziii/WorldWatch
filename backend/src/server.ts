import { createServer } from "node:http";
import {
  aisService,
  createApp,
  aircraftService,
  shipService,
  naturalEventService,
  satelliteService,
  newsEventService,
} from "./app";
import { config } from "./config/config";
import { OpenSkyRateLimitError } from "./services/opensky.service";
import { WebSocketService } from "./services/websocket.service";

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
    if (error instanceof OpenSkyRateLimitError) {
      console.warn(`Aircraft update paused due to OpenSky rate limit (${Math.ceil(error.retryAfterMs / 1000)}s).`);
      return;
    }
    console.warn(
      "Aircraft update skipped, continuing with last snapshot:",
      error instanceof Error ? error.message : error,
    );
  }
}

void tickUpdate();
setInterval(() => {
  void tickUpdate();
}, config.updateIntervalMs);

void satelliteService.ensureLoaded().then(() => {
  satelliteService.startTLEUpdateJob();
});

setInterval(() => {
  satelliteService.updatePositions(new Date());
}, 5_000);

setInterval(() => {
  const snapshot = aircraftService.getAllAircraft();
  websocketService.broadcastAircraftUpdate(snapshot);
}, config.broadcastIntervalMs);

aisService.onMessage((shipUpdate) => {
  const result = shipService.addOrUpdateShip(shipUpdate);
  if (!result) {
    return;
  }
  if (result.isNew) {
    websocketService.broadcastShipsAdd([result.ship]);
    return;
  }
  websocketService.broadcastShipsUpdate([result.ship]);
});

aisService.connect();

setInterval(() => {
  const removed = shipService.cleanupStaleShips();
  if (removed.length > 0) {
    websocketService.broadcastShipsRemove(removed);
  }
}, config.aisstream.cleanupIntervalMs);

setInterval(() => {
  const ships = shipService.getAllShips();
  websocketService.broadcastShipsUpdate(ships);
}, config.aisstream.broadcastIntervalMs);

// ============================================================================
// News & Conflicts Update Jobs (Phase 6B)
// ============================================================================

setInterval(async () => {
  try {
    const events = await newsEventService.updateNews();
    websocketService.broadcastNewsUpdate(events);
  } catch (error) {
    console.error("Failed to update news:", error instanceof Error ? error.message : error);
  }
}, 30 * 60_000);

setInterval(async () => {
  try {
    const conflicts = await newsEventService.updateConflicts();
    websocketService.broadcastConflictsUpdate(conflicts);
    websocketService.broadcastHotspotsUpdate(newsEventService.getHotspots());
  } catch (error) {
    console.error("Failed to update conflicts:", error instanceof Error ? error.message : error);
  }
}, 60 * 60_000);

void (async () => {
  try {
    const news = await newsEventService.updateNews();
    const conflicts = await newsEventService.updateConflicts();
    websocketService.broadcastNewsUpdate(news);
    websocketService.broadcastConflictsUpdate(conflicts);
    websocketService.broadcastHotspotsUpdate(newsEventService.getHotspots());
  } catch (error) {
    console.error("Initial news/conflicts load failed:", error instanceof Error ? error.message : error);
  }
})();

// ============================================================================
// Natural Events Update Jobs (Phase 5)
// ============================================================================

// Update earthquakes every 5 minutes
setInterval(async () => {
  try {
    console.log('Updating earthquakes...');
    await naturalEventService.getEarthquakes();
    console.log('Earthquakes updated');
  } catch (error) {
    console.error('Failed to update earthquakes:', error);
  }
}, 5 * 60_000);

// Update wildfires every 30 minutes
setInterval(async () => {
  try {
    console.log('Updating wildfires...');
    await naturalEventService.getWildfires();
    console.log('Wildfires updated');
  } catch (error) {
    console.error('Failed to update wildfires:', error);
  }
}, 30 * 60_000);

// Update storms every 15 minutes
setInterval(async () => {
  try {
    console.log('Updating storms...');
    await naturalEventService.getStorms();
    console.log('Storms updated');
  } catch (error) {
    console.error('Failed to update storms:', error);
  }
}, 15 * 60_000);

// Initial fetch of natural events
(async () => {
  try {
    console.log('Fetching initial natural event data...');
    await Promise.allSettled([
      naturalEventService.getEarthquakes(),
      naturalEventService.getWildfires(),
      naturalEventService.getStorms()
    ]);
    console.log('Initial natural event data loaded');
  } catch (error) {
    console.error('Failed to fetch initial natural event data:', error);
  }
})();

httpServer.listen(config.port, () => {
  console.log(`WorldWatch backend listening on ${config.port}`);
});
