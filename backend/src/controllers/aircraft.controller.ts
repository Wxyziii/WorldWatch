import { Router } from "express";
import type { Request, Response } from "express";
import { AircraftService } from "../services/aircraft.service.js";
import type { BoundingBox } from "../types/aircraft.types.js";

export function createAircraftRouter(aircraftService: AircraftService): Router {
  const router = Router();

  router.get("/api/aircraft", (_request: Request, response: Response) => {
    const aircraft = aircraftService.getAllAircraft();
    response.json({
      aircraft,
      timestamp: Date.now(),
      count: aircraft.length,
    });
  });

  router.get("/api/aircraft/:icao24", (request: Request, response: Response) => {
    const aircraft = aircraftService.getAircraft(request.params.icao24);
    if (!aircraft) {
      response.status(404).json({ error: "Aircraft not found" });
      return;
    }
    response.json(aircraft);
  });

  router.get("/api/aircraft/bounds", (request: Request, response: Response) => {
    const { lamin, lomin, lamax, lomax } = request.query;
    const parsed: BoundingBox = {
      lamin: Number(lamin),
      lomin: Number(lomin),
      lamax: Number(lamax),
      lomax: Number(lomax),
    };
    const aircraft = aircraftService.getAircraftInBounds(parsed);
    response.json({
      aircraft,
      timestamp: Date.now(),
      count: aircraft.length,
    });
  });

  router.post("/api/aircraft/filter", (request: Request, response: Response) => {
    const aircraft = aircraftService.filterAircraft(request.body ?? {});
    response.json({
      aircraft,
      timestamp: Date.now(),
      count: aircraft.length,
    });
  });

  return router;
}
