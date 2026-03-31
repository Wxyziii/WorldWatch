# Event Deduplication Strategy

## Overview

News events are often reported by multiple sources simultaneously. Without deduplication, the same event would appear multiple times on the map, distorting the actual situation. This document defines strategies for detecting and merging duplicate events.

---

## Problem Statement

### The Duplication Problem

```
SINGLE REAL-WORLD EVENT:
  "Explosion reported in central Kyiv"

MULTIPLE NEWS SOURCES:
┌─────────────────────────────────────────────────────────────────────┐
│                                                                      │
│  📰 Reuters: "Explosion rocks central Kyiv early Tuesday"           │
│     Location: Kyiv, Ukraine | Time: 2024-03-15 06:15 UTC            │
│                                                                      │
│  📰 AP News: "Blast heard in Kyiv city center"                      │
│     Location: Kyiv, Ukraine | Time: 2024-03-15 06:18 UTC            │
│                                                                      │
│  📰 BBC: "Reports of explosion in Ukrainian capital"                │
│     Location: Kyiv, Ukraine | Time: 2024-03-15 06:22 UTC            │
│                                                                      │
│  📰 Local News: "Вибух у центрі Києва"                              │
│     Location: Kyiv, Ukraine | Time: 2024-03-15 06:20 UTC            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘

WITHOUT DEDUPLICATION: 4 markers on map (misleading)
WITH DEDUPLICATION: 1 marker with 4 sources (accurate)
```

### Impact of Duplicates

| Issue | Effect |
|-------|--------|
| Cluttered map | Too many overlapping markers |
| Inflated counts | "100 events" might be 30 unique events |
| Distorted hotspots | Same event counted multiple times |
| Poor UX | User sees same story repeatedly |

---

## Deduplication Approach

### Multi-Factor Similarity Detection

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SIMILARITY DETECTION                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Event A vs Event B                                                  │
│                                                                      │
│  ┌────────────────┐   ┌────────────────┐   ┌────────────────┐      │
│  │    SPATIAL     │   │   TEMPORAL     │   │   TEXTUAL      │      │
│  │   SIMILARITY   │   │   SIMILARITY   │   │   SIMILARITY   │      │
│  ├────────────────┤   ├────────────────┤   ├────────────────┤      │
│  │ Distance < R   │   │ ΔTime < T      │   │ Title match    │      │
│  │ R = 10-50 km   │   │ T = 6-24 hours │   │ > 60% similar  │      │
│  │                │   │                │   │                │      │
│  │ Weight: 30%    │   │ Weight: 30%    │   │ Weight: 40%    │      │
│  └────────────────┘   └────────────────┘   └────────────────┘      │
│                              │                                       │
│                              ▼                                       │
│              ┌───────────────────────────────┐                      │
│              │   COMBINED SIMILARITY SCORE    │                      │
│              │                               │                       │
│              │   Score = Σ(weight × factor)  │                       │
│              │                               │                       │
│              │   If Score > 0.7 → DUPLICATE  │                       │
│              └───────────────────────────────┘                      │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Similarity Metrics

### 1. Spatial Similarity

Distance between event locations:

```javascript
function spatialSimilarity(eventA, eventB, maxDistanceKm = 50) {
    const distance = haversineDistance(
        eventA.lat, eventA.lon,
        eventB.lat, eventB.lon
    );
    
    if (distance > maxDistanceKm) {
        return 0;  // Too far apart
    }
    
    // Linear decay: 0km = 1.0, maxDistance = 0.0
    return 1 - (distance / maxDistanceKm);
}

function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    
    const a = 
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return R * c;
}
```

### 2. Temporal Similarity

Time difference between events:

```javascript
function temporalSimilarity(eventA, eventB, maxHours = 12) {
    const deltaMs = Math.abs(eventA.timestamp - eventB.timestamp);
    const deltaHours = deltaMs / (1000 * 60 * 60);
    
    if (deltaHours > maxHours) {
        return 0;  // Too far apart in time
    }
    
    // Exponential decay: same time = 1.0, maxHours = ~0.0
    return Math.exp(-deltaHours / (maxHours / 3));
}
```

### 3. Textual Similarity

Title/text comparison using multiple methods:

```javascript
function textualSimilarity(eventA, eventB) {
    const titleA = normalizeText(eventA.title);
    const titleB = normalizeText(eventB.title);
    
    // Method 1: Levenshtein distance (edit distance)
    const levenshtein = levenshteinSimilarity(titleA, titleB);
    
    // Method 2: Jaccard similarity (word overlap)
    const jaccard = jaccardSimilarity(titleA, titleB);
    
    // Method 3: Cosine similarity (TF-IDF or bag of words)
    const cosine = cosineSimilarity(titleA, titleB);
    
    // Combine methods
    return Math.max(levenshtein, jaccard, cosine);
}

function normalizeText(text) {
    return text
        .toLowerCase()
        .replace(/[^\w\s]/g, '')  // Remove punctuation
        .replace(/\s+/g, ' ')     // Normalize whitespace
        .trim();
}

function levenshteinSimilarity(a, b) {
    const distance = levenshteinDistance(a, b);
    const maxLength = Math.max(a.length, b.length);
    return 1 - (distance / maxLength);
}

function jaccardSimilarity(a, b) {
    const setA = new Set(a.split(' '));
    const setB = new Set(b.split(' '));
    
    const intersection = new Set([...setA].filter(x => setB.has(x)));
    const union = new Set([...setA, ...setB]);
    
    return intersection.size / union.size;
}
```

### Combined Similarity Score

```javascript
function calculateSimilarity(eventA, eventB) {
    const weights = {
        spatial: 0.30,
        temporal: 0.30,
        textual: 0.40
    };
    
    const scores = {
        spatial: spatialSimilarity(eventA, eventB),
        temporal: temporalSimilarity(eventA, eventB),
        textual: textualSimilarity(eventA, eventB)
    };
    
    // Weighted sum
    const combined = 
        weights.spatial * scores.spatial +
        weights.temporal * scores.temporal +
        weights.textual * scores.textual;
    
    return {
        combined,
        breakdown: scores,
        isDuplicate: combined > 0.7
    };
}
```

---

## Deduplication Algorithm

### Union-Find Based Clustering

```javascript
class DeduplicationEngine {
    constructor(config = {}) {
        this.threshold = config.threshold || 0.7;
        this.parent = new Map();  // Union-Find parent pointers
        this.rank = new Map();    // Union-Find rank
    }
    
    // Union-Find: Find with path compression
    find(eventId) {
        if (!this.parent.has(eventId)) {
            this.parent.set(eventId, eventId);
            this.rank.set(eventId, 0);
        }
        
        if (this.parent.get(eventId) !== eventId) {
            this.parent.set(eventId, this.find(this.parent.get(eventId)));
        }
        
        return this.parent.get(eventId);
    }
    
    // Union-Find: Union by rank
    union(eventIdA, eventIdB) {
        const rootA = this.find(eventIdA);
        const rootB = this.find(eventIdB);
        
        if (rootA === rootB) return;
        
        const rankA = this.rank.get(rootA);
        const rankB = this.rank.get(rootB);
        
        if (rankA < rankB) {
            this.parent.set(rootA, rootB);
        } else if (rankA > rankB) {
            this.parent.set(rootB, rootA);
        } else {
            this.parent.set(rootB, rootA);
            this.rank.set(rootA, rankA + 1);
        }
    }
    
    deduplicate(events) {
        // Compare all pairs (can be optimized with spatial indexing)
        for (let i = 0; i < events.length; i++) {
            for (let j = i + 1; j < events.length; j++) {
                const similarity = calculateSimilarity(events[i], events[j]);
                
                if (similarity.isDuplicate) {
                    this.union(events[i].id, events[j].id);
                }
            }
        }
        
        // Group events by their root
        const clusters = new Map();
        for (const event of events) {
            const root = this.find(event.id);
            if (!clusters.has(root)) {
                clusters.set(root, []);
            }
            clusters.get(root).push(event);
        }
        
        // Merge each cluster into a single event
        const deduped = [];
        for (const [_, clusterEvents] of clusters) {
            deduped.push(this.mergeEvents(clusterEvents));
        }
        
        return deduped;
    }
    
    mergeEvents(events) {
        if (events.length === 1) {
            return events[0];
        }
        
        // Sort by quality to pick the best primary event
        events.sort((a, b) => this.qualityScore(b) - this.qualityScore(a));
        
        const primary = events[0];
        const merged = {
            ...primary,
            duplicateOf: null,  // This is the canonical version
            sources: events.map(e => ({
                id: e.id,
                source: e.source,
                title: e.title,
                url: e.url
            })),
            duplicateCount: events.length,
            mergedFrom: events.map(e => e.id)
        };
        
        return merged;
    }
    
    qualityScore(event) {
        let score = 0;
        
        // Source reputation
        const sourceRanking = {
            'reuters': 100,
            'ap': 100,
            'afp': 95,
            'bbc': 90,
            'cnn': 85,
            'aljazeera': 85,
            // Add more sources...
        };
        score += sourceRanking[event.source?.toLowerCase()] || 50;
        
        // Has image
        if (event.imageUrl) score += 10;
        
        // Title length (longer often means more detail)
        score += Math.min(event.title.length / 10, 10);
        
        // Has full text
        if (event.text && event.text.length > 200) score += 20;
        
        // Recency
        const hoursAgo = (Date.now() - event.timestamp) / (1000 * 60 * 60);
        score += Math.max(0, 20 - hoursAgo);
        
        return score;
    }
}
```

---

## Optimized Deduplication

### Spatial Indexing for Efficiency

Avoid O(n²) comparisons:

```javascript
class OptimizedDeduplicator {
    constructor(config) {
        this.config = config;
        this.spatialIndex = new SpatialIndex(config.maxDistanceKm);
    }
    
    deduplicate(events) {
        // Build spatial index
        for (const event of events) {
            this.spatialIndex.insert(event);
        }
        
        const engine = new DeduplicationEngine(this.config);
        
        // For each event, only compare with nearby events
        for (const event of events) {
            const candidates = this.spatialIndex.queryRadius(
                event.lat, event.lon,
                this.config.maxDistanceKm
            );
            
            for (const candidate of candidates) {
                if (candidate.id === event.id) continue;
                
                // Quick temporal check before expensive text comparison
                const deltaHours = Math.abs(event.timestamp - candidate.timestamp) / (1000 * 60 * 60);
                if (deltaHours > this.config.maxHours) continue;
                
                const similarity = calculateSimilarity(event, candidate);
                if (similarity.isDuplicate) {
                    engine.union(event.id, candidate.id);
                }
            }
        }
        
        return engine.getClusters();
    }
}

// Simple grid-based spatial index
class SpatialIndex {
    constructor(cellSizeKm) {
        this.cellSize = cellSizeKm / 111; // Approximate degrees
        this.grid = new Map();
    }
    
    getCellKey(lat, lon) {
        const cellX = Math.floor(lon / this.cellSize);
        const cellY = Math.floor(lat / this.cellSize);
        return `${cellX},${cellY}`;
    }
    
    insert(event) {
        const key = this.getCellKey(event.lat, event.lon);
        if (!this.grid.has(key)) {
            this.grid.set(key, []);
        }
        this.grid.get(key).push(event);
    }
    
    queryRadius(lat, lon, radiusKm) {
        const results = [];
        const cellRadius = Math.ceil(radiusKm / 111 / this.cellSize);
        
        const centerX = Math.floor(lon / this.cellSize);
        const centerY = Math.floor(lat / this.cellSize);
        
        for (let dx = -cellRadius; dx <= cellRadius; dx++) {
            for (let dy = -cellRadius; dy <= cellRadius; dy++) {
                const key = `${centerX + dx},${centerY + dy}`;
                if (this.grid.has(key)) {
                    results.push(...this.grid.get(key));
                }
            }
        }
        
        return results;
    }
}
```

---

## Quality Ranking

### Source Hierarchy

```javascript
const SOURCE_TIERS = {
    tier1: {  // Major wire services
        sources: ['reuters', 'ap', 'afp', 'ria', 'xinhua'],
        score: 100
    },
    tier2: {  // Major international news
        sources: ['bbc', 'cnn', 'aljazeera', 'france24', 'dw'],
        score: 85
    },
    tier3: {  // National news
        sources: ['nytimes', 'washingtonpost', 'guardian', 'lemonde'],
        score: 75
    },
    tier4: {  // Regional/local news
        sources: [],  // Many sources
        score: 60
    },
    tier5: {  // Social media, blogs
        sources: ['twitter', 'facebook', 'telegram'],
        score: 40
    }
};

function getSourceTier(sourceName) {
    const normalized = sourceName.toLowerCase().replace(/[^a-z]/g, '');
    
    for (const [tierName, tierData] of Object.entries(SOURCE_TIERS)) {
        if (tierData.sources.includes(normalized)) {
            return tierData.score;
        }
    }
    
    return SOURCE_TIERS.tier4.score;  // Default
}
```

### Quality Score Breakdown

```
┌─────────────────────────────────────────────────────────────────────┐
│                      QUALITY SCORE FACTORS                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  FACTOR                    WEIGHT    SCORING                        │
│  ─────────────────────────────────────────────────────────────────  │
│                                                                      │
│  Source Reputation         40%       Tier 1-5 (40-100 pts)          │
│                                                                      │
│  Content Richness          25%       • Full text: +10                │
│                                       • Image: +8                    │
│                                       • Video: +5                    │
│                                       • Title length: +0-2          │
│                                                                      │
│  Freshness                 20%       exp(-hours/12) × 20            │
│                                                                      │
│  Verification              15%       • Verified source: +10          │
│                                       • Multiple confirmations: +5   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Merged Event Structure

### Output Format

```typescript
interface MergedEvent {
    // Primary event data (from highest quality source)
    id: string;              // New unique ID for merged event
    primarySourceId: string; // ID of the highest quality source
    
    // Location (averaged or from primary)
    lat: number;
    lon: number;
    location: string;
    
    // Time (earliest detection)
    timestamp: number;
    
    // Content (from primary source)
    title: string;
    description: string;
    imageUrl?: string;
    
    // Aggregated data
    sources: SourceInfo[];
    duplicateCount: number;
    
    // Metadata
    mergedAt: number;
    qualityScore: number;
    confidence: number;
}

interface SourceInfo {
    id: string;
    name: string;
    url: string;
    title: string;
    timestamp: number;
    qualityScore: number;
}
```

---

## Incremental Deduplication

For real-time event streams:

```javascript
class IncrementalDeduplicator {
    constructor(config) {
        this.config = config;
        this.recentEvents = [];       // Sliding window of recent events
        this.windowMs = config.windowHours * 60 * 60 * 1000;
        this.mergedEvents = new Map(); // id -> MergedEvent
    }
    
    processNewEvent(event) {
        // Clean old events from window
        const cutoff = Date.now() - this.windowMs;
        this.recentEvents = this.recentEvents.filter(e => e.timestamp > cutoff);
        
        // Check for duplicates in recent window
        let bestMatch = null;
        let bestSimilarity = 0;
        
        for (const recent of this.recentEvents) {
            const similarity = calculateSimilarity(event, recent);
            if (similarity.isDuplicate && similarity.combined > bestSimilarity) {
                bestMatch = recent;
                bestSimilarity = similarity.combined;
            }
        }
        
        if (bestMatch) {
            // Merge with existing event
            this.mergeToDuplicate(event, bestMatch);
            return { isDuplicate: true, mergedInto: bestMatch.id };
        } else {
            // New unique event
            this.recentEvents.push(event);
            this.mergedEvents.set(event.id, this.createMergedEvent(event));
            return { isDuplicate: false, eventId: event.id };
        }
    }
    
    mergeToDuplicate(newEvent, existingEvent) {
        const merged = this.mergedEvents.get(existingEvent.id);
        
        // Add source
        merged.sources.push({
            id: newEvent.id,
            name: newEvent.source,
            url: newEvent.url,
            title: newEvent.title,
            timestamp: newEvent.timestamp,
            qualityScore: this.calculateQuality(newEvent)
        });
        
        merged.duplicateCount++;
        
        // Update primary if new event is higher quality
        if (this.calculateQuality(newEvent) > merged.qualityScore) {
            merged.title = newEvent.title;
            merged.description = newEvent.description;
            merged.imageUrl = newEvent.imageUrl || merged.imageUrl;
            merged.qualityScore = this.calculateQuality(newEvent);
        }
        
        // Use earliest timestamp
        merged.timestamp = Math.min(merged.timestamp, newEvent.timestamp);
    }
}
```

---

## Configuration

### Default Settings

```javascript
const DEDUP_CONFIG = {
    // Similarity thresholds
    duplicateThreshold: 0.7,
    
    // Spatial settings
    maxDistanceKm: 50,        // Events must be within 50km
    
    // Temporal settings
    maxHours: 12,             // Events must be within 12 hours
    
    // Textual settings
    minTitleSimilarity: 0.5,  // Minimum title similarity
    
    // Weights
    weights: {
        spatial: 0.30,
        temporal: 0.30,
        textual: 0.40
    },
    
    // Incremental processing
    windowHours: 24,          // Look back 24 hours for duplicates
    
    // Quality scoring
    sourceWeights: {
        tier1: 1.0,
        tier2: 0.85,
        tier3: 0.70,
        tier4: 0.55,
        tier5: 0.40
    }
};
```

---

## Performance Targets

| Metric | Target |
|--------|--------|
| Batch dedup (1000 events) | < 500ms |
| Incremental (1 event) | < 10ms |
| Memory per event | < 1KB |
| False positive rate | < 5% |
| False negative rate | < 10% |

---

## Summary

### Deduplication Pipeline

```
┌──────────────────┐
│   New Events     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Spatial Filter  │  (Only compare events within 50km)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Temporal Filter  │  (Only compare events within 12 hours)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Textual Compare  │  (Levenshtein, Jaccard, Cosine)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Combined Score   │  (Weighted sum > 0.7 = duplicate)
└────────┬─────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌───────┐ ┌──────────┐
│ Unique│ │Duplicate │
│ Event │ │  → Merge │
└───────┘ └──────────┘
```

### Key Design Decisions

1. **Multi-factor similarity**: Spatial + Temporal + Textual
2. **Union-Find clustering**: Efficient grouping of duplicates
3. **Quality-based merging**: Keep best source as primary
4. **Spatial indexing**: O(n log n) instead of O(n²)
5. **Incremental processing**: Real-time duplicate detection
