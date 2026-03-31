import type {
  ClusterApiResponse,
  ConflictApiResponse,
  HotspotApiResponse,
  NewsApiResponse,
  NewsEventFilters,
} from "@/types/news.types";

const NEWS_API_URL = "/api/news";
const CONFLICTS_API_URL = "/api/conflicts";

export async function fetchNews(): Promise<NewsApiResponse> {
  const response = await fetch(NEWS_API_URL, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to fetch news: ${response.status}`);
  }
  return response.json();
}

export async function fetchConflicts(): Promise<ConflictApiResponse> {
  const response = await fetch(CONFLICTS_API_URL, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to fetch conflicts: ${response.status}`);
  }
  return response.json();
}

export async function fetchHotspots(): Promise<HotspotApiResponse> {
  const response = await fetch(`${CONFLICTS_API_URL}/hotspots`, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to fetch hotspots: ${response.status}`);
  }
  return response.json();
}

export async function fetchNewsClusters(zoom: number): Promise<ClusterApiResponse> {
  const response = await fetch(`/api/news/clusters?zoom=${encodeURIComponent(zoom.toString())}`, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to fetch clusters: ${response.status}`);
  }
  return response.json();
}

export async function filterNews(filters: Partial<NewsEventFilters>): Promise<NewsApiResponse> {
  const response = await fetch("/api/news/filter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(filters),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to filter news: ${response.status}`);
  }
  return response.json();
}

export async function searchNews(query: string): Promise<NewsApiResponse> {
  const response = await fetch("/api/news/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to search news: ${response.status}`);
  }
  return response.json();
}

export async function fetchNewsTimeline(days: number): Promise<NewsApiResponse> {
  const response = await fetch(`/api/news/timeline/${Math.max(1, Math.floor(days))}`, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? `Failed to fetch timeline: ${response.status}`);
  }
  return response.json();
}
