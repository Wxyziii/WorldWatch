import { Router } from "express";
import type { Request, Response } from "express";
import type {
  ClusterSnapshot,
  ConflictSnapshot,
  HotspotSnapshot,
  NewsEventFilters,
  NewsSnapshot,
} from "../types/news.types";
import { NewsEventService } from "../services/newsEvent.service";

function parseDays(value: string | undefined): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 7;
  return Math.min(365, Math.floor(parsed));
}

function parseZoom(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 4;
  return Math.max(0, Math.min(16, parsed));
}

export function createNewsRouter(newsEventService: NewsEventService): Router {
  const router = Router();

  router.get("/api/news", (_request: Request, response: Response) => {
    const events = newsEventService.getNews();
    const payload: NewsSnapshot = {
      events,
      timestamp: Date.now(),
      count: events.length,
    };
    response.json(payload);
  });

  router.get("/api/news/:id", (request: Request, response: Response) => {
    const event = newsEventService.getNewsById(request.params.id);
    if (!event) {
      response.status(404).json({ error: "News event not found" });
      return;
    }
    response.json(event);
  });

  router.get("/api/news/bounds", (request: Request, response: Response) => {
    const lamin = Number(request.query.lamin);
    const lomin = Number(request.query.lomin);
    const lamax = Number(request.query.lamax);
    const lomax = Number(request.query.lomax);
    if (![lamin, lomin, lamax, lomax].every((value) => Number.isFinite(value))) {
      response.status(400).json({ error: "Invalid bounds query" });
      return;
    }
    const events = newsEventService.filterNews({
      bounds: { lamin, lomin, lamax, lomax },
    });
    const payload: NewsSnapshot = {
      events,
      timestamp: Date.now(),
      count: events.length,
    };
    response.json(payload);
  });

  router.post("/api/news/filter", (request: Request, response: Response) => {
    const filters = (request.body ?? {}) as NewsEventFilters;
    const events = newsEventService.filterNews(filters);
    const payload: NewsSnapshot = {
      events,
      timestamp: Date.now(),
      count: events.length,
    };
    response.json(payload);
  });

  router.post("/api/news/search", (request: Request, response: Response) => {
    const query = String(request.body?.query ?? "").trim();
    const events = query ? newsEventService.searchNews(query) : newsEventService.getNews();
    const payload: NewsSnapshot & { query: string } = {
      events,
      timestamp: Date.now(),
      count: events.length,
      query,
    };
    response.json(payload);
  });

  router.get("/api/news/timeline/:days", (request: Request, response: Response) => {
    const days = parseDays(request.params.days);
    const events = newsEventService.getNewsTimeline(days);
    const payload: NewsSnapshot & { days: number } = {
      events,
      timestamp: Date.now(),
      count: events.length,
      days,
    };
    response.json(payload);
  });

  router.get("/api/news/clusters", (request: Request, response: Response) => {
    const zoomLevel = parseZoom(request.query.zoom);
    const clusters = newsEventService.getClusters(zoomLevel);
    const payload: ClusterSnapshot = {
      clusters,
      timestamp: Date.now(),
      count: clusters.length,
      zoomLevel,
    };
    response.json(payload);
  });

  router.get("/api/conflicts", (_request: Request, response: Response) => {
    const events = newsEventService.getConflicts();
    const payload: ConflictSnapshot = {
      events,
      timestamp: Date.now(),
      count: events.length,
    };
    response.json(payload);
  });

  router.get("/api/conflicts/hotspots", (_request: Request, response: Response) => {
    const hotspots = newsEventService.getHotspots();
    const payload: HotspotSnapshot = {
      hotspots,
      timestamp: Date.now(),
      count: hotspots.length,
    };
    response.json(payload);
  });

  return router;
}
