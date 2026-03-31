import axios, { type AxiosInstance } from "axios";
import { createHash } from "node:crypto";
import type { GDELTOptions, NewsCategory, NewsEvent, NewsEventType } from "../types/news.types";

interface GDELTArticle {
  url?: string;
  title?: string;
  seendate?: string;
  socialimage?: string;
  domain?: string;
  sourcecountry?: string;
  language?: string;
  tone?: number;
  themes?: string[];
  locations?: Array<{
    name?: string;
    country?: string;
    lat?: number;
    lon?: number;
    type?: string;
  }>;
}

interface GDELTResponse {
  articles?: GDELTArticle[];
}

const GDELT_URL = "http://api.gdeltproject.org/api/v2/doc/doc";

export class GDELTService {
  private readonly client: AxiosInstance;
  private cached: NewsEvent[] = [];
  private cachedAt = 0;

  constructor() {
    this.client = axios.create({
      timeout: 20_000,
    });
  }

  async fetchEvents(options: GDELTOptions = {}): Promise<NewsEvent[]> {
    if (Date.now() - this.cachedAt < 5 * 60_000 && this.cached.length > 0) {
      return this.cached;
    }

    const query = options.query ?? "conflict OR protest OR crisis";
    const maxRecords = Math.min(250, options.maxRecords ?? 100);
    let response;
    try {
      response = await this.client.get<GDELTResponse>(GDELT_URL, {
        params: {
          query,
          mode: options.mode ?? "artlist",
          format: "json",
          maxrecords: maxRecords,
        },
      });
    } catch (error) {
      const message = this.describeFetchError(error);
      if (this.cached.length > 0) {
        console.warn(`GDELT fetch failed, using cached events: ${message}`);
        return this.cached;
      }
      console.warn(`GDELT fetch failed, returning empty dataset: ${message}`);
      return [];
    }

    const parsed = this.parseGDELTData(response.data);
    this.cached = parsed;
    this.cachedAt = Date.now();
    return parsed;
  }

  parseGDELTData(data: GDELTResponse): NewsEvent[] {
    const articles = Array.isArray(data.articles) ? data.articles : [];
    const events: NewsEvent[] = [];

    for (const article of articles) {
      const location = article.locations?.find(
        (candidate) => Number.isFinite(candidate.lat) && Number.isFinite(candidate.lon),
      );
      if (!location || !article.url || !article.title) {
        continue;
      }

      const sentiment = this.normalizeTone(Number(article.tone ?? 0));
      const category = this.inferCategory(article.title, article.themes ?? []);
      const type = this.inferEventType(category);
      const publishedAt = this.parseSeenDate(article.seendate);

      const event: NewsEvent = {
        id: `gdelt-${this.toStableId(article.url)}`,
        type,
        category,
        title: article.title,
        description: article.title,
        latitude: Number(location.lat),
        longitude: Number(location.lon),
        location: location.name ?? "Unknown",
        country: location.country ?? article.sourcecountry ?? "Unknown",
        source: article.domain ?? "GDELT",
        url: article.url,
        imageUrl: article.socialimage,
        publishedAt,
        sentiment,
        relevanceScore: this.calculateSignificance({ sentiment, themes: article.themes ?? [], title: article.title }),
        tags: article.themes ?? [],
        createdAt: Date.now(),
      };
      events.push(event);
    }

    return events;
  }

  filterByCategory(events: NewsEvent[], categories: NewsCategory[]): NewsEvent[] {
    if (categories.length === 0) {
      return events;
    }
    const wanted = new Set(categories);
    return events.filter((event) => wanted.has(event.category));
  }

  calculateSignificance(event: { sentiment: number; themes: string[]; title: string }): number {
    const themeWeight = Math.min(25, event.themes.length * 3);
    const sentimentWeight = Math.abs(event.sentiment) * 20;
    const urgencyWeight = /(attack|bomb|killed|evacuation|sanction|ceasefire|offensive|emergency)/i.test(event.title)
      ? 20
      : 0;
    return Math.round(Math.min(100, 30 + themeWeight + sentimentWeight + urgencyWeight));
  }

  private parseSeenDate(value?: string): number {
    if (!value) return Date.now();
    const normalized = value.replace(" ", "T");
    const parsed = Date.parse(normalized);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }

  private normalizeTone(tone: number): number {
    if (!Number.isFinite(tone)) return 0;
    return Math.max(-1, Math.min(1, tone / 10));
  }

  private inferCategory(title: string, themes: string[]): NewsCategory {
    const joined = `${title} ${themes.join(" ")}`.toLowerCase();
    if (/(military|war|attack|battle|troops|missile|airstrike)/.test(joined)) return "war";
    if (/(election|government|parliament|minister|president|policy)/.test(joined)) return "politics";
    if (/(protest|riot|demonstration|strike)/.test(joined)) return "humanitarian";
    if (/(economy|market|inflation|trade|sanction)/.test(joined)) return "economy";
    if (/(climate|wildfire|earthquake|flood|hurricane|drought)/.test(joined)) return "environment";
    if (/(security|terror|insurg|militia|ceasefire)/.test(joined)) return "security";
    if (/(diplom|summit|united nations|negotiation)/.test(joined)) return "diplomacy";
    return "general";
  }

  private inferEventType(category: NewsCategory): NewsEventType {
    if (category === "war" || category === "security") return "conflict";
    if (category === "politics" || category === "diplomacy") return "political";
    if (category === "environment") return "disaster";
    if (category === "humanitarian") return "protest";
    return "news";
  }

  private toStableId(value: string): string {
    return createHash("sha1").update(value).digest("hex").slice(0, 24);
  }

  private describeFetchError(error: unknown): string {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const code = error.code;
      const parts = ["GDELT request failed"];
      if (typeof status === "number") {
        parts.push(`status ${status}`);
      }
      if (code) {
        parts.push(`code ${code}`);
      }
      if (error.message) {
        parts.push(error.message);
      }
      return parts.join(" | ");
    }
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
