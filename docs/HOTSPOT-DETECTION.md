# Hotspot Detection Algorithm Design

## Overview

Hotspot detection identifies geographic areas with unusually high concentrations of events (news, conflicts, incidents). This enables the system to highlight active conflict zones, emerging crises, and areas of significant news activity.

---

## Hotspot Definition

### What is a Hotspot?

```
NORMAL ACTIVITY:              HOTSPOT:
    •   •                         • •
        •  •                     •••••
  •        •                    •••••••
    •  •                        •••••••
       •    •                    •••••
                                  • •
                                   
Events scattered randomly        Dense concentration of events
No significant pattern           Indicates significant activity
```

### Hotspot Characteristics

| Property | Description | Threshold |
|----------|-------------|-----------|
| Spatial density | Events per unit area | > 5 events/100km² |
| Temporal clustering | Events within time window | > 10 events/week |
| Persistence | Duration of elevated activity | > 3 days |
| Growth rate | Acceleration of events | > 50% increase week-over-week |

---

## Input/Output Specification

### Input

```typescript
interface HotspotInput {
    events: GeoEvent[];
    config: HotspotConfig;
}

interface GeoEvent {
    id: string;
    lat: number;
    lon: number;
    timestamp: number;        // Unix timestamp
    type: EventType;          // 'conflict' | 'news' | 'incident'
    importance: number;       // 1-10 scale
    category?: string;        // 'military', 'political', 'disaster', etc.
}

interface HotspotConfig {
    radiusKm: number;         // Search radius (default: 100km)
    minEvents: number;        // Minimum events to qualify (default: 5)
    timeWindowDays: number;   // Time window for analysis (default: 30)
    decayHalfLifeDays: number; // Temporal decay parameter (default: 7)
}
```

### Output

```typescript
interface Hotspot {
    id: string;
    centroid: { lat: number; lon: number };
    radius: number;           // Effective radius in km
    eventCount: number;
    weightedCount: number;    // With temporal decay
    severity: HotspotSeverity;
    severityScore: number;    // 0-100
    trend: 'increasing' | 'stable' | 'decreasing';
    topCategories: string[];  // Most common event types
    bounds: BoundingBox;
    events: string[];         // Event IDs in hotspot
    peakDate: Date;           // Date of highest activity
    description?: string;     // Generated description
}

type HotspotSeverity = 'low' | 'medium' | 'high' | 'critical';
```

---

## Algorithm Design

### Phase 1: Spatial Density Calculation

Use a kernel density estimation approach:

```
ALGORITHM: Kernel Density Estimation

FOR each point P in dataset:
    density[P] = 0
    
    FOR each other point Q:
        distance = haversine(P, Q)
        
        IF distance < RADIUS:
            // Gaussian kernel weight
            weight = exp(-(distance² / (2 × bandwidth²)))
            density[P] += weight × Q.importance
    
    density[P] = density[P] / AREA(RADIUS)
```

**Simplified Grid-Based Approach** (more efficient):

```
ALGORITHM: Grid Density

1. Create grid of cells (cell size = RADIUS / 2)
2. Assign each event to its cell
3. For each cell, calculate density:
   
   density[cell] = sum(events in cell and neighbors) / 9 cells

4. Identify cells exceeding threshold
5. Merge adjacent high-density cells into hotspots
```

### Phase 2: Temporal Weighting

Events are weighted by recency using exponential decay:

```
FUNCTION temporalWeight(eventTimestamp, now, halfLifeDays):
    ageInDays = (now - eventTimestamp) / (1000 × 60 × 60 × 24)
    
    // Exponential decay formula
    // Weight halves every halfLifeDays
    decayRate = ln(2) / halfLifeDays
    weight = exp(-decayRate × ageInDays)
    
    RETURN weight
```

**Weight Examples (7-day half-life)**:

| Days Ago | Weight | Interpretation |
|----------|--------|----------------|
| 0 (today) | 1.00 | Full weight |
| 1 | 0.91 | Very recent |
| 3 | 0.74 | Recent |
| 7 | 0.50 | Half weight |
| 14 | 0.25 | Quarter weight |
| 30 | 0.05 | Minimal |

### Phase 3: Severity Scoring

```
FUNCTION calculateSeverity(events, config):
    // Base count (weighted)
    weightedCount = 0
    importanceSum = 0
    
    FOR each event IN events:
        tw = temporalWeight(event.timestamp, now, config.halfLifeDays)
        weightedCount += tw
        importanceSum += event.importance × tw
    
    // Average importance
    avgImportance = importanceSum / weightedCount
    
    // Severity score (0-100)
    densityFactor = min(weightedCount / 50, 1.0) × 40     // Up to 40 points
    importanceFactor = (avgImportance / 10) × 30          // Up to 30 points
    persistenceFactor = calculatePersistence(events) × 20  // Up to 20 points
    growthFactor = calculateGrowth(events) × 10            // Up to 10 points
    
    severityScore = densityFactor + importanceFactor + persistenceFactor + growthFactor
    
    RETURN {
        score: severityScore,
        level: scoreToLevel(severityScore)
    }
```

### Phase 4: Trend Detection

```
FUNCTION calculateTrend(events, windowDays):
    now = Date.now()
    halfWindow = windowDays / 2
    
    // Count events in recent half vs older half
    recentEvents = events.filter(e => 
        (now - e.timestamp) < halfWindow × DAY_MS
    )
    olderEvents = events.filter(e =>
        (now - e.timestamp) >= halfWindow × DAY_MS &&
        (now - e.timestamp) < windowDays × DAY_MS
    )
    
    recentCount = recentEvents.length
    olderCount = olderEvents.length
    
    IF olderCount == 0:
        RETURN 'increasing'  // New hotspot
    
    ratio = recentCount / olderCount
    
    IF ratio > 1.3:
        RETURN 'increasing'
    ELSE IF ratio < 0.7:
        RETURN 'decreasing'
    ELSE:
        RETURN 'stable'
```

---

## Severity Classification

### Severity Levels

```
┌─────────────────────────────────────────────────────────────────────┐
│                     SEVERITY CLASSIFICATION                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  CRITICAL (Score: 80-100)                          🔴                │
│  • 500+ events/month                                                 │
│  • Active war zone or major crisis                                   │
│  • Examples: Ukraine front lines, Gaza Strip                         │
│                                                                      │
│  HIGH (Score: 60-79)                               🟠                │
│  • 100-500 events/month                                              │
│  • Significant ongoing conflict or unrest                            │
│  • Examples: Myanmar, Sudan, Yemen                                   │
│                                                                      │
│  MEDIUM (Score: 40-59)                             🟡                │
│  • 30-100 events/month                                               │
│  • Elevated activity, developing situation                           │
│  • Examples: Border disputes, protest movements                      │
│                                                                      │
│  LOW (Score: 20-39)                                🟢                │
│  • 10-30 events/month                                                │
│  • Above-average activity                                            │
│  • Examples: Political tensions, minor incidents                     │
│                                                                      │
│  MINIMAL (Score: 0-19)                             ⚪                │
│  • Below threshold                                                   │
│  • Normal news activity                                              │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Score to Level Mapping

```javascript
function scoreToLevel(score) {
    if (score >= 80) return 'critical';
    if (score >= 60) return 'high';
    if (score >= 40) return 'medium';
    if (score >= 20) return 'low';
    return 'minimal';
}
```

---

## Complete Hotspot Detection Algorithm

```
FUNCTION detectHotspots(events, config):
    // Step 1: Filter events by time window
    cutoffTime = now - (config.timeWindowDays × DAY_MS)
    recentEvents = events.filter(e => e.timestamp > cutoffTime)
    
    // Step 2: Create spatial grid
    cellSize = config.radiusKm / 2
    grid = createGrid(recentEvents, cellSize)
    
    // Step 3: Calculate density for each cell
    FOR each cell IN grid:
        cell.rawDensity = countEventsInRadius(cell.center, config.radiusKm, recentEvents)
        cell.weightedDensity = calculateWeightedDensity(cell, config)
    
    // Step 4: Identify high-density cells
    threshold = config.minEvents
    hotCells = grid.filter(c => c.weightedDensity >= threshold)
    
    // Step 5: Merge adjacent hot cells into hotspots
    hotspots = mergeAdjacentCells(hotCells)
    
    // Step 6: Calculate properties for each hotspot
    FOR each hotspot IN hotspots:
        hotspot.centroid = calculateCentroid(hotspot.cells)
        hotspot.events = collectEvents(hotspot.cells)
        hotspot.severity = calculateSeverity(hotspot.events, config)
        hotspot.trend = calculateTrend(hotspot.events, config.timeWindowDays)
        hotspot.topCategories = getTopCategories(hotspot.events)
        hotspot.bounds = calculateBounds(hotspot.events)
        hotspot.peakDate = findPeakDate(hotspot.events)
    
    // Step 7: Sort by severity and return
    RETURN hotspots.sort((a, b) => b.severityScore - a.severityScore)
```

### Cell Merging Algorithm

```
FUNCTION mergeAdjacentCells(hotCells):
    visited = new Set()
    hotspots = []
    
    FOR each cell IN hotCells:
        IF visited.has(cell.id):
            CONTINUE
        
        // Start new hotspot with BFS
        hotspot = new Hotspot()
        queue = [cell]
        
        WHILE queue.length > 0:
            current = queue.shift()
            
            IF visited.has(current.id):
                CONTINUE
            
            visited.add(current.id)
            hotspot.cells.push(current)
            
            // Add adjacent hot cells to queue
            FOR each neighbor IN getAdjacentCells(current):
                IF hotCells.includes(neighbor) AND NOT visited.has(neighbor.id):
                    queue.push(neighbor)
        
        hotspots.push(hotspot)
    
    RETURN hotspots
```

---

## Heatmap Visualization

### Cesium Heatmap Configuration

```javascript
const heatmapConfig = {
    // Color gradient
    gradient: {
        0.0: 'rgba(0, 255, 0, 0)',      // Transparent green
        0.2: 'rgba(0, 255, 0, 0.3)',    // Light green
        0.4: 'rgba(255, 255, 0, 0.5)',  // Yellow
        0.6: 'rgba(255, 165, 0, 0.7)',  // Orange
        0.8: 'rgba(255, 0, 0, 0.8)',    // Red
        1.0: 'rgba(139, 0, 0, 0.9)'     // Dark red
    },
    
    // Heatmap parameters
    radiusPixels: 30,           // Blur radius in pixels
    maxIntensity: 1.0,          // Maximum intensity value
    minOpacity: 0.0,            // Minimum opacity
    blur: 0.85,                 // Blur amount (0-1)
    
    // Update frequency
    updateIntervalMs: 60000     // Update every minute
};
```

### Heatmap Data Points

```javascript
function generateHeatmapData(hotspots) {
    const points = [];
    
    for (const hotspot of hotspots) {
        // Add centroid point
        points.push({
            lat: hotspot.centroid.lat,
            lon: hotspot.centroid.lon,
            intensity: hotspot.severityScore / 100
        });
        
        // Add distributed points for larger hotspots
        if (hotspot.radius > 50) {
            const subPoints = distributePointsInCircle(
                hotspot.centroid,
                hotspot.radius,
                Math.ceil(hotspot.radius / 20)
            );
            
            for (const p of subPoints) {
                points.push({
                    lat: p.lat,
                    lon: p.lon,
                    intensity: (hotspot.severityScore / 100) * 0.5
                });
            }
        }
    }
    
    return points;
}
```

### Alternative: Polygon-Based Visualization

For Cesium without heatmap plugin:

```javascript
function createHotspotPolygon(hotspot) {
    const color = severityToColor(hotspot.severity);
    
    // Generate circle polygon
    const circlePoints = generateCirclePoints(
        hotspot.centroid.lat,
        hotspot.centroid.lon,
        hotspot.radius,
        36  // Number of points
    );
    
    return viewer.entities.add({
        polygon: {
            hierarchy: Cesium.Cartesian3.fromDegreesArray(
                circlePoints.flatMap(p => [p.lon, p.lat])
            ),
            material: color.withAlpha(0.4),
            outline: true,
            outlineColor: color,
            outlineWidth: 2,
            height: 0,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
    });
}

function severityToColor(severity) {
    switch (severity) {
        case 'critical': return Cesium.Color.RED;
        case 'high': return Cesium.Color.ORANGE;
        case 'medium': return Cesium.Color.YELLOW;
        case 'low': return Cesium.Color.GREEN;
        default: return Cesium.Color.GRAY;
    }
}
```

---

## Known Hotspots Reference

### Expected Hotspots (2024)

For testing and validation:

| Region | Expected Severity | Coordinates (approx) |
|--------|-------------------|---------------------|
| Ukraine (East) | Critical | 48.5°N, 38°E |
| Gaza Strip | Critical | 31.5°N, 34.5°E |
| Myanmar | High | 19°N, 96°E |
| Yemen | High | 15°N, 44°E |
| Sudan | High | 15°N, 32°E |
| Sahel Region | Medium | 15°N, 0°E |
| Afghanistan | Medium | 34°N, 66°E |
| Haiti | Medium | 18.5°N, 72.3°W |

### Validation Queries

```javascript
// Test that expected hotspots are detected
function validateHotspots(detected) {
    const expected = [
        { name: 'Ukraine', lat: 48.5, lon: 38, minSeverity: 'high' },
        { name: 'Gaza', lat: 31.5, lon: 34.5, minSeverity: 'high' },
        // ... more
    ];
    
    for (const exp of expected) {
        const found = detected.find(h => 
            haversine(h.centroid, { lat: exp.lat, lon: exp.lon }) < 500
        );
        
        if (!found) {
            console.warn(`Expected hotspot not detected: ${exp.name}`);
        } else if (severityRank(found.severity) < severityRank(exp.minSeverity)) {
            console.warn(`Hotspot ${exp.name} below expected severity`);
        }
    }
}
```

---

## Performance Considerations

### Computational Complexity

| Step | Complexity | Optimization |
|------|------------|--------------|
| Grid creation | O(n) | - |
| Density calculation | O(n × m) | Spatial index |
| Cell merging | O(cells) | Union-find |
| Severity calculation | O(n) per hotspot | - |
| **Total** | **O(n log n)** | With spatial index |

### Performance Targets

| Event Count | Target Time | Notes |
|-------------|-------------|-------|
| 1,000 | < 50ms | Real-time |
| 5,000 | < 200ms | Real-time |
| 10,000 | < 500ms | Background |
| 50,000 | < 2s | Initial load only |

### Optimization Strategies

1. **Pre-aggregate by region**: Store daily summaries
2. **Incremental updates**: Don't recalculate everything
3. **Web Worker**: Offload heavy calculations
4. **Caching**: Cache hotspots for 5-15 minutes

```javascript
// Incremental update example
function updateHotspots(existingHotspots, newEvents) {
    // Only recalculate affected hotspots
    const affectedCells = new Set();
    
    for (const event of newEvents) {
        const cellKey = getCellKey(event.lat, event.lon);
        affectedCells.add(cellKey);
        
        // Also mark neighboring cells
        for (const neighbor of getNeighborCells(cellKey)) {
            affectedCells.add(neighbor);
        }
    }
    
    // Recalculate only affected hotspots
    for (const hotspot of existingHotspots) {
        if (hotspot.cells.some(c => affectedCells.has(c.key))) {
            recalculateHotspot(hotspot, newEvents);
        }
    }
}
```

---

## Configuration Recommendations

### Default Configuration

```javascript
const DEFAULT_HOTSPOT_CONFIG = {
    radiusKm: 100,              // Search radius
    minEvents: 5,               // Minimum events to form hotspot
    timeWindowDays: 30,         // Analysis window
    decayHalfLifeDays: 7,       // Temporal decay
    
    // Severity thresholds
    severity: {
        critical: { minScore: 80, minEvents: 500 },
        high: { minScore: 60, minEvents: 100 },
        medium: { minScore: 40, minEvents: 30 },
        low: { minScore: 20, minEvents: 10 }
    },
    
    // Visualization
    visualization: {
        showHeatmap: true,
        showPolygons: false,
        updateIntervalMs: 60000,
        minZoomForHotspots: 2
    }
};
```

### Conflict-Specific Configuration

```javascript
const CONFLICT_CONFIG = {
    radiusKm: 150,              // Larger radius for conflict zones
    minEvents: 10,              // Higher threshold
    timeWindowDays: 14,         // Shorter window (more recent)
    decayHalfLifeDays: 3,       // Faster decay (recent matters more)
    
    // Only count conflict-related events
    eventTypes: ['conflict', 'military', 'violence']
};
```

---

## Summary

### Algorithm Overview

```
                    ┌──────────────────────────────┐
                    │      INPUT: Events[]         │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   1. Filter by time window   │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   2. Create spatial grid     │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   3. Calculate density       │
                    │      (with temporal decay)   │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   4. Identify hot cells      │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   5. Merge adjacent cells    │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   6. Calculate severity      │
                    │      and trend               │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │     OUTPUT: Hotspot[]        │
                    └──────────────────────────────┘
```

### Key Design Decisions

1. **Grid-based density**: O(n) efficiency over DBSCAN
2. **Temporal decay**: Recent events weighted higher
3. **Multi-factor severity**: Density + importance + persistence + growth
4. **Trend detection**: Identify emerging vs declining hotspots
5. **Heatmap visualization**: Clear visual representation
