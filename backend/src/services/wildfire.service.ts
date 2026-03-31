import axios, { AxiosInstance } from 'axios';
import { parse } from 'csv-parse/sync';
import type {
  Wildfire,
  WildfireOptions,
  FIRMSRow,
  BoundingBox
} from '../types/naturalEvent.types';
import { EventType, EventSeverity } from '../types/naturalEvent.types';

const FIRMS_BASE_URL = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv';
const CACHE_TTL_MS = 30 * 60_000; // 30 minutes
const DEFAULT_DAYS = 1;
const DEFAULT_MIN_CONFIDENCE = 50;
const PRIMARY_DATASET = 'VIIRS_SNPP_NRT';
const FALLBACK_DATASETS = ['VIIRS_NOAA20_NRT', 'MODIS_NRT'] as const;

interface CacheEntry {
  timestamp: number;
  wildfires: Wildfire[];
}

export class WildfireService {
  private readonly client: AxiosInstance;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.NASA_FIRMS_API_KEY || '';
    
    if (!this.apiKey) {
      console.warn('NASA FIRMS API key not provided. Wildfire service will not work.');
      console.warn('Get your free API key at: https://firms.modaps.eosdis.nasa.gov/api/');
    }

    this.client = axios.create({
      baseURL: FIRMS_BASE_URL,
      timeout: 30_000, // Longer timeout for CSV downloads
    });
  }

  /**
   * Fetch active wildfires from NASA FIRMS
   */
  async fetchWildfires(options: WildfireOptions = {}): Promise<Wildfire[]> {
    if (!this.apiKey) {
      throw new Error('NASA FIRMS API key is required. Set NASA_FIRMS_API_KEY environment variable.');
    }

    const {
      days = DEFAULT_DAYS,
      minConfidence = DEFAULT_MIN_CONFIDENCE,
      bounds,
      satellite = PRIMARY_DATASET
    } = options;

    const cacheKey = this.getCacheKey(options);
    const cached = this.cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return this.filterByConfidence(cached.wildfires, minConfidence);
    }

    try {
      const wildfires = await this.fetchWithDatasetFallback({
        bounds,
        requestedDataset: satellite,
        days
      });

      // Cache before filtering
      this.cache.set(cacheKey, {
        timestamp: Date.now(),
        wildfires
      });

      // Apply confidence filter
      return this.filterByConfidence(wildfires, minConfidence);
    } catch (error) {
      const errorMessage = this.describeFetchError(error);
      console.error(`Error fetching wildfires: ${errorMessage}`);
      
      // Return cached data if available, even if stale
      if (cached) {
        console.warn('Returning stale wildfire data');
        return this.filterByConfidence(cached.wildfires, minConfidence);
      }
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Fetch wildfires for entire world
   */
  private async fetchWorld(satellite: string, days: number): Promise<Wildfire[]> {
    const url = `/${this.apiKey}/${satellite}/world/${days}`;
    const response = await this.client.get(url, {
      responseType: 'text'
    });

    return this.parseFIRMSData(response.data);
  }

  /**
   * Fetch wildfires for specific area
   */
  private async fetchArea(bounds: BoundingBox, satellite: string, days: number): Promise<Wildfire[]> {
    // FIRMS API uses format: minLon,minLat,maxLon,maxLat
    const area = `${bounds.minLon},${bounds.minLat},${bounds.maxLon},${bounds.maxLat}`;
    const url = `/${this.apiKey}/${satellite}/${area}/${days}`;
    
    const response = await this.client.get(url, {
      responseType: 'text'
    });

    return this.parseFIRMSData(response.data);
  }

  /**
   * Parse NASA FIRMS CSV data
   */
  parseFIRMSData(csv: string): Wildfire[] {
    try {
      const records = parse(csv, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      }) as FIRMSRow[];

      return records.map(row => this.parseFIRMSRow(row));
    } catch (error) {
      console.error('Error parsing FIRMS CSV:', error);
      return [];
    }
  }

  /**
   * Parse single FIRMS CSV row to Wildfire object
   */
  private parseFIRMSRow(row: FIRMSRow): Wildfire {
    const latitude = parseFloat(row.latitude);
    const longitude = parseFloat(row.longitude);
    const brightness = parseFloat(row.brightness);
    const confidence = parseFloat(row.confidence);
    const frp = parseFloat(row.frp);
    const scan = parseFloat(row.scan);
    const track = parseFloat(row.track);

    // Parse timestamp from acq_date and acq_time
    // acq_date format: YYYY-MM-DD
    // acq_time format: HHMM
    const dateParts = row.acq_date.split('-');
    const year = parseInt(dateParts[0]);
    const month = parseInt(dateParts[1]) - 1; // JS months are 0-indexed
    const day = parseInt(dateParts[2]);
    const hour = parseInt(row.acq_time.substring(0, 2));
    const minute = parseInt(row.acq_time.substring(2, 4));
    
    const timestamp = new Date(Date.UTC(year, month, day, hour, minute)).getTime();

    // Generate unique ID
    const id = `${row.satellite}-${row.acq_date}-${row.acq_time}-${latitude.toFixed(4)}-${longitude.toFixed(4)}`;

    const severity = this.categorizeSeverity(confidence, frp);

    return {
      id,
      type: EventType.WILDFIRE,
      title: `Active Fire Detection`,
      description: `${row.satellite} detected fire with ${confidence}% confidence`,
      latitude,
      longitude,
      brightness,
      confidence,
      frp,
      satellite: row.satellite,
      daynight: row.daynight as 'D' | 'N',
      scan,
      track,
      acq_date: row.acq_date,
      acq_time: row.acq_time,
      severity,
      timestamp,
      properties: {
        version: row.version,
        bright_t31: parseFloat(row.bright_t31)
      },
      source: 'NASA FIRMS',
      url: 'https://firms.modaps.eosdis.nasa.gov/'
    };
  }

  /**
   * Filter wildfires by confidence level
   */
  filterByConfidence(fires: Wildfire[], minConfidence: number): Wildfire[] {
    return fires.filter(fire => fire.confidence >= minConfidence);
  }

  /**
   * Categorize wildfire severity based on confidence and FRP
   */
  private categorizeSeverity(confidence: number, frp: number): EventSeverity {
    // High confidence and high FRP = more severe
    if (confidence >= 80 && frp > 100) return EventSeverity.EXTREME;
    if (confidence >= 70 && frp > 50) return EventSeverity.SEVERE;
    if (confidence >= 60 && frp > 20) return EventSeverity.HIGH;
    if (confidence >= 50) return EventSeverity.MODERATE;
    return EventSeverity.LOW;
  }

  /**
   * Get color for wildfire visualization based on confidence
   */
  getConfidenceColor(confidence: number): string {
    if (confidence >= 80) return '#FF0000';  // High confidence: Red
    if (confidence >= 50) return '#FF8C00';  // Medium confidence: Orange
    return '#FFD700';                         // Low confidence: Yellow
  }

  /**
   * Generate cache key from options
   */
  private getCacheKey(options: WildfireOptions): string {
    const { days = DEFAULT_DAYS, bounds, satellite = PRIMARY_DATASET } = options;
    
    let key = `${satellite}-${days}`;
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
      apiKeyConfigured: !!this.apiKey,
      entries: Array.from(this.cache.entries()).map(([key, entry]) => ({
        key,
        age: Date.now() - entry.timestamp,
        count: entry.wildfires.length
      }))
    };
  }

  /**
   * Check if API key is configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  private async fetchWithDatasetFallback(params: {
    bounds?: BoundingBox;
    requestedDataset: string;
    days: number;
  }): Promise<Wildfire[]> {
    const candidates = Array.from(new Set<string>([params.requestedDataset, ...FALLBACK_DATASETS]));
    let lastError: unknown = null;

    for (const dataset of candidates) {
      try {
        if (params.bounds) {
          return await this.fetchArea(params.bounds, dataset, params.days);
        }
        return await this.fetchWorld(dataset, params.days);
      } catch (error) {
        lastError = error;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (typeof status === 'number' && status < 500 && status !== 429) {
          break;
        }
      }
    }

    throw lastError ?? new Error('No FIRMS dataset could be fetched');
  }

  private describeFetchError(error: unknown): string {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const apiResponse = this.getApiResponseMessage(error.response?.data);

      if (status === 400 && apiResponse?.includes('Invalid MAP_KEY')) {
        return 'NASA FIRMS rejected API key (Invalid MAP_KEY). Verify NASA_FIRMS_API_KEY.';
      }

      const parts = ['NASA FIRMS request failed'];
      if (typeof status === 'number') {
        parts.push(`status ${status}`);
      }
      if (error.code) {
        parts.push(`code ${error.code}`);
      }
      if (apiResponse) {
        parts.push(`response: ${apiResponse}`);
      }
      return parts.join(' | ');
    }

    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }

  private getApiResponseMessage(data: unknown): string | null {
    if (typeof data !== 'string') {
      return null;
    }
    const compact = data.replace(/\s+/g, ' ').trim();
    if (compact.length === 0) {
      return null;
    }
    return compact.slice(0, 160);
  }
}
