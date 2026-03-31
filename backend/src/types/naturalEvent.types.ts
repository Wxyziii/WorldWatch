// ============================================================================
// Natural Event Types
// ============================================================================
// Phase 5: Natural Events & Weather
// Data types for earthquakes, wildfires, storms, and weather events
// ============================================================================

export enum EventType {
  EARTHQUAKE = 'earthquake',
  WILDFIRE = 'wildfire',
  HURRICANE = 'hurricane',
  TORNADO = 'tornado',
  FLOOD = 'flood',
  TSUNAMI = 'tsunami',
  VOLCANO = 'volcano',
  STORM = 'storm'
}

export enum EventSeverity {
  LOW = 'low',
  MODERATE = 'moderate',
  HIGH = 'high',
  SEVERE = 'severe',
  EXTREME = 'extreme'
}

export interface NaturalEvent {
  id: string;
  type: EventType;
  title: string;
  description?: string;
  latitude: number;
  longitude: number;
  magnitude?: number;
  severity: EventSeverity;
  timestamp: number;
  properties: Record<string, any>;
  source: string;
  url?: string;
}

export interface Earthquake extends NaturalEvent {
  type: EventType.EARTHQUAKE;
  magnitude: number;
  depth: number;              // km
  place: string;
  tsunami: boolean;
  felt?: number;
  significance: number;       // 0-1000
  cdi?: number;              // Community Decimal Intensity
  mmi?: number;              // Modified Mercalli Intensity
  alert?: string;            // green, yellow, orange, red
  status: string;            // automatic, reviewed
  magType: string;           // mb, ml, ms, mw, etc.
}

export interface Wildfire extends NaturalEvent {
  type: EventType.WILDFIRE;
  brightness: number;         // Kelvin
  confidence: number;         // 0-100%
  frp: number;               // Fire Radiative Power (MW)
  satellite: string;         // VIIRS_SNPP, MODIS, etc.
  daynight: 'D' | 'N';
  scan?: number;
  track?: number;
  acq_date: string;
  acq_time: string;
}

export interface Storm extends NaturalEvent {
  type: EventType.HURRICANE | EventType.STORM | EventType.TORNADO;
  name: string;
  category: number;           // 1-5 for hurricanes (Saffir-Simpson)
  windSpeed: number;          // km/h
  pressure: number;           // millibars
  movementSpeed: number;      // km/h
  movementDirection: number;  // degrees
  radius?: number;            // km
  forecast: StormPosition[];
  pastTrack?: StormPosition[];
}

export interface StormPosition {
  latitude: number;
  longitude: number;
  timestamp: number;
  windSpeed?: number;
  pressure?: number;
  category?: number;
}

export interface Weather {
  latitude: number;
  longitude: number;
  temperature: number;        // Celsius
  feelsLike: number;          // Celsius
  humidity: number;           // %
  pressure: number;           // hPa
  windSpeed: number;          // m/s
  windDirection: number;      // degrees
  cloudiness: number;         // %
  visibility: number;         // meters
  conditions: string;         // Clear, Clouds, Rain, etc.
  description: string;        // more detailed description
  icon: string;              // weather icon code
  timestamp: number;
}

export interface WeatherForecast {
  timestamp: number;
  temperature: number;
  conditions: string;
  description: string;
  icon: string;
  precipitation: number;      // mm
  windSpeed: number;
  humidity: number;
}

export interface WeatherAlert {
  id: string;
  event: string;              // Tornado Warning, Hurricane Watch, etc.
  severity: EventSeverity;
  urgency: 'immediate' | 'expected' | 'future' | 'past';
  certainty: 'observed' | 'likely' | 'possible' | 'unlikely';
  headline: string;
  description: string;
  start: number;
  end: number;
  sender: string;
  tags: string[];
  regions: string[];
}

// ============================================================================
// API Options
// ============================================================================

export interface EarthquakeOptions {
  minMagnitude?: number;      // Default: 2.5
  maxMagnitude?: number;
  timeRange?: 'hour' | 'day' | 'week' | 'month';
  bounds?: BoundingBox;
  limit?: number;             // Max results
}

export interface WildfireOptions {
  days?: number;              // 1-10 days
  minConfidence?: number;     // 0-100
  bounds?: BoundingBox;
  satellite?:
    | 'VIIRS_SNPP'
    | 'MODIS'
    | 'VIIRS_NOAA'
    | 'VIIRS_SNPP_NRT'
    | 'VIIRS_NOAA20_NRT'
    | 'MODIS_NRT';
}

export interface WeatherOptions {
  units?: 'metric' | 'imperial';
  lang?: string;
}

export interface BoundingBox {
  minLat: number;
  minLon: number;
  maxLat: number;
  maxLon: number;
}

// ============================================================================
// Filter Options
// ============================================================================

export interface NaturalEventFilters {
  eventTypes?: EventType[];
  severities?: EventSeverity[];
  timeRange?: '1h' | '24h' | '7d' | '30d';
  minMagnitude?: number;
  maxMagnitude?: number;
  minConfidence?: number;
  bounds?: BoundingBox;
}

// ============================================================================
// USGS API Response Types
// ============================================================================

export interface USGSFeature {
  type: 'Feature';
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    updated: number;
    tz?: number;
    url: string;
    detail: string;
    felt?: number;
    cdi?: number;
    mmi?: number;
    alert?: string;
    status: string;
    tsunami: number;
    sig: number;
    net: string;
    code: string;
    ids: string;
    sources: string;
    types: string;
    nst?: number;
    dmin?: number;
    rms?: number;
    gap?: number;
    magType: string;
    type: string;
    title: string;
  };
  geometry: {
    type: 'Point';
    coordinates: [number, number, number]; // [lon, lat, depth]
  };
}

export interface USGSResponse {
  type: 'FeatureCollection';
  metadata: {
    generated: number;
    url: string;
    title: string;
    status: number;
    api: string;
    count: number;
  };
  features: USGSFeature[];
}

// ============================================================================
// NASA FIRMS CSV Row
// ============================================================================

export interface FIRMSRow {
  latitude: string;
  longitude: string;
  brightness: string;
  scan: string;
  track: string;
  acq_date: string;
  acq_time: string;
  satellite: string;
  confidence: string;
  version: string;
  bright_t31: string;
  frp: string;
  daynight: string;
}
