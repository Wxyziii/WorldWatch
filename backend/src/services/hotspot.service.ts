import type {
  ConflictEvent,
  HotspotRegion,
  HotspotSeverity,
  HotspotTrend,
  NewsCategory,
} from "../types/news.types";

const DAY_MS = 24 * 60 * 60_000;

interface GridBucket {
  key: string;
  latIndex: number;
  lonIndex: number;
  events: ConflictEvent[];
}

export class HotspotService {
  calculateHotspots(events: ConflictEvent[]): HotspotRegion[] {
    if (events.length === 0) {
      return [];
    }

    const cellDeg = 1;
    const buckets = this.createGridBuckets(events, cellDeg);
    const hotspots: HotspotRegion[] = [];

    for (const bucket of buckets.values()) {
      if (bucket.events.length < 3) continue;
      const weightedCount = this.computeTemporalWeightedCount(bucket.events);
      if (weightedCount < 5) continue;

      const center = this.computeCenter(bucket.events);
      const severityScore = this.computeSeverityScore(weightedCount, bucket.events);
      const severity = this.classifySeverity(severityScore);
      const trend = this.computeTrend(bucket.events);
      const topCategories = this.extractTopCategories(bucket.events);

      hotspots.push({
        name: `Hotspot ${hotspots.length + 1}`,
        center,
        bounds: {
          lamin: center[0] - 0.5,
          lomin: center[1] - 0.5,
          lamax: center[0] + 0.5,
          lomax: center[1] + 0.5,
        },
        eventCount: bucket.events.length,
        severity,
        severityScore,
        trend,
        radiusKm: 100,
        topCategories,
      });
    }

    return hotspots.sort((a, b) => b.severityScore - a.severityScore);
  }

  private createGridBuckets(events: ConflictEvent[], cellDeg: number): Map<string, GridBucket> {
    const buckets = new Map<string, GridBucket>();

    for (const event of events) {
      const latIndex = Math.floor(event.latitude / cellDeg);
      const lonIndex = Math.floor(event.longitude / cellDeg);
      const key = `${latIndex}:${lonIndex}`;

      const existing = buckets.get(key);
      if (existing) {
        existing.events.push(event);
      } else {
        buckets.set(key, {
          key,
          latIndex,
          lonIndex,
          events: [event],
        });
      }
    }

    return buckets;
  }

  private computeTemporalWeightedCount(events: ConflictEvent[]): number {
    const now = Date.now();
    let sum = 0;
    for (const event of events) {
      const ageDays = Math.max(0, (now - event.publishedAt) / DAY_MS);
      const temporalWeight = Math.exp((-ageDays * Math.log(2)) / 7);
      const eventWeight = this.getEventImportance(event);
      sum += temporalWeight * eventWeight;
    }
    return sum;
  }

  private getEventImportance(event: ConflictEvent): number {
    const fatalityBonus = Math.min(5, Math.max(0, event.fatalities) / 20);
    return 1 + fatalityBonus + Math.max(0, event.relevanceScore) / 100;
  }

  private computeSeverityScore(weightedCount: number, events: ConflictEvent[]): number {
    const densityScore = Math.min(100, weightedCount * 4);
    const fatalityScore = Math.min(
      100,
      events.reduce((sum, event) => sum + Math.max(0, event.fatalities), 0) * 0.5,
    );
    return Math.round(densityScore * 0.7 + fatalityScore * 0.3);
  }

  private classifySeverity(score: number): HotspotSeverity {
    if (score >= 80) return "critical";
    if (score >= 60) return "high";
    if (score >= 40) return "medium";
    return "low";
  }

  private computeTrend(events: ConflictEvent[]): HotspotTrend {
    const now = Date.now();
    const halfWindowMs = 15 * DAY_MS;
    const recent = events.filter((event) => now - event.publishedAt < halfWindowMs).length;
    const older = events.filter(
      (event) => now - event.publishedAt >= halfWindowMs && now - event.publishedAt < 30 * DAY_MS,
    ).length;

    if (older === 0 && recent > 0) return "increasing";
    if (older === 0) return "stable";

    const ratio = recent / older;
    if (ratio > 1.3) return "increasing";
    if (ratio < 0.7) return "decreasing";
    return "stable";
  }

  private computeCenter(events: ConflictEvent[]): [number, number] {
    const accum = events.reduce(
      (acc, event) => {
        acc.lat += event.latitude;
        acc.lon += event.longitude;
        return acc;
      },
      { lat: 0, lon: 0 },
    );
    return [accum.lat / events.length, accum.lon / events.length];
  }

  private extractTopCategories(events: ConflictEvent[]): string[] {
    const counts = new Map<NewsCategory, number>();
    for (const event of events) {
      counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([category]) => category);
  }
}
