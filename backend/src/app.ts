import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config/config";
import { OpenSkyService } from "./services/opensky.service";
import { AircraftService } from "./services/aircraft.service";
import { createAircraftRouter } from "./controllers/aircraft.controller";
import { AISService } from "./services/ais.service";
import { ShipService } from "./services/ship.service";
import { PortService } from "./services/port.service";
import { createShipRouter } from "./controllers/ship.controller";
import { GeocodingService } from "./services/geocoding.service";
import { GDELTService } from "./services/gdelt.service";
import { NewsService } from "./services/news.service";
import { ClusteringService } from "./services/clustering.service";
import { HotspotService } from "./services/hotspot.service";
import { ACLEDService } from "./services/acled.service";
import { NewsEventService } from "./services/newsEvent.service";
import { createNewsRouter } from "./controllers/news.controller";
import { EarthquakeService } from "./services/earthquake.service";
import { WildfireService } from "./services/wildfire.service";
import { StormService } from "./services/storm.service";
import { WeatherService } from "./services/weather.service";
import { NaturalEventService } from "./services/naturalEvent.service";
import { createNaturalEventsRouter } from "./controllers/naturalEvents.controller";
import { SatelliteService } from "./services/satellite.service";
import { createSatelliteRouter } from "./controllers/satellite.controller";
import { InfrastructureService } from "./services/infrastructure.service";
import { createInfrastructureRouter } from "./controllers/infrastructure.controller";
import { AuthService } from "./services/auth.service";
import { createAuthRouter } from "./controllers/auth.controller";
import { loggerMiddleware } from "./middleware/logger.middleware";
import { errorMiddleware } from "./middleware/error.middleware";
import { apiRateLimit } from "./middleware/rateLimit.middleware";

const openSkyService = new OpenSkyService();
export const aircraftService = new AircraftService(openSkyService);
export const shipService = new ShipService();
export const portService = new PortService();
export const aisService = new AISService();
export const satelliteService = new SatelliteService();
export const infrastructureService = new InfrastructureService();
export const authService = new AuthService();

// News & conflict services (Phase 6B)
const geocodingService = new GeocodingService();
const gdeltService = new GDELTService();
const clusteringService = new ClusteringService();
const hotspotService = new HotspotService();
const acledService = new ACLEDService(hotspotService);
const newsService = new NewsService(geocodingService, gdeltService);
export const newsEventService = new NewsEventService(newsService, acledService, clusteringService);

// Natural Events services (Phase 5)
const earthquakeService = new EarthquakeService();
const wildfireService = new WildfireService();
const stormService = new StormService();
const weatherService = new WeatherService();
export const naturalEventService = new NaturalEventService(
  earthquakeService,
  wildfireService,
  stormService,
  weatherService
);

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || config.corsOrigins.includes("*") || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
      exposedHeaders: ["X-Request-ID", "X-RateLimit-Limit", "X-RateLimit-Remaining", "Retry-After"],
    }),
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(loggerMiddleware);
  app.use(apiRateLimit);
  app.use(createAuthRouter(authService));
  app.use(createAircraftRouter(aircraftService));
  app.use(createShipRouter(shipService, portService));
  app.use(createSatelliteRouter(satelliteService));
  app.use(createNewsRouter(newsEventService));
  app.use(createNaturalEventsRouter(naturalEventService, weatherService));
  app.use(createInfrastructureRouter(infrastructureService));
  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
    });
  });
  app.use(errorMiddleware);
  return app;
}
