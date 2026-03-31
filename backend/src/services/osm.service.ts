import axios, { type AxiosInstance } from "axios";
import type { OSMBounds, OSMElement } from "../types/infrastructure.types";

interface OverpassResponse {
  elements?: OSMElement[];
}

export class OSMService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: "https://overpass-api.de/api",
      timeout: 30_000,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
    });
  }

  async fetchByTag(tagExpression: string, bounds: OSMBounds): Promise<OSMElement[]> {
    const [key, value] = tagExpression.split("=");
    if (!key || !value) {
      throw new Error(`Invalid tag expression: ${tagExpression}. Expected key=value.`);
    }

    const query = `
[out:json][timeout:25];
(
  node["${key}"="${value}"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
  way["${key}"="${value}"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
  relation["${key}"="${value}"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
);
out center geom tags;
`;

    const body = new URLSearchParams({ data: query });
    const response = await this.client.post<OverpassResponse>("/interpreter", body.toString());
    return this.parseOSMData(response.data);
  }

  async fetchRailways(bounds: OSMBounds): Promise<OSMElement[]> {
    const query = `
[out:json][timeout:25];
(
  way["railway"~"rail|subway|light_rail|tram|monorail|funicular|narrow_gauge"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
);
out geom tags;
`;

    const body = new URLSearchParams({ data: query });
    const response = await this.client.post<OverpassResponse>("/interpreter", body.toString());
    return this.parseOSMData(response.data);
  }

  async fetchAirports(bounds: OSMBounds): Promise<OSMElement[]> {
    return this.fetchByTag("aeroway=aerodrome", bounds);
  }

  async fetchPowerPlants(bounds: OSMBounds): Promise<OSMElement[]> {
    return this.fetchByTag("power=plant", bounds);
  }

  parseOSMData(data: OverpassResponse): OSMElement[] {
    if (!data || !Array.isArray(data.elements)) {
      return [];
    }

    return data.elements.filter((element) => typeof element.id === "number");
  }
}

