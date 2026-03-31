import axios, { type AxiosInstance } from "axios";
import { createHash } from "node:crypto";
import type { Coordinates, NewsEvent, NewsOptions } from "../types/news.types";
import { GeocodingService } from "./geocoding.service";
import { GDELTService } from "./gdelt.service";

interface NewsApiArticle {
  source?: { id?: string | null; name?: string };
  author?: string | null;
  title?: string;
  description?: string | null;
  content?: string | null;
  url?: string;
  urlToImage?: string | null;
  publishedAt?: string;
}

interface NewsApiResponse {
  status: string;
  totalResults: number;
  articles: NewsApiArticle[];
}

const NEWS_API_BASE_URL = "https://newsapi.org/v2";

export class NewsService {
  private readonly client: AxiosInstance;
  private readonly geocodingService: GeocodingService;
  private readonly gdeltService: GDELTService;
  private readonly cache = new Map<string, { events: NewsEvent[]; timestamp: number }>();

  constructor(geocodingService: GeocodingService, gdeltService: GDELTService) {
    this.geocodingService = geocodingService;
    this.gdeltService = gdeltService;
    this.client = axios.create({
      baseURL: NEWS_API_BASE_URL,
      timeout: 15_000,
    });
  }

  async fetchNews(options: NewsOptions = {}): Promise<NewsEvent[]> {
    const cacheKey = JSON.stringify(options);
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 5 * 60_000) {
      return cached.events;
    }

    const apiKey = process.env.NEWS_API_KEY;
    let events: NewsEvent[] = [];

    if (apiKey) {
      const query = options.query ?? "conflict OR geopolitics OR protest";
      const response = await this.client.get<NewsApiResponse>("/everything", {
        params: {
          q: query,
          sortBy: "publishedAt",
          language: options.language ?? "en",
          pageSize: Math.min(100, options.pageSize ?? 50),
          apiKey,
        },
      });

      events = await this.transformNewsApiArticles(response.data.articles);
    }

    const gdeltEvents = await this.gdeltService.fetchEvents({
      query: options.query,
      maxRecords: options.pageSize ?? 100,
    });

    const merged = this.mergeAndDedupe([...events, ...gdeltEvents]);
    this.cache.set(cacheKey, { events: merged, timestamp: Date.now() });
    return merged;
  }

  async geocodeLocation(location: string): Promise<Coordinates | null> {
    return this.geocodingService.geocode(location);
  }

  extractLocation(article: NewsApiArticle): string | null {
    const source = `${article.title ?? ""} ${article.description ?? ""}`;
    const match = source.match(
      /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})(?:,\s([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2}))?\b/,
    );
    if (!match) return null;
    const candidate = [match[1], match[2]].filter(Boolean).join(", ");
    return candidate.trim() || null;
  }

  async saveNews(_event: NewsEvent): Promise<void> {
    // Placeholder for DB persistence in later backend phase.
  }

  async getNewsByTimeRange(start: number, end: number): Promise<NewsEvent[]> {
    const events = await this.fetchNews({ pageSize: 100 });
    return events.filter((event) => event.publishedAt >= start && event.publishedAt <= end);
  }

  private async transformNewsApiArticles(articles: NewsApiArticle[]): Promise<NewsEvent[]> {
    const events: NewsEvent[] = [];

    for (const article of articles) {
      if (!article.url || !article.title) continue;
      const locationLabel = this.extractLocation(article);
      const coordinates = locationLabel ? await this.geocodeLocation(locationLabel) : null;
      if (!coordinates) continue;

      const sentiment = this.estimateSentiment(`${article.title} ${article.description ?? ""}`);
      const event: NewsEvent = {
        id: `news-${createHash("sha1").update(article.url).digest("hex").slice(0, 24)}`,
        type: "news",
        category: "general",
        title: article.title,
        description: article.description ?? article.title,
        content: article.content ?? undefined,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        location: locationLabel ?? "Unknown",
        country: "Unknown",
        source: article.source?.name ?? "NewsAPI",
        author: article.author ?? undefined,
        url: article.url,
        imageUrl: article.urlToImage ?? undefined,
        publishedAt: Date.parse(article.publishedAt ?? "") || Date.now(),
        sentiment,
        relevanceScore: Math.round(40 + Math.abs(sentiment) * 30),
        tags: [],
        createdAt: Date.now(),
      };
      events.push(event);
    }

    return events;
  }

  private mergeAndDedupe(events: NewsEvent[]): NewsEvent[] {
    const byUrl = new Map<string, NewsEvent>();
    for (const event of events) {
      const existing = byUrl.get(event.url);
      if (!existing) {
        byUrl.set(event.url, event);
        continue;
      }
      if (event.relevanceScore > existing.relevanceScore) {
        byUrl.set(event.url, event);
      }
    }
    return Array.from(byUrl.values())
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, 1000);
  }

  private estimateSentiment(input: string): number {
    const text = input.toLowerCase();
    const negative = /(attack|killed|death|strike|war|conflict|crisis|terror|collapse)/g;
    const positive = /(peace|deal|ceasefire|aid|rescue|growth|recovery|agreement)/g;
    const negativeCount = (text.match(negative) ?? []).length;
    const positiveCount = (text.match(positive) ?? []).length;
    const score = (positiveCount - negativeCount) / 6;
    return Math.max(-1, Math.min(1, score));
  }
}
