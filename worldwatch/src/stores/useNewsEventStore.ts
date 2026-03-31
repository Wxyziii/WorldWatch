"use client";

import { create } from "zustand";
import type {
  ConflictEvent,
  EventCluster,
  HotspotRegion,
  NewsEvent,
  NewsEventFilters,
} from "@/types/news.types";
import { DEFAULT_NEWS_FILTERS } from "@/types/news.types";

interface NewsEventStoreState {
  events: Map<string, NewsEvent>;
  conflicts: Map<string, ConflictEvent>;
  hotspots: HotspotRegion[];
  clusters: EventCluster[];
  filters: NewsEventFilters;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  selectedNewsId: string | null;
  selectedConflictId: string | null;
}

interface NewsEventStoreActions {
  setEvents: (events: NewsEvent[]) => void;
  addEvent: (event: NewsEvent) => void;
  removeEvent: (id: string) => void;
  setConflicts: (events: ConflictEvent[]) => void;
  setHotspots: (hotspots: HotspotRegion[]) => void;
  setClusters: (clusters: EventCluster[]) => void;
  setFilters: (filters: Partial<NewsEventFilters>) => void;
  resetFilters: () => void;
  setConnected: (connected: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  selectNewsEvent: (id: string | null) => void;
  selectConflictEvent: (id: string | null) => void;
  getNewsEvent: (id: string) => NewsEvent | undefined;
  getConflictEvent: (id: string) => ConflictEvent | undefined;
  getEventsByTimeRange: (start: number, end: number) => NewsEvent[];
  getFilteredEvents: () => NewsEvent[];
}

type NewsEventStore = NewsEventStoreState & NewsEventStoreActions;

export const useNewsEventStore = create<NewsEventStore>((set, get) => ({
  events: new Map(),
  conflicts: new Map(),
  hotspots: [],
  clusters: [],
  filters: DEFAULT_NEWS_FILTERS,
  isConnected: false,
  isLoading: false,
  error: null,
  selectedNewsId: null,
  selectedConflictId: null,

  setEvents: (events) => {
    const next = new Map<string, NewsEvent>();
    for (const event of events) {
      next.set(event.id, event);
    }
    set({ events: next, error: null });
  },

  addEvent: (event) => {
    set((state) => {
      const next = new Map(state.events);
      next.set(event.id, event);
      return { events: next };
    });
  },

  removeEvent: (id) => {
    set((state) => {
      const next = new Map(state.events);
      next.delete(id);
      return { events: next };
    });
  },

  setConflicts: (events) => {
    const next = new Map<string, ConflictEvent>();
    for (const event of events) {
      next.set(event.id, event);
    }
    set({ conflicts: next, error: null });
  },

  setHotspots: (hotspots) => set({ hotspots }),
  setClusters: (clusters) => set({ clusters }),
  setFilters: (filters) => set((state) => ({ filters: { ...state.filters, ...filters } })),
  resetFilters: () => set({ filters: DEFAULT_NEWS_FILTERS }),
  setConnected: (connected) => set({ isConnected: connected }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  selectNewsEvent: (id) => set({ selectedNewsId: id }),
  selectConflictEvent: (id) => set({ selectedConflictId: id }),
  getNewsEvent: (id) => get().events.get(id),
  getConflictEvent: (id) => get().conflicts.get(id),

  getEventsByTimeRange: (start, end) => {
    return Array.from(get().events.values()).filter(
      (event) => event.publishedAt >= start && event.publishedAt <= end,
    );
  },

  getFilteredEvents: () => {
    const { events, filters } = get();
    const eventTypeSet = filters.eventTypes.length > 0 ? new Set(filters.eventTypes) : null;
    const categorySet = filters.categories.length > 0 ? new Set(filters.categories) : null;
    const countrySet = filters.countries.length > 0 ? new Set(filters.countries) : null;
    const sourceSet = filters.sources.length > 0 ? new Set(filters.sources) : null;
    const [minSentiment, maxSentiment] = filters.sentimentRange;
    const [start, end] = filters.timeRange;
    const search = filters.searchQuery.trim().toLowerCase();

    return Array.from(events.values()).filter((event) => {
      if (eventTypeSet && !eventTypeSet.has(event.type)) return false;
      if (categorySet && !categorySet.has(event.category)) return false;
      if (countrySet && !countrySet.has(event.country)) return false;
      if (sourceSet && !sourceSet.has(event.source)) return false;
      if (event.sentiment < minSentiment || event.sentiment > maxSentiment) return false;
      if (event.relevanceScore < filters.relevanceMin) return false;
      if (event.publishedAt < start || event.publishedAt > end) return false;
      if (search) {
        const haystack = `${event.title} ${event.description} ${event.location} ${event.source}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  },
}));
