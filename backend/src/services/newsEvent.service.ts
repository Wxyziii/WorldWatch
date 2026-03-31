import type {
  ConflictEvent,
  EventCluster,
  HotspotRegion,
  NewsEvent,
  NewsEventFilters,
} from "../types/news.types";
import { ACLEDService } from "./acled.service";
import { ClusteringService } from "./clustering.service";
import { NewsService } from "./news.service";

export class NewsEventService {
  private newsEvents = new Map<string, NewsEvent>();
  private conflictEvents = new Map<string, ConflictEvent>();

  constructor(
    private readonly newsService: NewsService,
    private readonly acledService: ACLEDService,
    private readonly clusteringService: ClusteringService,
  ) {}

  async updateNews(): Promise<NewsEvent[]> {
    const fetched = await this.newsService.fetchNews();
    this.newsEvents.clear();
    for (const event of fetched) {
      this.newsEvents.set(event.id, event);
      await this.newsService.saveNews(event);
    }
    return this.getNews();
  }

  async updateConflicts(): Promise<ConflictEvent[]> {
    const fetched = await this.acledService.fetchConflictEvents();
    this.conflictEvents.clear();
    for (const event of fetched) {
      this.conflictEvents.set(event.id, event);
    }
    return this.getConflicts();
  }

  getNews(): NewsEvent[] {
    return Array.from(this.newsEvents.values()).sort((a, b) => b.publishedAt - a.publishedAt);
  }

  getConflicts(): ConflictEvent[] {
    return Array.from(this.conflictEvents.values()).sort((a, b) => b.publishedAt - a.publishedAt);
  }

  getNewsById(id: string): NewsEvent | null {
    return this.newsEvents.get(id) ?? null;
  }

  filterNews(filters: NewsEventFilters): NewsEvent[] {
    const all = this.getNews();
    return all.filter((event) => {
      if (filters.eventTypes?.length && !filters.eventTypes.includes(event.type)) return false;
      if (filters.categories?.length && !filters.categories.includes(event.category)) return false;
      if (filters.countries?.length && !filters.countries.includes(event.country)) return false;
      if (filters.sources?.length && !filters.sources.includes(event.source)) return false;
      if (filters.sentimentRange) {
        const [min, max] = filters.sentimentRange;
        if (event.sentiment < min || event.sentiment > max) return false;
      }
      if (typeof filters.relevanceMin === "number" && event.relevanceScore < filters.relevanceMin) return false;
      if (filters.timeRange) {
        const [start, end] = filters.timeRange;
        if (event.publishedAt < start || event.publishedAt > end) return false;
      }
      if (filters.bounds) {
        const { lamin, lomin, lamax, lomax } = filters.bounds;
        if (
          event.latitude < lamin ||
          event.latitude > lamax ||
          event.longitude < lomin ||
          event.longitude > lomax
        ) {
          return false;
        }
      }
      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        const haystack = `${event.title} ${event.description} ${event.location} ${event.source}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  searchNews(query: string): NewsEvent[] {
    return this.filterNews({ searchQuery: query });
  }

  getNewsTimeline(days: number): NewsEvent[] {
    const start = Date.now() - Math.max(1, days) * 24 * 60 * 60_000;
    return this.filterNews({ timeRange: [start, Date.now()] });
  }

  getClusters(zoomLevel: number): EventCluster[] {
    return this.clusteringService.cluster(this.getNews(), zoomLevel);
  }

  getHotspots(): HotspotRegion[] {
    return this.acledService.getHotspots();
  }
}
