# PHASE 5 — Natural Events & Weather (Claude Sonnet 4.5)

**🤖 YOUR ROLE**: You are Claude Sonnet 4.5, implementing multiple straightforward API integrations for natural events and weather.

**⚠️ CRITICAL**: This phase involves several simple API integrations. Focus on clean, efficient code and good error handling.

---

## Your Responsibilities

### PART A: Backend Services

#### 1. Earthquake Service (`src/services/earthquake.service.ts`)
**Your task**: USGS Earthquake API integration

```typescript
class EarthquakeService {
  async fetchEarthquakes(options: EarthquakeOptions): Promise<Earthquake[]>
  parseUSGSData(data: any): Earthquake[]
  categorizeSeverity(magnitude: number): EventSeverity
}

interface EarthquakeOptions {
  minMagnitude?: number;  // Default: 2.5
  maxMagnitude?: number;
  timeRange?: string;     // 'hour', 'day', 'week', 'month'
  bounds?: BoundingBox;
}
```

**USGS API**:
```
https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson
https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=...
```

**Severity categorization**:
- Magnitude < 4.0: LOW (Green)
- 4.0-5.0: MODERATE (Yellow)
- 5.0-6.0: HIGH (Orange)
- 6.0-7.0: SEVERE (Red)
- 7.0+: EXTREME (Dark Red)

#### 2. Wildfire Service (`src/services/wildfire.service.ts`)
**Your task**: NASA FIRMS API integration

```typescript
class WildfireService {
  async fetchWildfires(options: WildfireOptions): Promise<Wildfire[]>
  parseFIRMSData(csv: string): Wildfire[]
  filterByConfidence(fires: Wildfire[], minConfidence: number): Wildfire[]
}
```

**NASA FIRMS API**:
```
https://firms.modaps.eosdis.nasa.gov/api/area/csv/[API_KEY]/VIIRS_SNPP_NRT/world/1/[DATE]
```

Register for free API key at: https://firms.modaps.eosdis.nasa.gov/

#### 3. Weather Service (`src/services/weather.service.ts`)
**Your task**: OpenWeatherMap API integration

```typescript
class WeatherService {
  async getCurrentWeather(lat: number, lon: number): Promise<Weather>
  async getForecast(lat: number, lon: number): Promise<WeatherForecast[]>
  async getWeatherAlerts(bounds: BoundingBox): Promise<WeatherAlert[]>
}
```

**OpenWeatherMap API**:
```
https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={API_KEY}
```

#### 4. Storm Service (`src/services/storm.service.ts`)
**Your task**: NOAA Hurricane tracking

```typescript
class StormService {
  async getActiveStorms(): Promise<Storm[]>
  async getStormTrack(stormId: string): Promise<StormTrack>
  categorizeHurricane(windSpeed: number): number // Saffir-Simpson 1-5
}
```

**NOAA API**: https://www.nhc.noaa.gov/gis/

#### 5. Update Jobs
```typescript
// Earthquakes every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  await earthquakeService.update();
});

// Wildfires every 30 minutes
cron.schedule('*/30 * * * *', async () => {
  await wildfireService.update();
});

// Weather alerts every 15 minutes
cron.schedule('*/15 * * * *', async () => {
  await weatherService.updateAlerts();
});
```

#### 6. REST Endpoints
```
GET  /api/events/earthquakes        # Recent earthquakes
GET  /api/events/wildfires          # Active wildfires
GET  /api/events/storms             # Active storms
GET  /api/events/all                # All natural events
GET  /api/weather/:lat/:lon         # Weather for location
GET  /api/weather/alerts            # Weather alerts
POST /api/events/filter             # Filter events
```

---

### PART B: Frontend Visualization

#### 1. Earthquake Layer (`src/components/Layers/EarthquakeLayer.tsx`)
**Your task**: Visualize earthquakes

**Visualization options**:

**Option A: Circle Markers**
- Circle size = magnitude
- Color by severity (green → yellow → orange → red)
- Pulse animation for recent (<1 hour)
- Click → info panel

**Option B: Heatmap**
- Density-based heatmap
- Intensity by magnitude
- Toggle between marker/heatmap mode

#### 2. Wildfire Layer (`src/components/Layers/WildfireLayer.tsx`)
**Your task**: Render wildfires

- Flame icon billboards
- Size by Fire Radiative Power (FRP)
- Color by confidence:
  - High (>80%): Red
  - Medium (50-80%): Orange
  - Low (<50%): Yellow
- Cluster when zoomed out

#### 3. Storm Layer (`src/components/Layers/StormLayer.tsx`)
**Your task**: Hurricane/storm tracking

- Hurricane symbol icon
- Past track (polyline)
- Forecast track (dashed polyline)
- Storm radius circle
- Color by category (Saffir-Simpson scale)
- Animate movement

#### 4. Event Info Panels
**Your task**: Update InfoPanel.tsx

**Earthquake**:
```
Magnitude: [magnitude] ([severity])
Depth: [depth] km
Location: [place]
Time: [time_ago]
Felt Reports: [felt]
Tsunami: [yes/no]
Significance: [significance]/1000
Details: [USGS link]
```

**Wildfire**:
```
Brightness: [brightness] K
Confidence: [confidence]%
Fire Power: [frp] MW
Satellite: [satellite]
Detection: [day/night]
Time: [time_ago]
```

**Storm**:
```
Name: [name]
Category: [category] Hurricane
Wind Speed: [windSpeed] km/h
Pressure: [pressure] mb
Movement: [movementSpeed] km/h [direction]
Forecast: [next 24-48h positions]
```

#### 5. Natural Event Store (`src/stores/useNaturalEventStore.ts`)
**Your task**: State management

```typescript
interface NaturalEventStore {
  earthquakes: Earthquake[];
  wildfires: Wildfire[];
  storms: Storm[];
  setEarthquakes: (earthquakes: Earthquake[]) => void;
  setWildfires: (fires: Wildfire[]) => void;
  setStorms: (storms: Storm[]) => void;
  filters: NaturalEventFilters;
  setFilters: (filters: NaturalEventFilters) => void;
}
```

#### 6. Filters
**Your task**: Add filter controls

```typescript
interface NaturalEventFilters {
  eventTypes: EventType[];
  severities: EventSeverity[];
  timeRange: '1h' | '24h' | '7d' | '30d';
  minMagnitude?: number;
  minConfidence?: number;
}
```

#### 7. Legend
**Your task**: Display earthquake magnitude legend

```
● 2.5-4.0  Minor
● 4.0-5.0  Light
● 5.0-6.0  Moderate
● 6.0-7.0  Strong
● 7.0+     Major
```

---

## Data Types

```typescript
interface NaturalEvent {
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

enum EventType {
  EARTHQUAKE = 'earthquake',
  WILDFIRE = 'wildfire',
  HURRICANE = 'hurricane',
  TORNADO = 'tornado',
  FLOOD = 'flood',
  TSUNAMI = 'tsunami',
  VOLCANO = 'volcano',
  STORM = 'storm'
}

enum EventSeverity {
  LOW = 'low',
  MODERATE = 'moderate',
  HIGH = 'high',
  SEVERE = 'severe',
  EXTREME = 'extreme'
}

interface Earthquake extends NaturalEvent {
  magnitude: number;
  depth: number;              // km
  place: string;
  tsunami: boolean;
  felt?: number;
  significance: number;
}

interface Wildfire extends NaturalEvent {
  brightness: number;         // Kelvin
  confidence: number;         // 0-100%
  frp: number;               // Fire Radiative Power (MW)
  satellite: string;
  daynight: 'D' | 'N';
}

interface Storm extends NaturalEvent {
  name: string;
  category: number;           // 1-5
  windSpeed: number;          // km/h
  pressure: number;           // millibars
  movementSpeed: number;
  movementDirection: number;
  forecast: StormPosition[];
}
```

---

## Backend Folder Structure

```
backend/src/
├── services/
│   ├── earthquake.service.ts
│   ├── wildfire.service.ts
│   ├── weather.service.ts
│   ├── storm.service.ts
│   └── naturalEvent.service.ts
├── controllers/
│   └── naturalEvents.controller.ts
├── types/
│   └── naturalEvent.types.ts
└── jobs/
    ├── earthquakeUpdateJob.ts
    ├── wildfireUpdateJob.ts
    └── weatherUpdateJob.ts
```

---

## Performance Optimizations

- Limit rendered events (top 500 earthquakes)
- Cluster wildfires when zoomed out
- Use billboard collections
- Lazy load historical data
- Cache API responses

---

## Testing Checklist

- [ ] Earthquakes from last 24h display
- [ ] Magnitude visualization correct
- [ ] Wildfires display with flame icons
- [ ] Clustering works when zoomed out
- [ ] Active storms display with tracks
- [ ] Info panels show correct details
- [ ] Filters work (magnitude, time, confidence)
- [ ] Layer toggles work
- [ ] Legend displayed
- [ ] Performance OK (1000+ events)
- [ ] No console errors

---

## Testing Areas

- **Earthquakes**: Check Ring of Fire (Pacific), California, Japan
- **Wildfires**: Check California, Australia, Amazon
- **Storms**: Check Atlantic (hurricane season), Pacific (typhoons)

---

## Success Criteria

- [ ] All APIs integrated
- [ ] Events display correctly
- [ ] Filters functional
- [ ] Info panels accurate
- [ ] Performance acceptable
- [ ] Clean, typed code

---

## Next Phase

Once complete, hand off to **Claude Opus 4.5 + GPT Codex 5.3** for Phase 6 (News & Conflicts) — complex clustering algorithms needed.
