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

export interface Coordinates {
  latitude: number;
  longitude: number;
}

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
  eventTypes?: NewsEventType[];
  categories?: NewsCategory[];
  countries?: string[];
  sources?: string[];
  sentimentRange?: [number, number];
  relevanceMin?: number;
  timeRange?: [number, number];
  searchQuery?: string;
  bounds?: BoundingBox;
}

export interface NewsSnapshot {
  events: NewsEvent[];
  timestamp: number;
  count: number;
}

export interface ConflictSnapshot {
  events: ConflictEvent[];
  timestamp: number;
  count: number;
}

export interface HotspotSnapshot {
  hotspots: HotspotRegion[];
  timestamp: number;
  count: number;
}

export interface ClusterSnapshot {
  clusters: EventCluster[];
  timestamp: number;
  count: number;
  zoomLevel: number;
}

export interface NewsOptions {
  query?: string;
  country?: string;
  language?: string;
  pageSize?: number;
}

export interface GDELTOptions {
  query?: string;
  maxRecords?: number;
  mode?: "artlist";
}

export interface ACLEDOptions {
  limit?: number;
  eventTypes?: string[];
  countries?: string[];
}
