# PHASE 6B — News & Conflicts API Integration (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing news and conflict event APIs and the clustering algorithms designed by Opus.

**⚠️ CRITICAL**: Read Phase 6A documentation BEFORE starting. Implement Opus's algorithms.

---

## Prerequisites

**MUST READ**:
1. `docs/EVENT-CLUSTERING.md`
2. `docs/GEOCODING-STRATEGY.md`
3. `docs/HOTSPOT-DETECTION.md`
4. `docs/SENTIMENT-ANALYSIS.md`
5. `docs/TIMELINE-DESIGN.md`
6. `docs/DEDUPLICATION.md`
7. `PHASE6-HANDOFF-TO-CODEX.md`

---

## Your Responsibilities

### PART A: Backend Services

#### 1. NewsAPI Integration (`src/services/news.service.ts`)
**Your task**: Build NewsAPI client

```typescript
class NewsService {
  async fetchNews(options: NewsOptions): Promise<NewsArticle[]>
  async geocodeLocation(location: string): Promise<Coordinates | null>
  extractLocation(article: NewsArticle): string | null
  async saveNews(event: NewsEvent): Promise<void>
  async getNewsByTimeRange(start: number, end: number): Promise<NewsEvent[]>
}
```

**NewsAPI**:
```
https://newsapi.org/v2/top-headlines?country=us&apiKey={API_KEY}
https://newsapi.org/v2/everything?q=conflict&apiKey={API_KEY}
```

Register at: https://newsapi.org/

#### 2. GDELT Integration (`src/services/gdelt.service.ts`)
**Your task**: Build GDELT API client

```typescript
class GDELTService {
  async fetchEvents(options: GDELTOptions): Promise<GDELTEvent[]>
  parseGDELTData(csv: string): GDELTEvent[]
  filterByCategory(events: GDELTEvent[], categories: string[]): GDELTEvent[]
  calculateSignificance(event: GDELTEvent): number
}
```

**GDELT API**:
```
http://api.gdeltproject.org/api/v2/doc/doc?query={query}&mode=artlist&format=json
```

**Features**:
- Parse GDELT JSON response
- Extract locations (lat/lon provided)
- Extract tone (sentiment score)
- Filter by themes

#### 3. ACLED Integration (`src/services/acled.service.ts`)
**Your task**: Build ACLED conflict data client

```typescript
class ACLEDService {
  async fetchConflictEvents(options: ACLEDOptions): Promise<ConflictEvent[]>
  parseACLEDData(data: any): ConflictEvent[]
  filterByEventType(events: ConflictEvent[], types: ConflictEventType[]): ConflictEvent[]
  getHotspots(): HotspotRegion[]
}
```

**ACLED API**:
```
https://api.acleddata.com/acled/read?key={API_KEY}&email={EMAIL}&limit=50
```

Register at: https://acleddata.com/

#### 4. Geocoding Service (`src/services/geocoding.service.ts`)
**Your task**: Implement geocoding with caching

```typescript
class GeocodingService {
  private cache: Map<string, Coordinates>
  
  async geocode(location: string): Promise<Coordinates | null> {
    // 1. Check cache
    if (this.cache.has(location)) {
      return this.cache.get(location);
    }
    
    // 2. Call Nominatim API
    const result = await this.callNominatimAPI(location);
    
    // 3. Cache result
    if (result) {
      this.cache.set(location, result);
      await this.saveCacheToDatabase(location, result);
    }
    
    return result;
  }
  
  async reverseGeocode(lat: number, lon: number): Promise<string>
  
  private async callNominatimAPI(location: string): Promise<Coordinates | null>
}
```

**Nominatim API**:
```
https://nominatim.openstreetmap.org/search?q={location}&format=json
```

**Rate limiting**: 1 request/second

#### 5. Clustering Service (`src/services/clustering.service.ts`)
**Your task**: Implement clustering algorithm from Opus's design

```typescript
class ClusteringService {
  cluster(events: NewsEvent[], zoomLevel: number): EventCluster[] {
    // Implement algorithm from docs/EVENT-CLUSTERING.md
    const radius = this.getRadiusForZoom(zoomLevel);
    
    // Use chosen algorithm (grid-based or DBSCAN)
    return this.performClustering(events, radius);
  }
  
  private getRadiusForZoom(zoom: number): number {
    if (zoom < 5) return 200; // World view
    if (zoom < 8) return 50;  // Country
    if (zoom < 12) return 10; // City
    return 0; // No clustering
  }
  
  private performClustering(events: NewsEvent[], radius: number): EventCluster[]
}
```

#### 6. Hotspot Service (`src/services/hotspot.service.ts`)
**Your task**: Implement hotspot detection from Opus's design

```typescript
class HotspotService {
  calculateHotspots(events: ConflictEvent[]): HotspotRegion[] {
    // Implement algorithm from docs/HOTSPOT-DETECTION.md
    
    // 1. Calculate spatial density
    // 2. Apply temporal weighting
    // 3. Calculate severity scores
    // 4. Classify hotspots
    
    return hotspots;
  }
  
  private calculateDensity(point: Position, events: ConflictEvent[], radius: number): number
  private applytemporal Weighting(events: ConflictEvent[]): ConflictEvent[]
  private classifySeverity(count: number, weight: number): HotspotSeverity
}
```

#### 7. Database Models (PostgreSQL)
**Your task**: Create news_events table

```sql
CREATE TABLE news_events (
  id VARCHAR(255) PRIMARY KEY,
  type VARCHAR(50) NOT NULL,
  category VARCHAR(50),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  location_point GEOGRAPHY(POINT, 4326) NOT NULL,
  location_name VARCHAR(255),
  country VARCHAR(100),
  source VARCHAR(255),
  author VARCHAR(255),
  url TEXT,
  image_url TEXT,
  published_at TIMESTAMP NOT NULL,
  sentiment FLOAT,
  relevance_score FLOAT,
  tags TEXT[],
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_news_events_location ON news_events USING GIST(location_point);
CREATE INDEX idx_news_events_published ON news_events(published_at DESC);
CREATE INDEX idx_news_events_type ON news_events(type);
```

#### 8. Update Jobs
```typescript
// Update news every 30 minutes
cron.schedule('*/30 * * * *', async () => {
  await newsService.updateTopHeadlines();
});

// Update GDELT events every hour
cron.schedule('0 * * * *', async () => {
  await gdeltService.updateEvents();
});

// Update ACLED data daily
cron.schedule('0 2 * * *', async () => {
  await acledService.updateConflictData();
});
```

#### 9. REST Endpoints
```
GET  /api/news                      # Recent news events
GET  /api/news/:id                  # Specific event
GET  /api/news/bounds               # Events in bounds
POST /api/news/filter               # Filter events
GET  /api/conflicts                 # Conflict events
GET  /api/conflicts/hotspots        # Hotspot regions
POST /api/news/search               # Search by keywords
GET  /api/news/timeline/:days       # Events over period
```

---

### PART B: Frontend Implementation

#### 1. News Layer (`src/components/Layers/NewsLayer.tsx`)
**Your task**: Render news event markers

**Features**:
- Icons by event type:
  - News: 📰
  - Conflict: ⚔️
  - Protest: ✊
  - Political: 🏛️
  - Disaster: 🌪️
  - Terrorism: ⚠️
- Color by sentiment (green/gray/red)
- Size by relevance score
- Clustering when zoomed out
- Click → info panel

#### 2. Conflict Layer (`src/components/Layers/ConflictLayer.tsx`)
**Your task**: Render ACLED conflict events

Similar to news layer but:
- Different icon set
- Show fatality data
- Show involved actors
- Higher severity visualization

#### 3. Hotspot Layer (`src/components/Layers/HotspotLayer.tsx`)
**Your task**: Render conflict hotspots as heatmap

- Use Cesium heatmap entity
- Color gradient: green → yellow → red
- Intensity by severity
- Toggle on/off
- Click hotspot → show events in area

#### 4. Clustering Component
**Your task**: Implement cluster markers

```typescript
// Cluster marker displays count
interface ClusterMarker {
  position: [number, number];
  count: number;
  events: NewsEvent[];
}

// On click, expand cluster or zoom in
```

#### 5. Timeline Component (`src/components/Timeline/EventTimeline.tsx`)
**Your task**: Build interactive timeline

**Features**:
- Horizontal time slider
- Date range selection
- Event count per day
- Play/pause animation
- Speed controls
- Jump to date

**Implementation**:
```typescript
const EventTimeline = () => {
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  
  useEffect(() => {
    if (isPlaying) {
      const interval = setInterval(() => {
        setCurrentTime(t => t + (1000 * 60 * 60 * speed)); // speed hours
      }, 1000);
      
      return () => clearInterval(interval);
    }
  }, [isPlaying, speed]);
  
  // Filter events based on currentTime
  // Render timeline UI
};
```

#### 6. News Event Store (`src/stores/useNewsEventStore.ts`)
**Your task**: State management

```typescript
interface NewsEventStore {
  events: Map<string, NewsEvent>;
  clusters: EventCluster[];
  setEvents: (events: NewsEvent[]) => void;
  addEvent: (event: NewsEvent) => void;
  removeEvent: (id: string) => void;
  getEventsByTimeRange: (start: number, end: number) => NewsEvent[];
  filters: NewsEventFilters;
  setFilters: (filters: NewsEventFilters) => void;
  clusteredEvents: EventCluster[];
  updateClusters: (zoomLevel: number) => void;
}
```

#### 7. Search Feature
**Your task**: Implement news search

- Search bar in top panel
- Search by: keywords, location, source
- Highlight matching events
- Filter by date range
- Show result count

#### 8. Event Info Panel
**Your task**: Display full event details

```
[Title]
[Image if available]

Location: [location_name], [country]
Source: [source]
Published: [time_ago]
Category: [category]
Type: [type]

[Description]

Sentiment: [sentiment_indicator]
Relevance: [relevance_score]/100

[Read Full Article] → [url]
```

For conflict events:
```
Event Type: [eventType]
Involved Parties: [actors]
Fatalities: [fatalities]
Notes: [notes]
```

#### 9. Filters
**Your task**: Comprehensive filtering

```typescript
interface NewsEventFilters {
  eventTypes: NewsEventType[];
  categories: NewsCategory[];
  countries: string[];
  sources: string[];
  sentimentRange: [number, number];
  relevanceMin: number;
  timeRange: [number, number];
  searchQuery: string;
}
```

---

## Data Types

```typescript
interface NewsEvent {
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
  sentiment?: number;         // -1 to 1
  relevanceScore?: number;    // 0-100
  tags: string[];
  createdAt: number;
}

interface EventCluster {
  id: string;
  center: [number, number];
  events: NewsEvent[];
  count: number;
}

interface HotspotRegion {
  name: string;
  bounds: BoundingBox;
  eventCount: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
}
```

---

## Performance Optimizations

- Limit displayed events (1000 most recent)
- Use PostGIS spatial indexing
- Viewport culling
- Lazy load on pan/zoom
- Cache geocoding results
- Web Worker for clustering

---

## Testing Checklist

- [ ] News events from last 24h display
- [ ] Conflict events from ACLED display
- [ ] Correct icons and colors
- [ ] Info panel shows details
- [ ] Clustering works when zoomed out
- [ ] Timeline filters by date
- [ ] Search finds events
- [ ] Filters work
- [ ] Hotspots display
- [ ] Performance OK (5000+ events)
- [ ] No console errors

---

## Testing Areas

- **Conflict zones**: Ukraine, Gaza, Yemen, Sudan
- **Protests**: Major cities worldwide
- **Political events**: Capital cities

---

## Success Criteria

- [ ] All APIs integrated
- [ ] Events display correctly
- [ ] Clustering functional
- [ ] Timeline works
- [ ] Search and filters work
- [ ] Performance acceptable
- [ ] Clean, typed code

---

## Next Phase

Hand off to **Claude Sonnet 4.5 + GPT Codex 5.3** for Phase 7 (Infrastructure Layers).
