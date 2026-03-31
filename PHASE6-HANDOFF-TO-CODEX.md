# PHASE 6 — Handoff to Codex

## Summary

This document summarizes the news & conflicts clustering design completed in Phase 6A (Opus). It provides everything Codex needs for API integration and implementation in Phase 6B.

---

## Documentation Created

| Document | Description | Key Topics |
|----------|-------------|------------|
| `docs/EVENT-CLUSTERING.md` | Spatial clustering algorithm | Grid + merge approach, zoom-adaptive |
| `docs/GEOCODING-STRATEGY.md` | Location name to coordinates | Multi-tier caching, Nominatim API |
| `docs/HOTSPOT-DETECTION.md` | High-activity zone detection | Density analysis, severity scoring |
| `docs/SENTIMENT-ANALYSIS.md` | Article tone analysis | GDELT tone, color coding |
| `docs/TIMELINE-DESIGN.md` | Event timeline feature | Playback, scrubbing, filtering |
| `docs/DEDUPLICATION.md` | Duplicate event handling | Similarity detection, merging |

---

## Algorithm Summaries

### 1. Event Clustering: Hierarchical Grid + Merge

**Algorithm**: O(n) grid-based clustering with adjacent cell merging

```
1. Partition events into grid cells (size based on zoom)
2. Count events per cell
3. Merge adjacent dense cells
4. Create cluster markers with event counts
```

**Configuration**:
```javascript
const CLUSTER_CONFIG = {
    MIN_CLUSTER_SIZE: 3,
    ZOOM_CELL_SIZES: {
        3: 5,      // degrees at zoom 3
        5: 1,
        8: 0.1,
        11: 0.01,
        15: 0      // no clustering
    }
};
```

### 2. Geocoding: Multi-Tier Caching

**Pipeline**:
```
1. Check cache (90%+ hit rate target)
2. Use GDELT ActionGeo_* if available
3. Query Nominatim (1 req/sec limit)
4. Fallback to Mapbox
5. Flag for manual review
```

**Cache Schema**:
```sql
CREATE TABLE geocode_cache (
    location_normalized VARCHAR(500) PRIMARY KEY,
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    source VARCHAR(50),
    confidence DECIMAL(3, 2)
);
```

### 3. Hotspot Detection: Grid Density + Temporal Decay

**Formula**:
```
severity = Σ(event_importance × temporal_weight)

temporal_weight = exp(-days_old × ln(2) / 7)  // 7-day half-life

Severity Levels:
  Critical: score ≥ 80 (500+ events/month)
  High:     score ≥ 60 (100-500 events/month)
  Medium:   score ≥ 40 (30-100 events/month)
  Low:      score ≥ 20 (10-30 events/month)
```

### 4. Sentiment: GDELT Tone Normalization

**Formula**:
```
normalized_score = GDELT_Tone / 10  (clamped to [-1, +1])

Classification:
  score ≤ -0.5  →  Very Negative (red)
  score ≤ -0.2  →  Negative (orange)
  score ≤ +0.2  →  Neutral (gray)
  score ≤ +0.5  →  Positive (green)
  score > +0.5  →  Very Positive (dark green)
```

### 5. Timeline: Playback System

**Components**:
- Playback controls (play/pause, speed, step)
- Scrubber (drag to seek)
- Date range selector
- Event histogram

**Playback Speed**:
```
At 1x speed: 1 second real time = 1 hour simulated
At 10x speed: 1 second real time = 10 hours simulated
```

### 6. Deduplication: Multi-Factor Similarity

**Formula**:
```
similarity = 0.30 × spatial + 0.30 × temporal + 0.40 × textual

spatial = 1 - (distance_km / 50)     // 0 if > 50km
temporal = exp(-hours / 4)            // decay over 12 hours
textual = max(levenshtein, jaccard)  // title comparison

If similarity > 0.7 → DUPLICATE
```

---

## Data Sources

### GDELT (Primary News Source)

```
GDELT 2.0 GKG Endpoint:
http://data.gdeltproject.org/gdeltv2/lastupdate.txt

Fields to extract:
- GKGRECORDID
- DATE (YYYYMMDDHHMMSS)
- SourceCommonName
- DocumentIdentifier (URL)
- V2Tone (sentiment)
- V2Themes (topics)
- V2Locations (geocoded locations)
- ActionGeo_Lat, ActionGeo_Long
```

### CelesTrak (Satellite Data)
Already documented in Phase 4.

---

## Data Structures

### Event Record

```typescript
interface NewsEvent {
    id: string;
    
    // Location
    lat: number;
    lon: number;
    location: string;
    geocodeConfidence: number;
    
    // Time
    timestamp: number;
    
    // Content
    title: string;
    description?: string;
    url: string;
    source: string;
    imageUrl?: string;
    
    // Analysis
    sentiment: number;        // -1 to +1
    sentimentLevel: string;   // 'very_negative' to 'very_positive'
    categories: string[];
    importance: number;       // 1-10
    
    // Deduplication
    duplicateOf?: string;     // ID of canonical event
    sources?: SourceInfo[];   // If this is canonical, list of duplicates
    duplicateCount?: number;
}

interface Hotspot {
    id: string;
    centroid: { lat: number; lon: number };
    radius: number;
    eventCount: number;
    severity: 'low' | 'medium' | 'high' | 'critical';
    severityScore: number;
    trend: 'increasing' | 'stable' | 'decreasing';
    topCategories: string[];
}

interface Cluster {
    id: string;
    centroid: { lat: number; lon: number };
    events: string[];  // Event IDs
    count: number;
    bounds: BoundingBox;
}
```

---

## API Integration Notes

### GDELT Fetching

```javascript
// Fetch latest GDELT data
async function fetchGDELT() {
    // Get latest file list
    const updateList = await fetch('http://data.gdeltproject.org/gdeltv2/lastupdate.txt');
    const lines = await updateList.text();
    
    // Parse to get GKG file URL
    const gkgLine = lines.split('\n').find(l => l.includes('.gkg.csv'));
    const gkgUrl = gkgLine.split(' ')[2];
    
    // Download and parse CSV
    const gkgData = await fetch(gkgUrl);
    // Parse CSV...
}
```

### Nominatim Rate Limiting

```javascript
class NominatimClient {
    constructor() {
        this.lastRequest = 0;
        this.minInterval = 1100; // 1.1 seconds
    }
    
    async geocode(location) {
        // Wait for rate limit
        const now = Date.now();
        const wait = this.minInterval - (now - this.lastRequest);
        if (wait > 0) await sleep(wait);
        
        this.lastRequest = Date.now();
        
        return fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json`,
            { headers: { 'User-Agent': 'OSINT-Globe/1.0' } }
        );
    }
}
```

---

## Performance Targets

| Operation | Target | Maximum |
|-----------|--------|---------|
| Clustering (5000 events) | < 100ms | < 200ms |
| Hotspot detection | < 200ms | < 500ms |
| Geocode (cached) | < 10ms | < 50ms |
| Geocode (API) | < 2s | < 5s |
| Deduplication (1000 events) | < 500ms | < 1s |
| Timeline scrub | < 50ms | < 100ms |

---

## Implementation Priority

### Phase 6B-1: Core Data Pipeline
1. GDELT data fetching
2. Event parsing and normalization
3. Geocode cache implementation
4. Basic event storage

### Phase 6B-2: Analysis Features
1. Clustering algorithm
2. Hotspot detection
3. Sentiment extraction (GDELT tone)
4. Deduplication

### Phase 6B-3: UI Components
1. Event markers on globe
2. Cluster markers
3. Hotspot visualization (polygons or heatmap)
4. Sentiment color coding

### Phase 6B-4: Timeline
1. Timeline UI component
2. Playback controls
3. Date range filtering
4. Event histogram

---

## Testing Scenarios

### Clustering Tests
1. **Dense cluster**: 100 events in 10km area → should cluster
2. **Sparse events**: 10 events across 1000km → no clustering
3. **Zoom change**: Clusters should split/merge on zoom

### Hotspot Tests
1. **Known hotspot**: Ukraine, Gaza should be detected as critical
2. **Quiet region**: Antarctica should have no hotspots
3. **Emerging hotspot**: New activity should be detected

### Deduplication Tests
1. **Same event, different sources**: Should merge
2. **Same location, different events**: Should NOT merge
3. **Similar but different**: Edge case handling

### Timeline Tests
1. **Play/pause**: Events should appear/disappear correctly
2. **Seek**: Scrubbing should update instantly
3. **Speed change**: Playback should respect speed setting

---

## Error Handling

### GDELT Unavailable
```javascript
async function fetchWithFallback() {
    try {
        return await fetchGDELT();
    } catch (error) {
        console.warn('GDELT fetch failed, using cached data');
        return loadCachedEvents();
    }
}
```

### Geocoding Failures
```javascript
function handleGeocodingError(location, error) {
    // Log for debugging
    console.error(`Geocoding failed for: ${location}`, error);
    
    // Return null location, event will be filtered out
    return {
        lat: null,
        lon: null,
        geocodeError: error.message
    };
}
```

---

## Database Schema (Recommended)

```sql
-- Events table
CREATE TABLE events (
    id VARCHAR(100) PRIMARY KEY,
    lat DECIMAL(10, 7),
    lon DECIMAL(10, 7),
    timestamp BIGINT,
    title TEXT,
    source VARCHAR(255),
    url TEXT,
    sentiment DECIMAL(4, 3),
    importance INTEGER,
    duplicate_of VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_events_timestamp ON events(timestamp);
CREATE INDEX idx_events_location ON events(lat, lon);

-- Geocode cache
CREATE TABLE geocode_cache (
    location_normalized VARCHAR(500) PRIMARY KEY,
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    place_type VARCHAR(50),
    source VARCHAR(50),
    confidence DECIMAL(3, 2),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Hotspots (computed daily)
CREATE TABLE hotspots (
    id SERIAL PRIMARY KEY,
    lat DECIMAL(10, 7),
    lon DECIMAL(10, 7),
    radius_km INTEGER,
    event_count INTEGER,
    severity VARCHAR(20),
    severity_score INTEGER,
    computed_at TIMESTAMP DEFAULT NOW()
);
```

---

## Key Libraries

| Purpose | Library | Notes |
|---------|---------|-------|
| Spatial calculations | `@turf/turf` | Distance, bearing, etc. |
| Text similarity | `string-similarity` | Levenshtein, Dice |
| CSV parsing | `papaparse` | For GDELT data |
| Date handling | `date-fns` | Timeline calculations |
| Sentiment | Built-in GDELT | Or `sentiment` npm |

---

## Success Criteria

- [ ] GDELT data loading and parsing
- [ ] Events displayed on globe with clustering
- [ ] Hotspots detected and visualized
- [ ] Sentiment color coding working
- [ ] Timeline playback functional
- [ ] Deduplication reducing noise
- [ ] Performance targets met
- [ ] Error handling graceful

---

## Next Phase

After Phase 6B implementation, proceed to **Phase 7** for data pipeline optimization and caching strategies.

---

*Documentation completed by Claude Opus 4.5 — Phase 6A*
*Ready for implementation by GPT Codex — Phase 6B*
