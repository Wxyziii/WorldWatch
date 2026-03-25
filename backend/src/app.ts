import express from "express";
import cors from "cors";
import { config } from "./config/config.js";
import { OpenSkyService } from "./services/opensky.service.js";
import { AircraftService } from "./services/aircraft.service.js";
import { createAircraftRouter } from "./controllers/aircraft.controller.js";

const openSkyService = new OpenSkyService();
export const aircraftService = new AircraftService(openSkyService);

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());
  app.use(createAircraftRouter(aircraftService));
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}
