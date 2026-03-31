import ports from "../data/ports.json";
import type { BoundingBox } from "../types/aircraft.types";
import type { Port } from "../types/ship.types";

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class PortService {
  private readonly ports: Port[] = ports as Port[];

  loadPorts(): Port[] {
    return this.ports;
  }

  getPortsInBounds(bounds: BoundingBox): Port[] {
    return this.ports.filter(
      (port) =>
        port.latitude >= bounds.lamin &&
        port.latitude <= bounds.lamax &&
        port.longitude >= bounds.lomin &&
        port.longitude <= bounds.lomax,
    );
  }

  findNearestPort(latitude: number, longitude: number): Port | null {
    let nearest: Port | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const port of this.ports) {
      const distance = distanceMeters(latitude, longitude, port.latitude, port.longitude);
      if (distance < nearestDistance) {
        nearest = port;
        nearestDistance = distance;
      }
    }

    return nearest;
  }
}
