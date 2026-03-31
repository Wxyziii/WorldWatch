import { Router } from "express";
import type { Request, Response } from "express";
import { PortService } from "../services/port.service";
import { ShipService } from "../services/ship.service";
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

export function createShipRouter(shipService: ShipService, portService: PortService): Router {
  const router = Router();

  router.get("/api/ships", (_request: Request, response: Response) => {
    const ships = shipService.getAllShips();
    response.json({
      ships,
      timestamp: Date.now(),
      count: ships.length,
    });
  });

  router.get("/api/ships/:mmsi", (request: Request, response: Response) => {
    const ship = shipService.getShip(request.params.mmsi);
    if (!ship) {
      response.status(404).json({ error: "Ship not found" });
      return;
    }
    response.json(ship);
  });

  router.post("/api/ships/filter", (request: Request, response: Response) => {
    const ships = shipService.filterShips(request.body ?? {});
    response.json({
      ships,
      timestamp: Date.now(),
      count: ships.length,
    });
  });

  router.get("/api/ports", (_request: Request, response: Response) => {
    const ports = portService.loadPorts();
    response.json({
      ports,
      timestamp: Date.now(),
      count: ports.length,
    });
  });

  router.get("/api/ports/bounds", (request: Request, response: Response) => {
    const bounds = parseBounds(request.query);
    if (!bounds) {
      response.status(400).json({ error: "Invalid bounds query" });
      return;
    }
    const ports = portService.getPortsInBounds(bounds);
    response.json({
      ports,
      timestamp: Date.now(),
      count: ports.length,
    });
  });

  return router;
}
