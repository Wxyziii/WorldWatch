import axios, { type AxiosInstance } from "axios";
import type { ACLEDOptions, ConflictEvent, NewsCategory } from "../types/news.types";
import { HotspotService } from "./hotspot.service";

interface AcledRow {
  event_id_cnty?: string;
  event_date?: string;
  event_type?: string;
  sub_event_type?: string;
  actor1?: string;
  actor2?: string;
  fatalities?: number | string;
  notes?: string;
  country?: string;
  admin1?: string;
  latitude?: number | string;
  longitude?: number | string;
  source?: string;
}

interface AcledResponse {
  success?: boolean;
  data?: AcledRow[];
}

const ACLED_URL = "https://api.acleddata.com/acled/read";

export class ACLEDService {
  private readonly client: AxiosInstance;
  private readonly hotspotService: HotspotService;
  private eventsCache: ConflictEvent[] = [];
  private cachedAt = 0;

  constructor(hotspotService: HotspotService) {
    this.client = axios.create({
      timeout: 15_000,
    });
    this.hotspotService = hotspotService;
  }

  async fetchConflictEvents(options: ACLEDOptions = {}): Promise<ConflictEvent[]> {
    if (Date.now() - this.cachedAt < 15 * 60_000 && this.eventsCache.length > 0) {
      return this.filterByEventType(this.eventsCache, options.eventTypes ?? []);
    }

    const key = process.env.ACLED_API_KEY;
    const email = process.env.ACLED_EMAIL;
    if (!key || !email) {
      return [];
    }

    const response = await this.client.get<AcledResponse>(ACLED_URL, {
      params: {
        key,
        email,
        limit: Math.min(500, options.limit ?? 200),
      },
    });

    const parsed = this.parseACLEDData(response.data);
    this.eventsCache = parsed;
    this.cachedAt = Date.now();
    return this.filterByEventType(parsed, options.eventTypes ?? []);
  }

  parseACLEDData(data: AcledResponse): ConflictEvent[] {
    const rows = Array.isArray(data.data) ? data.data : [];
    const events: ConflictEvent[] = [];

    for (const row of rows) {
      const latitude = Number(row.latitude);
      const longitude = Number(row.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        continue;
      }
      const fatalities = Math.max(0, Number(row.fatalities ?? 0) || 0);
      const publishedAt = Date.parse(row.event_date ?? "") || Date.now();
      const eventType = String(row.event_type ?? "Conflict").trim();
      const category = this.toCategory(eventType);

      events.push({
        id: row.event_id_cnty ?? `acled-${events.length + 1}-${publishedAt}`,
        type: "conflict",
        category,
        title: `${eventType}${row.sub_event_type ? ` - ${row.sub_event_type}` : ""}`,
        description: row.notes ?? eventType,
        latitude,
        longitude,
        location: row.admin1 ?? row.country ?? "Unknown",
        country: row.country ?? "Unknown",
        source: row.source ?? "ACLED",
        url: "https://acleddata.com/",
        publishedAt,
        sentiment: Math.max(-1, -0.2 - fatalities / 100),
        relevanceScore: Math.min(100, 40 + fatalities * 2),
        tags: [eventType, row.sub_event_type ?? ""].filter(Boolean),
        createdAt: Date.now(),
        eventType,
        actors: [String(row.actor1 ?? "").trim(), String(row.actor2 ?? "").trim()].filter(Boolean),
        fatalities,
        notes: row.notes ?? undefined,
      });
    }

    return events
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, 1000);
  }

  filterByEventType(events: ConflictEvent[], types: string[]): ConflictEvent[] {
    if (types.length === 0) {
      return events;
    }
    const wanted = new Set(types.map((item) => item.toLowerCase()));
    return events.filter((event) => wanted.has(event.eventType.toLowerCase()));
  }

  getHotspots() {
    return this.hotspotService.calculateHotspots(this.eventsCache);
  }

  private toCategory(eventType: string): NewsCategory {
    const lower = eventType.toLowerCase();
    if (lower.includes("battle") || lower.includes("explosion")) return "war";
    if (lower.includes("protest") || lower.includes("riot")) return "humanitarian";
    if (lower.includes("violence") || lower.includes("attack")) return "security";
    return "general";
  }
}
