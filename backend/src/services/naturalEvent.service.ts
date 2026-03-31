import { EarthquakeService } from './earthquake.service';
import { WildfireService } from './wildfire.service';
import { StormService } from './storm.service';
import { WeatherService } from './weather.service';
import type {
  NaturalEvent,
  Earthquake,
  Wildfire,
  Storm,
  NaturalEventFilters,
  BoundingBox
} from '../types/naturalEvent.types';
import { EventType, EventSeverity } from '../types/naturalEvent.types';

export class NaturalEventService {
  constructor(
    private readonly earthquakeService: EarthquakeService,
    private readonly wildfireService: WildfireService,
    private readonly stormService: StormService,
    private readonly weatherService: WeatherService
  ) {}

  /**
   * Get all natural events (earthquakes, wildfires, storms)
   */
  async getAllEvents(filters?: NaturalEventFilters): Promise<NaturalEvent[]> {
    const events: NaturalEvent[] = [];

    try {
      // Determine which event types to fetch
      const types = filters?.eventTypes || [
        EventType.EARTHQUAKE,
        EventType.WILDFIRE,
        EventType.HURRICANE,
        EventType.STORM
      ];

      // Fetch all event types in parallel
      const promises: Promise<NaturalEvent[]>[] = [];

      if (types.includes(EventType.EARTHQUAKE)) {
        promises.push(this.getEarthquakes(filters));
      }

      if (types.includes(EventType.WILDFIRE)) {
        promises.push(this.getWildfires(filters));
      }

      if (types.includes(EventType.HURRICANE) || types.includes(EventType.STORM)) {
        promises.push(this.getStorms(filters));
      }

      const results = await Promise.allSettled(promises);

      // Collect successful results
      for (const result of results) {
        if (result.status === 'fulfilled') {
          events.push(...result.value);
        } else {
          console.error('Error fetching events:', result.reason);
        }
      }

      // Apply filters
      let filtered = events;

      if (filters?.severities && filters.severities.length > 0) {
        filtered = filtered.filter(e => filters.severities!.includes(e.severity));
      }

      if (filters?.minMagnitude !== undefined) {
        filtered = filtered.filter(e => !e.magnitude || e.magnitude >= filters.minMagnitude!);
      }

      if (filters?.maxMagnitude !== undefined) {
        filtered = filtered.filter(e => !e.magnitude || e.magnitude <= filters.maxMagnitude!);
      }

      if (filters?.timeRange) {
        const now = Date.now();
        let cutoff: number;

        switch (filters.timeRange) {
          case '1h':
            cutoff = now - 60 * 60_000;
            break;
          case '24h':
            cutoff = now - 24 * 60 * 60_000;
            break;
          case '7d':
            cutoff = now - 7 * 24 * 60 * 60_000;
            break;
          case '30d':
            cutoff = now - 30 * 24 * 60 * 60_000;
            break;
          default:
            cutoff = 0;
        }

        filtered = filtered.filter(e => e.timestamp >= cutoff);
      }

      // Sort by timestamp (newest first)
      filtered.sort((a, b) => b.timestamp - a.timestamp);

      return filtered;
    } catch (error) {
      console.error('Error fetching all events:', error);
      return events;
    }
  }

  /**
   * Get earthquakes with filters
   */
  async getEarthquakes(filters?: NaturalEventFilters): Promise<Earthquake[]> {
    try {
      const options = {
        minMagnitude: filters?.minMagnitude || 2.5,
        maxMagnitude: filters?.maxMagnitude,
        timeRange: this.convertTimeRange(filters?.timeRange),
        bounds: filters?.bounds,
        limit: 1000
      };

      return await this.earthquakeService.fetchEarthquakes(options);
    } catch (error) {
      console.error('Error fetching earthquakes:', error);
      return [];
    }
  }

  /**
   * Get wildfires with filters
   */
  async getWildfires(filters?: NaturalEventFilters): Promise<Wildfire[]> {
    try {
      if (!this.wildfireService.isConfigured()) {
        console.warn('Wildfire service not configured (missing API key)');
        return [];
      }

      const options = {
        days: this.convertTimeRangeToDays(filters?.timeRange),
        minConfidence: filters?.minConfidence || 50,
        bounds: filters?.bounds
      };

      return await this.wildfireService.fetchWildfires(options);
    } catch (error) {
      console.error('Error fetching wildfires:', error);
      return [];
    }
  }

  /**
   * Get storms with filters
   */
  async getStorms(filters?: NaturalEventFilters): Promise<Storm[]> {
    try {
      return await this.stormService.getActiveStorms();
    } catch (error) {
      console.error('Error fetching storms:', error);
      return [];
    }
  }

  /**
   * Get events by bounding box
   */
  async getEventsByBounds(bounds: BoundingBox, filters?: NaturalEventFilters): Promise<NaturalEvent[]> {
    const filtersWithBounds = {
      ...filters,
      bounds
    };

    return this.getAllEvents(filtersWithBounds);
  }

  /**
   * Get events near a location
   */
  async getEventsNearLocation(
    lat: number,
    lon: number,
    radiusKm: number = 500,
    filters?: NaturalEventFilters
  ): Promise<NaturalEvent[]> {
    // Create bounding box from center point and radius
    // Rough approximation: 1 degree ≈ 111 km
    const latDelta = radiusKm / 111;
    const lonDelta = radiusKm / (111 * Math.cos(lat * Math.PI / 180));

    const bounds: BoundingBox = {
      minLat: lat - latDelta,
      maxLat: lat + latDelta,
      minLon: lon - lonDelta,
      maxLon: lon + lonDelta
    };

    const events = await this.getEventsByBounds(bounds, filters);

    // Filter by exact distance
    return events.filter(event => {
      const distance = this.calculateDistance(lat, lon, event.latitude, event.longitude);
      return distance <= radiusKm;
    });
  }

  /**
   * Get event statistics
   */
  async getEventStats(filters?: NaturalEventFilters): Promise<Record<string, any>> {
    const events = await this.getAllEvents(filters);

    const stats = {
      total: events.length,
      byType: {} as Record<EventType, number>,
      bySeverity: {} as Record<EventSeverity, number>,
      mostRecent: events[0] || null,
      averageMagnitude: 0
    };

    // Count by type
    for (const type of Object.values(EventType)) {
      stats.byType[type] = events.filter(e => e.type === type).length;
    }

    // Count by severity
    for (const severity of Object.values(EventSeverity)) {
      stats.bySeverity[severity] = events.filter(e => e.severity === severity).length;
    }

    // Calculate average magnitude
    const withMagnitude = events.filter(e => e.magnitude !== undefined);
    if (withMagnitude.length > 0) {
      stats.averageMagnitude = withMagnitude.reduce((sum, e) => sum + e.magnitude!, 0) / withMagnitude.length;
    }

    return stats;
  }

  /**
   * Convert time range filter to USGS format
   */
  private convertTimeRange(timeRange?: '1h' | '24h' | '7d' | '30d'): 'hour' | 'day' | 'week' | 'month' {
    switch (timeRange) {
      case '1h': return 'hour';
      case '24h': return 'day';
      case '7d': return 'week';
      case '30d': return 'month';
      default: return 'day';
    }
  }

  /**
   * Convert time range to days for wildfire API
   */
  private convertTimeRangeToDays(timeRange?: '1h' | '24h' | '7d' | '30d'): number {
    switch (timeRange) {
      case '1h':
      case '24h': return 1;
      case '7d': return 7;
      case '30d': return 10; // FIRMS API max is 10 days
      default: return 1;
    }
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Clear all caches
   */
  clearAllCaches(): void {
    this.earthquakeService.clearCache();
    this.wildfireService.clearCache();
    this.stormService.clearCache();
    this.weatherService.clearCache();
  }

  /**
   * Get all cache statistics
   */
  getAllCacheStats() {
    return {
      earthquakes: this.earthquakeService.getCacheStats(),
      wildfires: this.wildfireService.getCacheStats(),
      storms: this.stormService.getCacheStats(),
      weather: this.weatherService.getCacheStats()
    };
  }
}
