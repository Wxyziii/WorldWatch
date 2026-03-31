import axios, { AxiosInstance } from 'axios';
import {
  EventType,
  EventSeverity,
} from '../types/naturalEvent.types';
import type {
  Earthquake,
  EarthquakeOptions,
  USGSResponse,
  USGSFeature,
  BoundingBox
} from '../types/naturalEvent.types';

const USGS_BASE_URL = 'https://earthquake.usgs.gov';
const CACHE_TTL_MS = 5 * 60_000; // 5 minutes
const DEFAULT_MIN_MAGNITUDE = 2.5;
const DEFAULT_TIME_RANGE = 'day';

interface CacheEntry {
  timestamp: number;
  earthquakes: Earthquake[];
}

export class EarthquakeService {
  private readonly client: AxiosInstance;
  private readonly cache = new Map<string, CacheEntry>();

  constructor() {
    this.client = axios.create({
      baseURL: USGS_BASE_URL,
      timeout: 15_000,
    });
  }

  /**
   * Fetch earthquakes from USGS API
   */
  async fetchEarthquakes(options: EarthquakeOptions = {}): Promise<Earthquake[]> {
    const {
      minMagnitude = DEFAULT_MIN_MAGNITUDE,
      maxMagnitude,
      timeRange = DEFAULT_TIME_RANGE,
      bounds,
      limit = 1000
    } = options;

    const cacheKey = this.getCacheKey(options);
    const cached = this.cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.earthquakes;
    }

    try {
      let earthquakes: Earthquake[];

      if (bounds) {
        // Use query API for custom bounds
        earthquakes = await this.fetchCustomQuery(minMagnitude, maxMagnitude, timeRange, bounds, limit);
      } else {
        // Use feed API for simpler queries
        earthquakes = await this.fetchFeed(minMagnitude, timeRange);
      }

      // Apply magnitude filter if maxMagnitude specified
      if (maxMagnitude !== undefined) {
        earthquakes = earthquakes.filter(eq => eq.magnitude <= maxMagnitude);
      }

      // Apply limit
      earthquakes = earthquakes.slice(0, limit);

      // Cache the results
      this.cache.set(cacheKey, {
        timestamp: Date.now(),
        earthquakes
      });

      return earthquakes;
    } catch (error) {
      console.error('Error fetching earthquakes:', error);
      // Return cached data if available, even if stale
      if (cached) {
        console.warn('Returning stale earthquake data');
        return cached.earthquakes;
      }
      throw error;
    }
  }

  /**
   * Fetch from USGS feed API (simpler, faster)
   */
  private async fetchFeed(minMagnitude: number, timeRange: string): Promise<Earthquake[]> {
    // Determine feed URL based on magnitude and time range
    let feedPath: string;

    if (minMagnitude >= 4.5) {
      feedPath = `/earthquakes/feed/v1.0/summary/4.5_${timeRange}.geojson`;
    } else if (minMagnitude >= 2.5) {
      feedPath = `/earthquakes/feed/v1.0/summary/2.5_${timeRange}.geojson`;
    } else if (minMagnitude >= 1.0) {
      feedPath = `/earthquakes/feed/v1.0/summary/1.0_${timeRange}.geojson`;
    } else {
      feedPath = `/earthquakes/feed/v1.0/summary/all_${timeRange}.geojson`;
    }

    const response = await this.client.get<USGSResponse>(feedPath);
    return this.parseUSGSData(response.data);
  }

  /**
   * Fetch from USGS query API (custom parameters)
   */
  private async fetchCustomQuery(
    minMagnitude: number,
    maxMagnitude: number | undefined,
    timeRange: string,
    bounds: BoundingBox,
    limit: number
  ): Promise<Earthquake[]> {
    const now = new Date();
    let starttime: string;

    // Calculate start time based on time range
    switch (timeRange) {
      case 'hour':
        starttime = new Date(now.getTime() - 60 * 60_000).toISOString();
        break;
      case 'day':
        starttime = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
        break;
      case 'week':
        starttime = new Date(now.getTime() - 7 * 24 * 60 * 60_000).toISOString();
        break;
      case 'month':
        starttime = new Date(now.getTime() - 30 * 24 * 60 * 60_000).toISOString();
        break;
      default:
        starttime = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
    }

    const params: Record<string, any> = {
      format: 'geojson',
      starttime,
      minmagnitude: minMagnitude,
      minlatitude: bounds.minLat,
      minlongitude: bounds.minLon,
      maxlatitude: bounds.maxLat,
      maxlongitude: bounds.maxLon,
      limit,
      orderby: 'time'
    };

    if (maxMagnitude !== undefined) {
      params.maxmagnitude = maxMagnitude;
    }

    const response = await this.client.get<USGSResponse>('/fdsnws/event/1/query', { params });
    return this.parseUSGSData(response.data);
  }

  /**
   * Parse USGS GeoJSON response to Earthquake objects
   */
  parseUSGSData(data: USGSResponse): Earthquake[] {
    return data.features.map(feature => this.parseUSGSFeature(feature));
  }

  /**
   * Parse single USGS feature to Earthquake object
   */
  private parseUSGSFeature(feature: USGSFeature): Earthquake {
    const { properties, geometry, id } = feature;
    const [lon, lat, depth] = geometry.coordinates;

    return {
      id,
      type: EventType.EARTHQUAKE,
      title: properties.title,
      description: properties.place,
      latitude: lat,
      longitude: lon,
      magnitude: properties.mag,
      depth,
      place: properties.place,
      tsunami: properties.tsunami === 1,
      felt: properties.felt,
      significance: properties.sig,
      cdi: properties.cdi,
      mmi: properties.mmi,
      alert: properties.alert,
      status: properties.status,
      magType: properties.magType,
      severity: this.categorizeSeverity(properties.mag),
      timestamp: properties.time,
      properties: {
        updated: properties.updated,
        tz: properties.tz,
        net: properties.net,
        code: properties.code,
        sources: properties.sources,
        types: properties.types,
        nst: properties.nst,
        dmin: properties.dmin,
        rms: properties.rms,
        gap: properties.gap
      },
      source: 'USGS',
      url: properties.url
    };
  }

  /**
   * Categorize earthquake severity based on magnitude
   */
  categorizeSeverity(magnitude: number): EventSeverity {
    if (magnitude >= 7.0) return EventSeverity.EXTREME;
    if (magnitude >= 6.0) return EventSeverity.SEVERE;
    if (magnitude >= 5.0) return EventSeverity.HIGH;
    if (magnitude >= 4.0) return EventSeverity.MODERATE;
    return EventSeverity.LOW;
  }

  /**
   * Get color for earthquake visualization
   */
  getSeverityColor(severity: EventSeverity): string {
    switch (severity) {
      case EventSeverity.EXTREME: return '#8B0000'; // Dark Red
      case EventSeverity.SEVERE: return '#FF0000';  // Red
      case EventSeverity.HIGH: return '#FF8C00';    // Orange
      case EventSeverity.MODERATE: return '#FFD700'; // Yellow
      case EventSeverity.LOW: return '#32CD32';     // Green
      default: return '#808080';                     // Gray
    }
  }

  /**
   * Generate cache key from options
   */
  private getCacheKey(options: EarthquakeOptions): string {
    const { minMagnitude = DEFAULT_MIN_MAGNITUDE, maxMagnitude, timeRange = DEFAULT_TIME_RANGE, bounds } = options;
    
    let key = `${minMagnitude}-${maxMagnitude || 'none'}-${timeRange}`;
    if (bounds) {
      key += `-${bounds.minLat},${bounds.minLon},${bounds.maxLat},${bounds.maxLon}`;
    }
    
    return key;
  }

  /**
   * Clear cache (for manual refresh)
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.entries()).map(([key, entry]) => ({
        key,
        age: Date.now() - entry.timestamp,
        count: entry.earthquakes.length
      }))
    };
  }
}
