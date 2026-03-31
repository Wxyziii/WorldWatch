import type { BoundingBox } from "./aircraft.types";

export type NewsEventType = "news" | "conflict" | "protest" | "political" | "disaster" | "terrorism";

export type NewsCategory =
  | "general"
  | "war"
  | "politics"
  | "security"
  | "diplomacy"
  | "humanitarian"
  | "economy"
  | "environment";

export interface NewsEvent {
  id: string;
  type: NewsEventType;
  category: NewsCategory;
  title: string;
  description: string;
  content?: string;
  latitude: number;
  longitude: number;
  location: string;
  country: string;
  source: string;
  author?: string;
  url: string;
  imageUrl?: string;
  publishedAt: number;
  sentiment: number;
  relevanceScore: number;
  tags: string[];
  createdAt: number;
}

export interface ConflictEvent extends NewsEvent {
  eventType: string;
  actors: string[];
  fatalities: number;
  notes?: string;
}

export interface EventCluster {
  id: string;
  center: [number, number];
  events: NewsEvent[];
  count: number;
}

export type HotspotSeverity = "low" | "medium" | "high" | "critical";
export type HotspotTrend = "increasing" | "stable" | "decreasing";

export interface HotspotRegion {
  name: string;
  center: [number, number];
  bounds: BoundingBox;
  eventCount: number;
  severity: HotspotSeverity;
  severityScore: number;
  trend: HotspotTrend;
  radiusKm: number;
  topCategories: string[];
}

export interface NewsEventFilters {
  eventTypes: NewsEventType[];
  categories: NewsCategory[];
  countries: string[];
  sources: string[];
  sentimentRange: [number, number];
  relevanceMin: number;
  timeRange: [number, number];
  searchQuery: string;
}

export interface NewsApiResponse {
  events: NewsEvent[];
  timestamp: number;
  count: number;
  error?: string;
}

export interface ConflictApiResponse {
  events: ConflictEvent[];
  timestamp: number;
  count: number;
  error?: string;
}

export interface HotspotApiResponse {
  hotspots: HotspotRegion[];
  timestamp: number;
  count: number;
  error?: string;
}

export interface ClusterApiResponse {
  clusters: EventCluster[];
  timestamp: number;
  count: number;
  zoomLevel: number;
  error?: string;
}

export const DEFAULT_NEWS_FILTERS: NewsEventFilters = {
  eventTypes: [],
  categories: [],
  countries: [],
  sources: [],
  sentimentRange: [-1, 1],
  relevanceMin: 0,
  timeRange: [Date.now() - 7 * 24 * 60 * 60_000, Date.now()],
  searchQuery: "",
};

export function sentimentColor(sentiment: number): string {
  if (sentiment > 0.3) return "#22c55e";
  if (sentiment < -0.3) return "#ef4444";
  return "#9ca3af";
}

export function hotspotColor(severity: HotspotSeverity): string {
  if (severity === "critical") return "#dc2626";
  if (severity === "high") return "#ea580c";
  if (severity === "medium") return "#eab308";
  return "#22c55e";
}
