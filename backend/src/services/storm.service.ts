import axios, { AxiosInstance } from 'axios';
import type {
  Storm,
  StormPosition
} from '../types/naturalEvent.types';
import { EventType, EventSeverity } from '../types/naturalEvent.types';

const NOAA_BASE_URL = 'https://www.nhc.noaa.gov';
const CACHE_TTL_MS = 15 * 60_000; // 15 minutes

interface CacheEntry {
  timestamp: number;
  storms: Storm[];
}

export class StormService {
  private readonly client: AxiosInstance;
  private readonly cache = new Map<string, CacheEntry>();

  constructor() {
    this.client = axios.create({
      baseURL: NOAA_BASE_URL,
      timeout: 15_000,
    });
  }

  /**
   * Get all active storms (hurricanes, tropical storms)
   */
  async getActiveStorms(): Promise<Storm[]> {
    const cached = this.cache.get('active');

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.storms;
    }

    try {
      // Note: NOAA provides various GIS formats
      // This is a simplified implementation
      // Real implementation would parse GIS shapefiles or KML
      
      const storms: Storm[] = [];

      // Placeholder: In production, you would:
      // 1. Fetch from NOAA GIS endpoints
      // 2. Parse shapefile/KML data
      // 3. Extract storm positions, forecasts, etc.
      
      // For now, return empty array
      // Active storms can be fetched from:
      // - https://www.nhc.noaa.gov/gis/
      // - https://www.nhc.noaa.gov/CurrentStorms.json (if available)

      this.cache.set('active', {
        timestamp: Date.now(),
        storms
      });

      return storms;
    } catch (error) {
      console.error('Error fetching active storms:', error);
      
      if (cached) {
        console.warn('Returning stale storm data');
        return cached.storms;
      }
      
      return []; // Return empty array on error
    }
  }

  /**
   * Get storm track for a specific storm
   */
  async getStormTrack(stormId: string): Promise<Storm | null> {
    try {
      // Fetch storm-specific track data
      // Real implementation would parse NOAA storm data files
      
      return null;
    } catch (error) {
      console.error(`Error fetching storm track for ${stormId}:`, error);
      return null;
    }
  }

  /**
   * Categorize hurricane by wind speed (Saffir-Simpson scale)
   * @param windSpeed Wind speed in km/h
   * @returns Category 1-5, or 0 if tropical storm
   */
  categorizeHurricane(windSpeed: number): number {
    // Convert km/h to mph for Saffir-Simpson scale
    const windSpeedMph = windSpeed * 0.621371;

    if (windSpeedMph >= 157) return 5; // Category 5: 157+ mph
    if (windSpeedMph >= 130) return 4; // Category 4: 130-156 mph
    if (windSpeedMph >= 111) return 3; // Category 3: 111-129 mph
    if (windSpeedMph >= 96) return 2;  // Category 2: 96-110 mph
    if (windSpeedMph >= 74) return 1;  // Category 1: 74-95 mph
    return 0;                           // Tropical Storm: <74 mph
  }

  /**
   * Get severity based on hurricane category
   */
  getSeverity(category: number): EventSeverity {
    if (category >= 5) return EventSeverity.EXTREME;
    if (category >= 4) return EventSeverity.SEVERE;
    if (category >= 3) return EventSeverity.HIGH;
    if (category >= 2) return EventSeverity.MODERATE;
    return EventSeverity.LOW;
  }

  /**
   * Get color for storm visualization based on category
   */
  getCategoryColor(category: number): string {
    switch (category) {
      case 5: return '#8B0000'; // Category 5: Dark Red
      case 4: return '#FF0000'; // Category 4: Red
      case 3: return '#FF8C00'; // Category 3: Orange
      case 2: return '#FFD700'; // Category 2: Yellow
      case 1: return '#32CD32'; // Category 1: Green
      default: return '#87CEEB'; // Tropical Storm: Sky Blue
    }
  }

  /**
   * Parse storm name and type
   */
  private parseStormType(name: string): EventType.HURRICANE | EventType.TORNADO | EventType.STORM {
    const nameLower = name.toLowerCase();
    
    if (nameLower.includes('hurricane')) return EventType.HURRICANE;
    if (nameLower.includes('tornado')) return EventType.TORNADO;
    
    return EventType.STORM;
  }

  /**
   * Create mock storm data for testing
   * Remove this in production
   */
  createMockStorm(
    name: string,
    lat: number,
    lon: number,
    windSpeed: number,
    pressure: number
  ): Storm {
    const category = this.categorizeHurricane(windSpeed);
    const type = this.parseStormType(name);
    const severity = this.getSeverity(category);

    // Generate forecast track (mock data)
    const forecast: StormPosition[] = [];
    const now = Date.now();
    
    for (let i = 1; i <= 5; i++) {
      forecast.push({
        latitude: lat + (i * 0.5),
        longitude: lon + (i * 0.3),
        timestamp: now + (i * 6 * 60 * 60_000), // 6-hour intervals
        windSpeed: windSpeed - (i * 10),
        pressure: pressure + (i * 5),
        category: this.categorizeHurricane(windSpeed - (i * 10))
      });
    }

    // Generate past track (mock data)
    const pastTrack: StormPosition[] = [];
    
    for (let i = 5; i >= 1; i--) {
      pastTrack.push({
        latitude: lat - (i * 0.4),
        longitude: lon - (i * 0.2),
        timestamp: now - (i * 6 * 60 * 60_000),
        windSpeed: windSpeed - (i * 5),
        pressure: pressure - (i * 3)
      });
    }

    return {
      id: `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      type,
      name,
      title: `${name} (Category ${category})`,
      description: `Active ${type} with ${windSpeed.toFixed(0)} km/h winds`,
      latitude: lat,
      longitude: lon,
      category,
      windSpeed,
      pressure,
      movementSpeed: 20,
      movementDirection: 315, // NW
      radius: category * 100, // Rough estimate
      forecast,
      pastTrack,
      severity,
      timestamp: now,
      properties: {},
      source: 'NOAA',
      url: 'https://www.nhc.noaa.gov/'
    };
  }

  /**
   * Clear cache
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
        count: entry.storms.length
      }))
    };
  }
}
