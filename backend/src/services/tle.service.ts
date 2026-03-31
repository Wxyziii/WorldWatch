import axios, { type AxiosInstance } from "axios";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { TLEFetchResult, TLEItem } from "../types/satellite.types";

const CELESTRAK_BASE_URL = "https://celestrak.org/NORAD/elements/gp.php";
const CACHE_DIR = path.resolve(process.cwd(), "cache", "tle");
const CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export const SATELLITE_GROUPS = [
  "stations",
  "visual",
  "gps-ops",
  "glo-ops",
  "galileo",
  "weather",
  "science",
  "starlink",
] as const;

type SatelliteGroup = (typeof SATELLITE_GROUPS)[number];

export class TLEService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: CELESTRAK_BASE_URL,
      timeout: 20_000,
    });
    if (!existsSync(CACHE_DIR)) {
      mkdirSync(CACHE_DIR, { recursive: true });
    }
  }

  async fetchTLEData(group: SatelliteGroup): Promise<TLEFetchResult> {
    const cached = this.loadTLECache(group);
    if (cached && Date.now() - cached.fetchedAt < CACHE_MAX_AGE_MS) {
      return cached;
    }

    try {
      const response = await this.client.get<string>("", {
        params: {
          GROUP: group,
          FORMAT: "tle",
        },
        responseType: "text",
      });

      const items = this.parseTLE(response.data);
      const result: TLEFetchResult = {
        group,
        fetchedAt: Date.now(),
        items: group === "starlink" ? this.sampleStarlink(items) : items,
      };
      this.saveTLECache(group, result);
      return result;
    } catch (error) {
      if (cached) {
        console.warn(`Using cached TLE for ${group} after fetch failure.`);
        return cached;
      }
      throw error;
    }
  }

  async updateAllCategories(groups: readonly SatelliteGroup[] = SATELLITE_GROUPS): Promise<TLEFetchResult[]> {
    const results = await Promise.all(groups.map((group) => this.fetchTLEData(group)));
    return results;
  }

  parseTLE(tleText: string): TLEItem[] {
    const lines = tleText
      .split(/\r?\n/)
      .map((line) => line.trimEnd())
      .filter((line) => line.length > 0);

    const items: TLEItem[] = [];
    for (let i = 0; i < lines.length - 2; i += 3) {
      const name = lines[i].trim();
      const line1 = lines[i + 1];
      const line2 = lines[i + 2];
      if (!line1?.startsWith("1 ") || !line2?.startsWith("2 ")) {
        continue;
      }
      const id = line1.slice(2, 7).trim();
      if (!id) {
        continue;
      }
      items.push({
        id,
        name: name || `NORAD ${id}`,
        line1,
        line2,
      });
    }
    return items;
  }

  saveTLECache(group: string, data: TLEFetchResult): void {
    const cachePath = this.cachePath(group);
    writeFileSync(cachePath, JSON.stringify(data), "utf8");
  }

  loadTLECache(group: string): TLEFetchResult | null {
    const cachePath = this.cachePath(group);
    if (!existsSync(cachePath)) {
      return null;
    }
    const parsed = JSON.parse(readFileSync(cachePath, "utf8")) as TLEFetchResult;
    if (!Array.isArray(parsed.items)) {
      return null;
    }
    return parsed;
  }

  private cachePath(group: string): string {
    return path.resolve(CACHE_DIR, `${group}.json`);
  }

  private sampleStarlink(items: TLEItem[]): TLEItem[] {
    const STARLINK_LIMIT = 100;
    if (items.length <= STARLINK_LIMIT) {
      return items;
    }
    const step = Math.max(1, Math.floor(items.length / STARLINK_LIMIT));
    const sampled: TLEItem[] = [];
    for (let i = 0; i < items.length && sampled.length < STARLINK_LIMIT; i += step) {
      sampled.push(items[i]);
    }
    return sampled;
  }
}
