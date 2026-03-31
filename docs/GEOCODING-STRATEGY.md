# Geocoding Strategy Design

## Overview

This document defines the geocoding system for converting location names mentioned in news articles into geographic coordinates. Since news data often includes only textual location references (e.g., "Kyiv, Ukraine"), we need a robust system to map these to lat/lon coordinates.

---

## Problem Statement

### The Challenge

```
NEWS ARTICLE:
┌─────────────────────────────────────────────────────────────────┐
│ "Explosion reported near central Kyiv early Tuesday morning..." │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │     GEOCODING NEEDED          │
              │                               │
              │   "Kyiv" → (50.4501, 30.5234) │
              └───────────────────────────────┘
                              │
                              ▼
                    📍 Marker on map
```

### Specific Challenges

| Challenge | Example | Solution Approach |
|-----------|---------|-------------------|
| Ambiguity | "Paris" (France or Texas?) | Context analysis, preference rules |
| Variations | "Kyiv" vs "Kiev" | Alias mapping |
| Partial names | "near the capital" | Entity extraction, inference |
| Compound locations | "border of Syria and Turkey" | Multiple coordinates |
| Non-standard | "30km east of Mariupol" | Offset calculation |
| Missing data | Article with no location | Classification as "unknown" |

---

## Geocoding Sources Evaluation

### Option 1: OpenStreetMap Nominatim (Recommended for Primary)

```
Endpoint: https://nominatim.openstreetmap.org/search

Pros:
✓ Free, open source
✓ Global coverage
✓ Detailed results (place type, bounding box)
✓ Supports structured queries

Cons:
✗ Rate limited (1 req/sec)
✗ Occasional inaccuracies
✗ No commercial use without self-hosting
```

**Query Example**:
```
GET /search?q=Kyiv,Ukraine&format=json&limit=1

Response:
{
  "lat": "50.4500336",
  "lon": "30.5241361",
  "display_name": "Kyiv, Ukraine",
  "type": "city",
  "importance": 0.876
}
```

### Option 2: GDELT Built-in Locations (Recommended for News)

```
GDELT provides pre-geocoded locations in its data:

Event fields:
- ActionGeo_Lat, ActionGeo_Long
- Actor1Geo_Lat, Actor1Geo_Long
- Actor2Geo_Lat, Actor2Geo_Long

Pros:
✓ Already geocoded
✓ No API calls needed
✓ Context-aware (geocoded in article context)

Cons:
✗ May be inaccurate
✗ Sometimes missing
✗ Only for GDELT data
```

### Option 3: Mapbox Geocoding (Recommended Fallback)

```
Endpoint: https://api.mapbox.com/geocoding/v5/mapbox.places/{query}.json

Pros:
✓ Generous free tier (100,000/month)
✓ Fast, reliable
✓ Good international coverage
✓ Fuzzy matching

Cons:
✗ Requires API key
✗ Paid beyond free tier
```

### Option 4: Google Geocoding API

```
Pros:
✓ Most accurate
✓ Best for ambiguous queries
✓ Excellent documentation

Cons:
✗ Paid (no free tier for new users)
✗ Expensive at scale
✗ Requires billing setup
```

---

## Recommended Architecture

### Tiered Geocoding Pipeline

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        GEOCODING PIPELINE                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  INPUT: Location string (e.g., "Kyiv, Ukraine")                         │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ TIER 1: Local Cache (Instant)                                      │ │
│  │ • Check database for exact match                                   │ │
│  │ • Check normalized form ("kyiv ukraine" → lookup)                  │ │
│  │ • 90%+ hit rate goal                                               │ │
│  └────────────────────────┬───────────────────────────────────────────┘ │
│                           │ MISS                                         │
│                           ▼                                              │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ TIER 2: GDELT Pre-Geocoded (if available)                          │ │
│  │ • Use ActionGeo_* fields from GDELT event                          │ │
│  │ • No API call needed                                               │ │
│  └────────────────────────┬───────────────────────────────────────────┘ │
│                           │ MISS                                         │
│                           ▼                                              │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ TIER 3: Nominatim API (Free, rate-limited)                         │ │
│  │ • Query OpenStreetMap                                              │ │
│  │ • 1 request/second limit                                           │ │
│  │ • Queue requests, process async                                    │ │
│  └────────────────────────┬───────────────────────────────────────────┘ │
│                           │ MISS                                         │
│                           ▼                                              │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ TIER 4: Mapbox Fallback (Paid, more accurate)                      │ │
│  │ • Use for difficult/ambiguous locations                            │ │
│  │ • 100k free requests/month                                         │ │
│  └────────────────────────┬───────────────────────────────────────────┘ │
│                           │ MISS                                         │
│                           ▼                                              │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ TIER 5: Manual Queue / Flag for Review                             │ │
│  │ • Log failed geocoding attempts                                    │ │
│  │ • Admin review queue                                               │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  OUTPUT: { lat, lon, confidence, source }                               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Cache Design

### Database Schema

```sql
CREATE TABLE geocode_cache (
    id SERIAL PRIMARY KEY,
    
    -- Input
    location_raw VARCHAR(500) NOT NULL,       -- Original string
    location_normalized VARCHAR(500) NOT NULL, -- Lowercase, trimmed
    country_hint VARCHAR(100),                 -- Context country if known
    
    -- Output
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    place_type VARCHAR(50),        -- city, country, region, etc.
    display_name VARCHAR(500),
    bounding_box JSONB,            -- For area coverage
    
    -- Metadata
    source VARCHAR(50),            -- nominatim, mapbox, manual
    confidence DECIMAL(3, 2),      -- 0.00 - 1.00
    hit_count INTEGER DEFAULT 1,   -- Usage tracking
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    last_used_at TIMESTAMP DEFAULT NOW(),
    
    -- Indexes
    UNIQUE(location_normalized, country_hint)
);

CREATE INDEX idx_geocode_normalized ON geocode_cache(location_normalized);
CREATE INDEX idx_geocode_country ON geocode_cache(country_hint);
```

### Normalization Rules

```javascript
function normalizeLocation(raw) {
    return raw
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ')           // Collapse whitespace
        .replace(/[.,;:'"]/g, '')       // Remove punctuation
        .normalize('NFD')               // Decompose accents
        .replace(/[\u0300-\u036f]/g, '') // Remove accents
        ;
}

// Examples:
// "Kyiv, Ukraine" → "kyiv ukraine"
// "GAZA STRIP" → "gaza strip"
// "São Paulo" → "sao paulo"
// "  New   York  " → "new york"
```

### Cache Lookup Algorithm

```
FUNCTION lookupCache(locationRaw, countryHint):
    normalized = normalizeLocation(locationRaw)
    
    // Exact match with country hint
    IF countryHint:
        result = DB.query(
            "SELECT * FROM geocode_cache 
             WHERE location_normalized = ? AND country_hint = ?",
            [normalized, countryHint]
        )
        IF result: RETURN result
    
    // Exact match without country
    result = DB.query(
        "SELECT * FROM geocode_cache 
         WHERE location_normalized = ? AND country_hint IS NULL",
        [normalized]
    )
    IF result: RETURN result
    
    // Partial match (for compound locations)
    result = DB.query(
        "SELECT * FROM geocode_cache 
         WHERE location_normalized LIKE ?
         ORDER BY hit_count DESC LIMIT 1",
        [`%${normalized}%`]
    )
    IF result AND result.confidence > 0.7: RETURN result
    
    RETURN null  // Cache miss
```

---

## Ambiguity Resolution

### Strategy 1: Country Context

Extract country from article context:

```javascript
function extractCountryContext(article) {
    // Check article metadata
    if (article.country) return article.country;
    
    // Check title and first paragraph for country mentions
    const text = `${article.title} ${article.excerpt}`;
    const countries = extractCountryMentions(text);
    
    if (countries.length === 1) {
        return countries[0];
    }
    
    // Multiple countries mentioned - check event actors
    if (article.actors) {
        const actorCountries = article.actors.map(a => a.country);
        const mostCommon = mode(actorCountries);
        if (mostCommon) return mostCommon;
    }
    
    return null;  // No clear context
}
```

### Strategy 2: Importance Ranking

When multiple results, prefer larger/more significant locations:

```javascript
const PLACE_TYPE_PRIORITY = {
    'country': 1,
    'state': 2,
    'city': 3,
    'town': 4,
    'village': 5,
    'hamlet': 6,
    'locality': 7
};

function selectBestResult(results) {
    return results.sort((a, b) => {
        // Prefer higher importance score
        if (a.importance !== b.importance) {
            return b.importance - a.importance;
        }
        
        // Prefer larger place types
        const priorityA = PLACE_TYPE_PRIORITY[a.type] || 10;
        const priorityB = PLACE_TYPE_PRIORITY[b.type] || 10;
        return priorityA - priorityB;
    })[0];
}
```

### Strategy 3: Common Aliases

Pre-map common location variations:

```javascript
const LOCATION_ALIASES = {
    // Ukraine
    'kiev': 'kyiv',
    'kharkov': 'kharkiv',
    'odessa': 'odesa',
    'lvov': 'lviv',
    
    // Middle East
    'gaza': 'gaza strip',
    'west bank': 'palestinian territories',
    
    // Common abbreviations
    'nyc': 'new york city',
    'la': 'los angeles',
    'dc': 'washington dc',
    
    // Transliterations
    'moskva': 'moscow',
    'beijing': 'peking'
};

function resolveAlias(location) {
    const normalized = location.toLowerCase().trim();
    return LOCATION_ALIASES[normalized] || normalized;
}
```

---

## Rate Limiting & Queue System

### Nominatim Rate Limiter

```javascript
class NominatimRateLimiter {
    constructor() {
        this.queue = [];
        this.lastRequestTime = 0;
        this.minInterval = 1100; // 1.1 seconds (safety margin)
        this.processing = false;
    }
    
    async geocode(location, countryHint) {
        return new Promise((resolve, reject) => {
            this.queue.push({ location, countryHint, resolve, reject });
            this.processQueue();
        });
    }
    
    async processQueue() {
        if (this.processing || this.queue.length === 0) return;
        
        this.processing = true;
        
        while (this.queue.length > 0) {
            const timeSinceLastRequest = Date.now() - this.lastRequestTime;
            
            if (timeSinceLastRequest < this.minInterval) {
                await sleep(this.minInterval - timeSinceLastRequest);
            }
            
            const { location, countryHint, resolve, reject } = this.queue.shift();
            
            try {
                const result = await this.doGeocode(location, countryHint);
                this.lastRequestTime = Date.now();
                resolve(result);
            } catch (error) {
                reject(error);
            }
        }
        
        this.processing = false;
    }
    
    async doGeocode(location, countryHint) {
        const params = new URLSearchParams({
            q: location,
            format: 'json',
            limit: 5,
            addressdetails: 1
        });
        
        if (countryHint) {
            params.set('countrycodes', countryHint.toLowerCase());
        }
        
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?${params}`,
            {
                headers: {
                    'User-Agent': 'OSINT-Globe/1.0 (contact@example.com)'
                }
            }
        );
        
        return response.json();
    }
}
```

### Batch Geocoding

For initial data loads, batch requests:

```javascript
async function batchGeocode(locations) {
    const results = new Map();
    const toGeocode = [];
    
    // Check cache first
    for (const loc of locations) {
        const cached = await lookupCache(loc);
        if (cached) {
            results.set(loc, cached);
        } else {
            toGeocode.push(loc);
        }
    }
    
    console.log(`Cache hit: ${results.size}/${locations.length}`);
    
    // Geocode remaining
    for (const loc of toGeocode) {
        try {
            const result = await rateLimiter.geocode(loc);
            if (result && result.length > 0) {
                const best = selectBestResult(result);
                await saveToCache(loc, best);
                results.set(loc, best);
            }
        } catch (error) {
            console.error(`Failed to geocode: ${loc}`, error);
        }
    }
    
    return results;
}
```

---

## Confidence Scoring

### Confidence Factors

```javascript
function calculateConfidence(result, query) {
    let confidence = 1.0;
    
    // Factor 1: Match quality
    const matchRatio = similarity(query, result.display_name);
    confidence *= matchRatio;
    
    // Factor 2: Place importance
    confidence *= Math.min(result.importance, 1.0);
    
    // Factor 3: Place type specificity
    if (result.type === 'city') confidence *= 0.95;
    if (result.type === 'country') confidence *= 0.85;
    if (result.type === 'hamlet') confidence *= 0.7;
    
    // Factor 4: Result count (multiple results = ambiguous)
    if (result.totalResults > 5) confidence *= 0.8;
    if (result.totalResults > 10) confidence *= 0.7;
    
    // Factor 5: Country match (if hint provided)
    if (query.countryHint && result.country !== query.countryHint) {
        confidence *= 0.6;
    }
    
    return Math.max(0, Math.min(1, confidence));
}
```

### Confidence Thresholds

| Confidence | Action |
|------------|--------|
| > 0.9 | Use directly |
| 0.7 - 0.9 | Use with caution |
| 0.5 - 0.7 | Flag for review |
| < 0.5 | Reject, try fallback |

---

## Special Cases

### 1. Compound Locations

"border of Syria and Turkey":

```javascript
function handleCompoundLocation(text) {
    // Detect compound patterns
    const borderMatch = text.match(/border of (.+) and (.+)/i);
    if (borderMatch) {
        const [_, country1, country2] = borderMatch;
        const coords1 = await geocode(country1);
        const coords2 = await geocode(country2);
        
        // Return midpoint
        return {
            lat: (coords1.lat + coords2.lat) / 2,
            lon: (coords1.lon + coords2.lon) / 2,
            type: 'compound',
            components: [country1, country2]
        };
    }
    
    return null;
}
```

### 2. Relative Locations

"30km east of Mariupol":

```javascript
function handleRelativeLocation(text) {
    const relativeMatch = text.match(/(\d+)\s*(km|miles?)\s*(north|south|east|west)\s*of\s*(.+)/i);
    
    if (relativeMatch) {
        const [_, distance, unit, direction, baseLocation] = relativeMatch;
        const base = await geocode(baseLocation);
        
        const km = unit.startsWith('mile') ? parseFloat(distance) * 1.609 : parseFloat(distance);
        
        // Calculate offset
        const offset = calculateOffset(base, km, direction);
        return offset;
    }
    
    return null;
}

function calculateOffset(base, kmDistance, direction) {
    const EARTH_RADIUS = 6371;
    const bearing = {
        'north': 0,
        'east': 90,
        'south': 180,
        'west': 270
    }[direction.toLowerCase()];
    
    const lat1 = toRadians(base.lat);
    const lon1 = toRadians(base.lon);
    const angularDist = kmDistance / EARTH_RADIUS;
    const bearingRad = toRadians(bearing);
    
    const lat2 = Math.asin(
        Math.sin(lat1) * Math.cos(angularDist) +
        Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearingRad)
    );
    
    const lon2 = lon1 + Math.atan2(
        Math.sin(bearingRad) * Math.sin(angularDist) * Math.cos(lat1),
        Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2)
    );
    
    return {
        lat: toDegrees(lat2),
        lon: toDegrees(lon2),
        type: 'relative',
        basedOn: base
    };
}
```

### 3. No Location

Articles without clear location:

```javascript
function classifyUnlocatableArticle(article) {
    // Check if it's a global/abstract news
    const globalKeywords = ['worldwide', 'global', 'international', 'across the world'];
    if (globalKeywords.some(kw => article.text.includes(kw))) {
        return { type: 'global', coordinates: null };
    }
    
    // Check if location is redacted/unknown
    const unknownPatterns = ['undisclosed location', 'unknown area'];
    if (unknownPatterns.some(p => article.text.includes(p))) {
        return { type: 'unknown', coordinates: null };
    }
    
    // Default: cannot geocode
    return { type: 'unlocatable', coordinates: null };
}
```

---

## Performance Metrics

### Target KPIs

| Metric | Target | Measurement |
|--------|--------|-------------|
| Cache hit rate | > 90% | Cached / Total queries |
| Geocode latency (cached) | < 10ms | Database lookup time |
| Geocode latency (API) | < 2s | Including rate limiting |
| Accuracy | > 95% | Correct country match |
| Confidence average | > 0.8 | Mean confidence score |

### Monitoring

```javascript
const geocodeMetrics = {
    cacheHits: 0,
    cacheMisses: 0,
    apiCalls: 0,
    apiErrors: 0,
    averageConfidence: 0,
    
    report() {
        const total = this.cacheHits + this.cacheMisses;
        const hitRate = total > 0 ? this.cacheHits / total : 0;
        
        console.log(`Geocoding Stats:
            Cache Hit Rate: ${(hitRate * 100).toFixed(1)}%
            API Calls: ${this.apiCalls}
            API Errors: ${this.apiErrors}
            Avg Confidence: ${this.averageConfidence.toFixed(2)}
        `);
    }
};
```

---

## Summary

### Recommended Implementation Order

1. **Phase 1**: Use GDELT built-in geocoding (ActionGeo_*)
2. **Phase 2**: Add cache layer for frequently seen locations
3. **Phase 3**: Implement Nominatim as primary external geocoder
4. **Phase 4**: Add Mapbox fallback for difficult cases
5. **Phase 5**: Build review queue for failed geocoding

### Key Design Decisions

1. **Multi-tier approach**: Cache → GDELT → Nominatim → Mapbox → Manual
2. **Aggressive caching**: 90%+ cache hit rate goal
3. **Rate limit compliance**: 1 req/sec for Nominatim
4. **Confidence scoring**: Quantify reliability of each geocode
5. **Alias mapping**: Handle location name variations
6. **Country context**: Use article context to disambiguate
