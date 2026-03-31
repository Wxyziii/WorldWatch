import { Router, type Request, type Response } from "express";
import { InfrastructureService } from "../services/infrastructure.service";
import type { BoundingBox } from "../types/aircraft.types";

function parseBounds(query: Request["query"]): BoundingBox | null {
  const lamin = Number(query.lamin);
  const lomin = Number(query.lomin);
  const lamax = Number(query.lamax);
  const lomax = Number(query.lomax);

  if (![lamin, lomin, lamax, lomax].every((value) => Number.isFinite(value))) {
    return null;
  }

  return { lamin, lomin, lamax, lomax };
}

function parseZoom(query: Request["query"]): number {
  const zoom = Number(query.zoom);
  return Number.isFinite(zoom) ? Math.max(0, zoom) : 0;
}

function parseLimit(query: Request["query"], fallback: number): number {
  const parsed = Number(query.limit);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(1, Math.min(1000, parsed));
}

export function createInfrastructureRouter(infrastructureService: InfrastructureService): Router {
  const router = Router();

  router.get("/api/infrastructure/airports", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const airports = await infrastructureService.getAirports({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 1000),
      });
      response.json({ airports, timestamp: Date.now(), count: airports.length });
    } catch (error) {
      response.status(500).json({
        airports: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query airports",
      });
    }
  });

  router.get("/api/infrastructure/seaports", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const seaports = await infrastructureService.getSeaports({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 700),
      });
      response.json({ seaports, timestamp: Date.now(), count: seaports.length });
    } catch (error) {
      response.status(500).json({
        seaports: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query seaports",
      });
    }
  });

  router.get("/api/infrastructure/power-plants", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const powerPlants = await infrastructureService.getPowerPlants({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 700),
      });
      response.json({ powerPlants, timestamp: Date.now(), count: powerPlants.length });
    } catch (error) {
      response.status(500).json({
        powerPlants: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query power plants",
      });
    }
  });

  router.get("/api/infrastructure/railways", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const railways = await infrastructureService.getRailways({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 500),
      });
      response.json({ railways, timestamp: Date.now(), count: railways.length });
    } catch (error) {
      response.status(500).json({
        railways: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query railways",
      });
    }
  });

  router.get("/api/infrastructure/cables", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const cables = await infrastructureService.getUnderseaCables({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 300),
      });
      response.json({ cables, timestamp: Date.now(), count: cables.length });
    } catch (error) {
      response.status(500).json({
        cables: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query undersea cables",
      });
    }
  });

  router.get("/api/infrastructure/data-centers", async (request: Request, response: Response) => {
    try {
      const bounds = parseBounds(request.query);
      if (!bounds) {
        response.status(400).json({ error: "Invalid bounds query. Expected lamin,lomin,lamax,lomax" });
        return;
      }
      const dataCenters = await infrastructureService.getDataCenters({
        bounds,
        zoom: parseZoom(request.query),
        limit: parseLimit(request.query, 600),
      });
      response.json({ dataCenters, timestamp: Date.now(), count: dataCenters.length });
    } catch (error) {
      response.status(500).json({
        dataCenters: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to query data centers",
      });
    }
  });

  router.get("/api/infrastructure/search", async (request: Request, response: Response) => {
    try {
      const q = typeof request.query.q === "string" ? request.query.q : "";
      if (!q.trim()) {
        response.json({ results: [], timestamp: Date.now(), count: 0 });
        return;
      }
      const results = await infrastructureService.searchInfrastructure(q, parseLimit(request.query, 20));
      response.json({ results, timestamp: Date.now(), count: results.length });
    } catch (error) {
      response.status(500).json({
        results: [],
        timestamp: Date.now(),
        count: 0,
        error: error instanceof Error ? error.message : "Failed to search infrastructure",
      });
    }
  });

  return router;
}

