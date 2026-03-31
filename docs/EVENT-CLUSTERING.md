# Event Clustering Algorithm Design

## Overview

This document specifies the spatial clustering algorithm for geotagged news events and conflict data. The goal is to intelligently group dense event areas to improve visualization and performance.

---

## Problem Statement

### Challenges

```
BEFORE CLUSTERING:                       AFTER CLUSTERING:
┌─────────────────────────┐              ┌─────────────────────────┐
│    ••  •  •••           │              │         [12]            │
│  •••••   ••• ••         │              │    [47]      [8]        │
│  ••••••••••  •          │              │                         │
│    •••••••  ••          │      →       │         [23]            │
│      • •                │              │           •             │
│                  •      │              │                  •      │
│         •               │              │         •               │
└─────────────────────────┘              └─────────────────────────┘

Problems:                                Benefits:
- Overlapping markers                    - Clear visualization
- Performance degradation                - Better performance
- User can't distinguish events          - Shows event density
- Browser struggles with 1000+ markers   - Clickable clusters
```

### Scale Requirements

| Scenario | Event Count | Required Performance |
|----------|-------------|---------------------|
| Normal day | 500-2,000 | < 50ms |
| Active conflict | 2,000-5,000 | < 100ms |
| Major event | 5,000-10,000 | < 200ms |
| Historical data | 50,000+ | < 500ms (background) |

---

## Algorithm Comparison

### Option A: Grid-Based Clustering

```
How it works:
┌───┬───┬───┬───┐
│ 3 │ 2 │ 0 │ 1 │  ← Count events per cell
├───┼───┼───┼───┤
│ 5 │ 8 │ 1 │ 0 │
├───┼───┼───┼───┤
│ 2 │ 4 │ 3 │ 0 │
└───┴───┴───┴───┘
```

**Algorithm**:
```
1. Define grid cell size based on zoom level
2. For each event, calculate cell index: 
   cellX = floor(lon / cellSize)
   cellY = floor(lat / cellSize)
3. Group events by (cellX, cellY)
4. Create cluster at cell center
```

**Pros**:
- O(n) time complexity — very fast
- Consistent, predictable clusters
- Easy to implement
- Perfect for tiled systems

**Cons**:
- Arbitrary cluster boundaries
- Events on cell edge may split unnaturally
- Doesn't adapt to event density

### Option B: Distance-Based (DBSCAN)

```
How it works:
                    
    •──────•        Core points have ≥minPts neighbors
   ╱ ╲    ╱ ╲       within radius ε
  •   •──•   •
   ╲ ╱    ╲ ╱
    •      •
```

**Algorithm (DBSCAN)**:
```
1. For each unvisited point:
   a. Find neighbors within radius ε
   b. If neighbors ≥ minPts, start cluster
   c. Expand cluster with all reachable points
   d. If neighbors < minPts, mark as noise
```

**Pros**:
- Natural cluster shapes
- Handles varying density
- Automatically finds cluster count
- Identifies outliers (noise)

**Cons**:
- O(n²) worst case (O(n log n) with spatial index)
- Requires parameter tuning (ε, minPts)
- Struggles with varying density regions

### Option C: K-Means Clustering

```
How it works:
    
    ×           × = centroid
   ╱│╲         
  • • •         Assign points to nearest centroid
                Recalculate centroids
    ×           Repeat until converged
   ╱│╲
  • • •
```

**Algorithm**:
```
1. Choose K initial centroids
2. Assign each point to nearest centroid
3. Recalculate centroids as cluster mean
4. Repeat 2-3 until convergence
```

**Pros**:
- Well-understood, many implementations
- Spherical clusters (good for geographic data)
- Consistent performance

**Cons**:
- Must specify K beforehand
- Sensitive to initial centroid placement
- Struggles with varying cluster sizes
- Not suitable for dynamic data

### Option D: Hierarchical Grid + Merge (Recommended)

**Hybrid approach combining grid efficiency with natural clustering:**

```
How it works:

Step 1: Grid Partition
┌───┬───┬───┬───┐
│ 3 │ 2 │ 0 │ 1 │
├───┼───┼───┼───┤
│ 5 │ 8 │ 1 │ 0 │
├───┼───┼───┼───┤
│ 2 │ 4 │ 3 │ 0 │
└───┴───┴───┴───┘

Step 2: Merge Adjacent Dense Cells
┌───┬───┬───┬───┐
│   ╔═══╗   │ 1 │
│   ║ 18║   │   │
├───╠═══╣───┼───┤
│   ║   ║   │   │
│   ╚═══╝   │   │
└───┴───┴───┴───┘
```

**Algorithm**:
```
1. Partition space into grid cells (O(n))
2. Identify cells exceeding threshold
3. Merge adjacent dense cells (O(cells))
4. Calculate centroid for merged regions
5. Single events remain as-is
```

**Pros**:
- O(n) base complexity
- Natural-looking clusters through merging
- Handles varying density
- Efficient for large datasets
- Easy zoom-level adaptation

---

## Recommended Algorithm: Hierarchical Grid + Merge

### Design Specification

#### Grid Cell Size by Zoom Level

```javascript
const CELL_SIZE_CONFIG = {
    // zoom level → cell size in degrees
    0: 20,      // World view: ~2000km cells
    1: 15,
    2: 10,
    3: 5,       // Continental: ~500km cells
    4: 2.5,
    5: 1,       // Country: ~100km cells
    6: 0.5,
    7: 0.25,
    8: 0.1,     // Regional: ~10km cells
    9: 0.05,
    10: 0.02,
    11: 0.01,   // City: ~1km cells
    12: 0.005,
    13: 0.002,
    14: 0.001,  // Street: ~100m cells
    15: 0,      // No clustering (show all)
    16: 0
};
```

#### Core Data Structures

```typescript
interface GeoEvent {
    id: string;
    lat: number;
    lon: number;
    timestamp: number;
    type: EventType;
    importance: number;
}

interface ClusterCell {
    gridX: number;
    gridY: number;
    events: GeoEvent[];
    centroidLat: number;
    centroidLon: number;
}

interface Cluster {
    id: string;
    events: GeoEvent[];
    count: number;
    centroidLat: number;
    centroidLon: number;
    bounds: BoundingBox;
    severity: number;
}
```

#### Clustering Algorithm

```
FUNCTION clusterEvents(events[], zoomLevel):
    cellSize = CELL_SIZE_CONFIG[zoomLevel]
    
    IF cellSize == 0:
        RETURN events as individual markers
    
    // Step 1: Grid partition
    grid = new Map<string, ClusterCell>()
    
    FOR each event IN events:
        cellX = floor(event.lon / cellSize)
        cellY = floor(event.lat / cellSize)
        cellKey = `${cellX},${cellY}`
        
        IF NOT grid.has(cellKey):
            grid.set(cellKey, new ClusterCell(cellX, cellY))
        
        grid.get(cellKey).events.push(event)
    
    // Step 2: Process cells
    clusters = []
    singleEvents = []
    
    FOR each cell IN grid.values():
        IF cell.events.length == 1:
            singleEvents.push(cell.events[0])
        ELSE IF cell.events.length >= MIN_CLUSTER_SIZE:
            clusters.push(createCluster(cell))
        ELSE:
            // Small groups: try to merge with neighbors
            merged = tryMergeWithNeighbors(cell, grid)
            IF merged:
                clusters.push(merged)
            ELSE:
                singleEvents.push(...cell.events)
    
    // Step 3: Merge adjacent clusters
    mergedClusters = mergeAdjacentClusters(clusters)
    
    RETURN { clusters: mergedClusters, singles: singleEvents }
```

#### Adjacent Cell Merging

```
FUNCTION tryMergeWithNeighbors(cell, grid):
    neighbors = [
        grid.get(`${cell.gridX-1},${cell.gridY}`),
        grid.get(`${cell.gridX+1},${cell.gridY}`),
        grid.get(`${cell.gridX},${cell.gridY-1}`),
        grid.get(`${cell.gridX},${cell.gridY+1}`)
    ].filter(n => n != null && n.events.length >= 1)
    
    IF neighbors.length == 0:
        RETURN null
    
    // Find neighbor with most events
    bestNeighbor = max(neighbors, by: n.events.length)
    
    // Merge if combined size is significant
    IF cell.events.length + bestNeighbor.events.length >= MIN_CLUSTER_SIZE:
        RETURN createMergedCluster(cell, bestNeighbor)
    
    RETURN null
```

#### Cluster Centroid Calculation

```
FUNCTION calculateCentroid(events[]):
    // Weighted by importance
    totalWeight = 0
    sumLat = 0
    sumLon = 0
    
    FOR each event IN events:
        weight = event.importance OR 1
        sumLat += event.lat * weight
        sumLon += event.lon * weight
        totalWeight += weight
    
    RETURN {
        lat: sumLat / totalWeight,
        lon: sumLon / totalWeight
    }
```

---

## Performance Optimizations

### 1. Spatial Indexing

Use a quadtree or R-tree for efficient neighbor queries:

```
QUADTREE STRUCTURE:
         ┌──────────────────────┐
         │     Root Node        │
         └──────────┬───────────┘
                    │
     ┌──────┬──────┴──────┬──────┐
     │      │             │      │
    NW     NE            SW     SE
     │      │             │      │
   ┌─┴─┐  ┌─┴─┐        ┌─┴─┐  ┌─┴─┐
   │   │  │   │        │   │  │   │
   ... ... ... ...     ... ... ... ...
```

**Benefits**:
- O(log n) spatial queries
- Efficient neighbor finding
- Natural hierarchical structure for zoom

### 2. Incremental Updates

```
FUNCTION updateClusters(existingClusters, newEvents, removedIds):
    // Don't recalculate everything
    
    // Remove events from affected clusters
    FOR each id IN removedIds:
        cluster = findClusterContaining(id)
        IF cluster:
            cluster.removeEvent(id)
            IF cluster.count < MIN_CLUSTER_SIZE:
                disbandCluster(cluster)
    
    // Add new events
    FOR each event IN newEvents:
        cluster = findNearestCluster(event)
        IF cluster AND distance(event, cluster) < MERGE_THRESHOLD:
            cluster.addEvent(event)
        ELSE:
            createNewCluster(event)
    
    // Rebalance if needed
    mergeSmallClusters()
```

### 3. Web Worker Offloading

For large datasets, offload to Web Worker:

```javascript
// main.js
const worker = new Worker('cluster-worker.js');

worker.postMessage({
    type: 'cluster',
    events: eventData,
    zoomLevel: currentZoom
});

worker.onmessage = (e) => {
    const { clusters, singles } = e.data;
    renderClusters(clusters);
    renderSingles(singles);
};

// cluster-worker.js
onmessage = function(e) {
    const { events, zoomLevel } = e.data;
    const result = clusterEvents(events, zoomLevel);
    postMessage(result);
};
```

### 4. Caching Strategy

```javascript
const clusterCache = new Map();

function getClusters(events, zoomLevel) {
    const cacheKey = `${events.length}-${zoomLevel}`;
    
    if (clusterCache.has(cacheKey)) {
        const cached = clusterCache.get(cacheKey);
        if (Date.now() - cached.timestamp < 5000) { // 5 sec cache
            return cached.result;
        }
    }
    
    const result = clusterEvents(events, zoomLevel);
    clusterCache.set(cacheKey, {
        result,
        timestamp: Date.now()
    });
    
    return result;
}
```

---

## Cluster Visualization

### Cluster Marker Design

```
Cluster sizes:

Small (3-10):        Medium (11-50):       Large (51-200):       Huge (200+):
    ┌───┐                ┌─────┐              ┌───────┐            ┌─────────┐
    │ 7 │                │  34 │              │  142  │            │  1247   │
    └───┘                └─────┘              └───────┘            └─────────┘
   20px                   30px                  40px                  50px
   Blue                  Yellow                Orange                 Red
```

### Cesium Implementation Notes

```javascript
// Cluster entity
viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(cluster.centroidLon, cluster.centroidLat),
    billboard: {
        image: createClusterIcon(cluster.count, cluster.severity),
        width: getClusterSize(cluster.count),
        height: getClusterSize(cluster.count),
        verticalOrigin: Cesium.VerticalOrigin.CENTER
    },
    label: {
        text: cluster.count.toString(),
        font: '14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE
    }
});
```

### Click Behavior

```
ON cluster click:
    IF cluster.count < EXPAND_THRESHOLD (e.g., 20):
        // Show all events in popup list
        showEventList(cluster.events)
    ELSE:
        // Zoom in to break apart cluster
        zoomToBounds(cluster.bounds)
```

---

## Testing Scenarios

### Test Cases

1. **Empty dataset**: Should return empty result
2. **Single event**: Should return as single, not cluster
3. **Two close events**: Should cluster if within threshold
4. **Two distant events**: Should remain separate
5. **Dense city (1000 events)**: Should create large cluster
6. **Scattered events (1000)**: Should create many small clusters
7. **Zoom in/out**: Clusters should split/merge appropriately

### Performance Benchmarks

| Events | Grid Only | Grid + Merge | Target |
|--------|-----------|--------------|--------|
| 100 | < 5ms | < 10ms | ✓ |
| 1,000 | < 20ms | < 50ms | ✓ |
| 5,000 | < 50ms | < 100ms | ✓ |
| 10,000 | < 100ms | < 200ms | ✓ |
| 50,000 | < 300ms | < 500ms | Background |

---

## Configuration

### Default Parameters

```javascript
const CLUSTER_CONFIG = {
    MIN_CLUSTER_SIZE: 3,        // Minimum events to form cluster
    MERGE_THRESHOLD: 1.5,       // Cell sizes to consider merging
    MAX_CLUSTER_RADIUS_KM: 200, // Don't cluster beyond this
    EXPAND_THRESHOLD: 20,       // Click shows list vs zooms
    CACHE_DURATION_MS: 5000,    // Cluster cache validity
    USE_WEB_WORKER: true,       // Offload to worker for >1000 events
    WORKER_THRESHOLD: 1000      // Event count to trigger worker
};
```

---

## Summary

### Recommended Approach: Hierarchical Grid + Merge

**Why this approach?**

1. **Performance**: O(n) base complexity scales to 50,000+ events
2. **Natural clusters**: Merging adjacent cells creates organic shapes
3. **Zoom-adaptive**: Cell size varies by zoom level
4. **Simple implementation**: Grid-based is easier to debug
5. **Incremental updates**: Can add/remove events without full recalc

**Trade-offs accepted**:
- Less precise than DBSCAN for irregular cluster shapes
- May occasionally split natural clusters at grid boundaries
- Requires zoom-level configuration tuning

**Mitigation**:
- Adjacent cell merging reduces boundary artifacts
- Importance-weighted centroids improve cluster positioning
- User can always zoom in to see individual events
