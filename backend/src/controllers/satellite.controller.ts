import { Router } from "express";
import type { Request, Response } from "express";
import type { SatelliteCategory, SatelliteFilter, VisibilityRequest } from "../types/satellite.types";
import { SatelliteService } from "../services/satellite.service";

function parseNumber(value: unknown): number | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function createSatelliteRouter(satelliteService: SatelliteService): Router {
  const router = Router();

  router.get("/api/satellites", async (request: Request, response: Response) => {
    await satelliteService.ensureLoaded();
    satelliteService.updatePositions(new Date());

    const filter: SatelliteFilter = {
      nameSearch: typeof request.query.q === "string" ? request.query.q : undefined,
      altitudeMin: parseNumber(request.query.altitudeMin),
      altitudeMax: parseNumber(request.query.altitudeMax),
    };
    const categoryQuery = request.query.category;
    if (typeof categoryQuery === "string") {
      filter.categories = [categoryQuery as SatelliteCategory];
    }

    const satellites = satelliteService.getAllSatellites(filter);
    response.json({
      satellites,
      timestamp: Date.now(),
      count: satellites.length,
    });
  });

  router.get("/api/satellites/category/:category", async (request: Request, response: Response) => {
    await satelliteService.ensureLoaded();
    satelliteService.updatePositions(new Date());
    const satellites = satelliteService.filterByCategory(request.params.category as SatelliteCategory);
    response.json({
      satellites,
      timestamp: Date.now(),
      count: satellites.length,
    });
  });

  router.get("/api/satellites/orbit/:id", async (request: Request, response: Response) => {
    await satelliteService.ensureLoaded();
    const orbit = satelliteService.getOrbitPath(request.params.id);
    if (orbit.length === 0) {
      response.status(404).json({ error: "Satellite orbit not found" });
      return;
    }
    const coverage = satelliteService.getCoverageArea(request.params.id);
    response.json({
      id: request.params.id,
      orbit,
      coverage,
      timestamp: Date.now(),
    });
  });

  router.get("/api/satellites/:id", async (request: Request, response: Response) => {
    await satelliteService.ensureLoaded();
    satelliteService.updatePositions(new Date());
    const satellite = satelliteService.getSatellite(request.params.id);
    if (!satellite) {
      response.status(404).json({ error: "Satellite not found" });
      return;
    }
    response.json(satellite);
  });

  router.post("/api/satellites/visible", async (request: Request, response: Response) => {
    await satelliteService.ensureLoaded();
    satelliteService.updatePositions(new Date());
    const body = request.body as Partial<VisibilityRequest>;
    if (!Number.isFinite(body.latitude) || !Number.isFinite(body.longitude)) {
      response.status(400).json({ error: "latitude and longitude are required" });
      return;
    }

    const satellites = satelliteService.getVisibleFromLocation({
      latitude: body.latitude as number,
      longitude: body.longitude as number,
      minElevationDeg: Number.isFinite(body.minElevationDeg) ? body.minElevationDeg : 0,
    });

    response.json({
      satellites,
      timestamp: Date.now(),
      count: satellites.length,
    });
  });

  router.get("/api/tle/update", async (_request: Request, response: Response) => {
    await satelliteService.refreshTLEData();
    response.json({
      success: true,
      timestamp: Date.now(),
      count: satelliteService.getAllSatellites().length,
    });
  });

  return router;
}
