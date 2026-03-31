# Satellite Update Strategy Design

## Overview

This document defines how satellite positions are calculated and updated in real-time. The key insight is that **all calculations happen client-side** — once TLE data is loaded, no server requests are needed during runtime.

---

## Architecture: Client-Side Computation

### Why Client-Side?

```
Traditional Approach (Server-Side):
┌──────────┐     HTTP Request      ┌──────────┐
│  Client  │ ───────────────────→  │  Server  │
│          │ ←─────────────────── │          │
└──────────┘     Position Data     └──────────┘

Problems:
  - Network latency (50-200ms)
  - Server load scales with users
  - Can't update at 60 FPS
  - Requires always-on connection

═══════════════════════════════════════════════════

Our Approach (Client-Side):
┌──────────────────────────────────────────────────┐
│                     CLIENT                        │
│                                                   │
│   ┌─────────┐    ┌──────────┐    ┌──────────┐   │
│   │   TLE   │ →  │  SGP4    │ →  │  Cesium  │   │
│   │  Data   │    │ Calculate │    │  Render  │   │
│   └─────────┘    └──────────┘    └──────────┘   │
│        ↑              ↑                          │
│        │         Every Frame                     │
│   Load Once      (16.67ms)                       │
│                                                   │
└──────────────────────────────────────────────────┘

Benefits:
  - Zero latency position updates
  - 60 FPS animation possible
  - Works offline (after initial load)
  - Server only serves static TLE files
```

---

## Data Flow

### Initial Load

```
1. User opens application
2. Fetch TLE data from CelesTrak (or cached)
3. Parse TLEs, create satrec objects
4. Store initialized satellites in memory
5. Begin render loop
```

### Runtime Loop

```
EVERY FRAME (requestAnimationFrame):
    currentTime = Date.now()
    
    FOR each satellite in visible set:
        position = propagate(satellite.satrec, currentTime)
        updateCesiumEntity(satellite.entity, position)
    
    Cesium renders scene
```

---

## Frame Timing Budget

### 60 FPS Target

At 60 FPS, each frame has **16.67 milliseconds** total.

```
Frame Budget Breakdown:
┌────────────────────────────────────────────────────────┐
│                    16.67 ms total                      │
├──────────────────────────────────────────────────────┬─┤
│        SGP4 Calculations         │  Cesium Render   │X│
│          ~5-8 ms                 │     ~8-10 ms     │ │
└──────────────────────────────────┴──────────────────┴─┘
                                                        ↑
                                              Overhead (~1ms)
```

### Calculation Time Estimates

| Satellites | SGP4 Time | Total Frame Time | Achievable FPS |
|------------|-----------|------------------|----------------|
| 100 | ~1 ms | ~10 ms | 60+ FPS |
| 500 | ~5 ms | ~13 ms | 60 FPS |
| 1000 | ~10 ms | ~18 ms | ~55 FPS |
| 2000 | ~20 ms | ~28 ms | ~35 FPS |

**Recommendation**: Limit to 500-1000 visible satellites.

---

## Update Strategies

### Strategy 1: Full Update Every Frame

```javascript
function update() {
    const now = new Date();
    
    satellites.forEach(sat => {
        const positionAndVelocity = propagate(sat.satrec, now);
        const gmst = gstime(now);
        const position = eciToGeodetic(positionAndVelocity.position, gmst);
        
        sat.entity.position = Cesium.Cartesian3.fromDegrees(
            position.longitude * RAD_TO_DEG,
            position.latitude * RAD_TO_DEG,
            position.height * 1000
        );
    });
    
    requestAnimationFrame(update);
}
```

**Pros**: Maximum accuracy, simple code
**Cons**: High CPU usage, may limit satellite count

### Strategy 2: Staggered Updates

Update different satellites on different frames:

```javascript
let updateIndex = 0;
const SATELLITES_PER_FRAME = 100;

function update() {
    const now = new Date();
    const gmst = gstime(now);  // Calculate once per frame
    
    // Update subset of satellites
    const start = updateIndex;
    const end = Math.min(start + SATELLITES_PER_FRAME, satellites.length);
    
    for (let i = start; i < end; i++) {
        updateSatellite(satellites[i], now, gmst);
    }
    
    // Move to next batch
    updateIndex = (end >= satellites.length) ? 0 : end;
    
    requestAnimationFrame(update);
}
```

**Pros**: Consistent frame time, can handle more satellites
**Cons**: Not all satellites update simultaneously, slight visual lag

### Strategy 3: Priority-Based Updates

Update important satellites more frequently:

```javascript
const PRIORITY_LEVELS = {
    HIGH: 1,      // Every frame (selected, tracked)
    MEDIUM: 5,    // Every 5 frames (visible on screen)
    LOW: 30       // Every 30 frames (off-screen)
};

function update(frameCount) {
    satellites.forEach(sat => {
        if (frameCount % sat.priority === 0) {
            updateSatellite(sat);
        }
    });
    
    requestAnimationFrame(() => update(frameCount + 1));
}

// Adjust priority dynamically
function onSatelliteSelect(satellite) {
    satellite.priority = PRIORITY_LEVELS.HIGH;
}

function onCameraMove() {
    satellites.forEach(sat => {
        if (isOnScreen(sat)) {
            sat.priority = PRIORITY_LEVELS.MEDIUM;
        } else {
            sat.priority = PRIORITY_LEVELS.LOW;
        }
    });
}
```

**Pros**: Best performance, focuses resources on visible/important satellites
**Cons**: More complex, need to track visibility

---

## Web Worker Option

### Move Calculations Off Main Thread

```javascript
// main.js
const worker = new Worker('satellite-worker.js');

// Send satellite data to worker
worker.postMessage({
    type: 'init',
    tleData: allTLEs
});

// Request positions
function requestPositions() {
    worker.postMessage({
        type: 'calculate',
        time: Date.now()
    });
}

// Receive positions
worker.onmessage = (event) => {
    const positions = event.data;
    updateCesiumEntities(positions);
};

// satellite-worker.js
let satellites = [];

onmessage = function(event) {
    if (event.data.type === 'init') {
        satellites = initializeSatellites(event.data.tleData);
    } else if (event.data.type === 'calculate') {
        const positions = calculateAllPositions(event.data.time);
        postMessage(positions);
    }
};
```

### Worker Performance Characteristics

| Aspect | Main Thread | Web Worker |
|--------|-------------|------------|
| Blocks UI | Yes | No |
| Data transfer | None | Serialization overhead |
| Best for | < 500 sats | 500+ sats |
| Complexity | Simple | More setup |

**Recommendation**: Start without workers, add if needed for 500+ satellites.

---

## Level of Detail (LOD)

### Concept

Show more satellites when zoomed in, fewer when zoomed out:

```
Zoomed Out (Global View):
  - Show 50-100 satellites
  - Skip Starlink (too many, look like noise)
  - Show major constellations
  - Larger icons (visible from afar)

Zoomed In (Regional View):
  - Show all satellites in view
  - Include Starlink in region
  - Smaller, accurate icons
  - Show orbital paths
```

### Implementation

```javascript
function updateVisibleSatellites() {
    const altitude = viewer.camera.positionCartographic.height;
    
    if (altitude > 10000000) {  // > 10,000 km
        // Very zoomed out - show only featured satellites
        showSatellites(featuredSatellites);
        hideSatellites(regularSatellites);
    } else if (altitude > 2000000) {  // > 2,000 km
        // Medium zoom - show constellations, hide Starlink
        showSatellites([...featuredSatellites, ...constellations]);
        hideSatellites(starlinkSatellites);
    } else {
        // Zoomed in - show all in view frustum
        const visibleSats = getVisibleSatellites(viewer.camera);
        showSatellites(visibleSats);
    }
}

viewer.camera.changed.addEventListener(updateVisibleSatellites);
```

### Frustum Culling

Only update satellites visible in camera view:

```javascript
function isInView(satellite, camera) {
    const position = satellite.entity.position.getValue(viewer.clock.currentTime);
    
    // Check if position is in camera frustum
    return camera.frustum.computeCullingVolume(
        camera.position,
        camera.direction,
        camera.up
    ).computeVisibility(new Cesium.BoundingSphere(position, 0)) 
        !== Cesium.Intersect.OUTSIDE;
}
```

---

## TLE Data Management

### Initial Load Strategy

```javascript
async function loadSatellites() {
    // Load featured satellites first (immediate display)
    const featured = await fetchTLE('stations');  // ISS, etc.
    initializeSatellites(featured);
    startRenderLoop();
    
    // Load additional categories in background
    const categories = ['gps-ops', 'weather', 'science'];
    for (const category of categories) {
        const tles = await fetchTLE(category);
        initializeSatellites(tles);
    }
    
    // Optionally load Starlink (large dataset)
    if (userPreferences.showStarlink) {
        const starlink = await fetchTLE('starlink');
        // Sample Starlink (don't need all 5000+)
        const sample = sampleArray(starlink, 200);
        initializeSatellites(sample);
    }
}
```

### TLE Caching

```javascript
const TLE_CACHE_KEY = 'osint-globe-tle-cache';
const CACHE_DURATION = 24 * 60 * 60 * 1000;  // 24 hours

async function fetchTLEWithCache(category) {
    const cacheKey = `${TLE_CACHE_KEY}-${category}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_DURATION) {
            return data;  // Use cached data
        }
    }
    
    // Fetch fresh data
    const response = await fetch(
        `https://celestrak.org/NORAD/elements/gp.php?GROUP=${category}&FORMAT=tle`
    );
    const data = await response.text();
    
    // Cache for later
    localStorage.setItem(cacheKey, JSON.stringify({
        data,
        timestamp: Date.now()
    }));
    
    return data;
}
```

### Daily TLE Updates

```javascript
function checkTLEFreshness() {
    const lastUpdate = localStorage.getItem('tle-last-update');
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    
    if (!lastUpdate || parseInt(lastUpdate) < oneDayAgo) {
        refreshAllTLEs();
        localStorage.setItem('tle-last-update', Date.now().toString());
    }
}

// Check on app start
checkTLEFreshness();

// Also check periodically (for long-running sessions)
setInterval(checkTLEFreshness, 60 * 60 * 1000);  // Every hour
```

---

## Memory Management

### Estimated Memory Usage

| Component | Per Satellite | 1000 Satellites |
|-----------|---------------|-----------------|
| TLE strings | ~200 bytes | 200 KB |
| satrec object | ~2 KB | 2 MB |
| Cesium entity | ~5 KB | 5 MB |
| Orbital path (360 pts) | ~12 KB | 12 MB |
| **Total** | **~19 KB** | **~19 MB** |

### Memory Optimization

```javascript
// Don't store paths for all satellites
satellite.path = null;  // Generate on demand

function showSatellitePath(satellite) {
    if (!satellite.path) {
        satellite.path = generateOrbitalPath(satellite);
        createPathEntity(satellite);
    }
    satellite.pathEntity.show = true;
}

function hideSatellitePath(satellite) {
    satellite.pathEntity.show = false;
    // Optionally free memory after timeout
    setTimeout(() => {
        if (!satellite.pathEntity.show) {
            destroyPathEntity(satellite);
            satellite.path = null;
        }
    }, 60000);  // Keep for 1 minute
}
```

---

## Performance Monitoring

### Metrics to Track

```javascript
const perfMetrics = {
    frameTime: [],
    sgp4Time: [],
    renderTime: [],
    visibleSatellites: 0
};

function measureFrame() {
    const frameStart = performance.now();
    
    const sgp4Start = performance.now();
    updateSatellitePositions();
    const sgp4End = performance.now();
    
    // Cesium renders...
    
    const frameEnd = performance.now();
    
    perfMetrics.frameTime.push(frameEnd - frameStart);
    perfMetrics.sgp4Time.push(sgp4End - sgp4Start);
}

function logPerformance() {
    const avgFrame = average(perfMetrics.frameTime);
    const avgSGP4 = average(perfMetrics.sgp4Time);
    
    console.log(`Frame: ${avgFrame.toFixed(2)}ms, SGP4: ${avgSGP4.toFixed(2)}ms`);
    console.log(`FPS: ${(1000 / avgFrame).toFixed(1)}, Satellites: ${perfMetrics.visibleSatellites}`);
    
    // Clear old data
    perfMetrics.frameTime = [];
    perfMetrics.sgp4Time = [];
}

setInterval(logPerformance, 5000);
```

### Adaptive Quality

```javascript
let targetSatelliteCount = 500;

function adaptQuality() {
    const recentFrameTimes = perfMetrics.frameTime.slice(-30);
    const avgFrameTime = average(recentFrameTimes);
    
    if (avgFrameTime > 20) {  // Below 50 FPS
        targetSatelliteCount = Math.max(100, targetSatelliteCount - 50);
        console.log(`Reducing satellites to ${targetSatelliteCount}`);
    } else if (avgFrameTime < 12 && targetSatelliteCount < 1000) {  // Above 80 FPS
        targetSatelliteCount += 50;
        console.log(`Increasing satellites to ${targetSatelliteCount}`);
    }
}

setInterval(adaptQuality, 10000);
```

---

## Battery Optimization (Mobile)

### Reduce Updates When Not Focused

```javascript
let updateFrequency = 60;  // FPS

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        updateFrequency = 1;  // 1 FPS when hidden
    } else {
        updateFrequency = 60;  // Full speed when visible
    }
});

// Throttled update loop
let lastUpdate = 0;

function update(timestamp) {
    const minInterval = 1000 / updateFrequency;
    
    if (timestamp - lastUpdate >= minInterval) {
        updateSatellitePositions();
        lastUpdate = timestamp;
    }
    
    requestAnimationFrame(update);
}
```

### Reduce Calculations on Battery

```javascript
if ('getBattery' in navigator) {
    navigator.getBattery().then(battery => {
        if (battery.level < 0.2 && !battery.charging) {
            // Low battery mode
            enableLowPowerMode();
        }
        
        battery.addEventListener('levelchange', checkBattery);
        battery.addEventListener('chargingchange', checkBattery);
    });
}

function enableLowPowerMode() {
    targetSatelliteCount = 100;
    updateFrequency = 30;
    disableOrbitalPaths();
    disableCoverageFootprints();
}
```

---

## Summary: Recommended Strategy

### Configuration

```javascript
const updateConfig = {
    maxSatellites: 500,
    updateMethod: 'full',  // 'full', 'staggered', 'priority'
    useWebWorker: false,   // Enable for 500+ satellites
    lodEnabled: true,
    frustrumCulling: true,
    tleCacheHours: 24,
    adaptiveQuality: true
};
```

### Implementation Priority

1. **Basic**: Full update every frame, 100-200 satellites ✅
2. **Improved**: Add LOD and frustum culling ✅
3. **Optimized**: Priority-based updates ⚡
4. **Advanced**: Web Workers for 1000+ satellites 🚀

### Performance Targets

| Metric | Target | Minimum |
|--------|--------|---------|
| FPS | 60 | 30 |
| Frame time | < 16 ms | < 33 ms |
| SGP4 calculation | < 5 ms | < 15 ms |
| Max satellites | 500 | 100 |
| Memory usage | < 50 MB | < 100 MB |
