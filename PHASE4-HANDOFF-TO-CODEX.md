# PHASE 4 — Handoff to Codex

## Summary

This document summarizes the satellite orbital mechanics design completed in Phase 4A (Opus). It provides everything Codex needs for implementation in Phase 4B.

---

## Documentation Created

| Document | Description | Key Topics |
|----------|-------------|------------|
| `docs/TLE-FORMAT.md` | Two-Line Element format specification | Parsing, field meanings, checksums |
| `docs/SGP4-ALGORITHM.md` | Orbital propagation algorithm | Perturbations, coordinate transforms |
| `docs/ORBITAL-PATHS.md` | Orbital path generation | Ground tracks, dateline handling |
| `docs/COVERAGE-CONE.md` | Satellite footprint calculation | Coverage geometry, elevation angles |
| `docs/SATELLITE-VISIBILITY.md` | Sunlight/shadow detection | Eclipse calculation, visual appearance |
| `docs/UPDATE-STRATEGY.md` | Real-time update architecture | Client-side calculation, 60 FPS |
| `docs/SATELLITE-CATEGORIES.md` | Satellite organization | Categories, filtering, CelesTrak sources |
| `docs/SATELLITE-EDGE-CASES.md` | Error handling | Invalid TLEs, performance issues |

---

## Key Library: satellite.js

**DO NOT IMPLEMENT SGP4 FROM SCRATCH.** Use the `satellite.js` library.

### Installation

```bash
npm install satellite.js
```

### Core Functions

```javascript
import {
    twoline2satrec,   // Parse TLE into satellite record
    propagate,        // Calculate position at given time
    gstime,           // Greenwich Mean Sidereal Time
    eciToGeodetic,    // ECI to lat/lon/alt conversion
    eciToEcf,         // ECI to ECEF conversion
    degreesLat,       // Radians to degrees (latitude)
    degreesLong       // Radians to degrees (longitude)
} from 'satellite.js';
```

### Basic Usage Pattern

```javascript
// 1. Parse TLE (once per satellite)
const satrec = twoline2satrec(tle.line1, tle.line2);

// 2. Propagate to current time (every frame)
const date = new Date();
const positionAndVelocity = propagate(satrec, date);

// 3. Convert to geodetic coordinates
const gmst = gstime(date);
const geodetic = eciToGeodetic(positionAndVelocity.position, gmst);

// 4. Extract lat/lon/alt
const latitude = degreesLat(geodetic.latitude);
const longitude = degreesLong(geodetic.longitude);
const altitude = geodetic.height;  // in km
```

---

## Key Formulas

### Orbital Period
```
T = 1440 / meanMotion  (minutes)

Where meanMotion is from TLE Line 2 (rev/day)
```

### Altitude from Mean Motion
```
a = (μ / n²)^(1/3)       Semi-major axis
altitude = a - 6371 km   Approximate altitude

Where:
  μ = 398600.4418 km³/s²
  n = meanMotion in rad/s
```

### Coverage Radius
```
ψ = arccos(R / (R + h))   Maximum Earth central angle
r = R × ψ                 Maximum ground radius

Where:
  R = 6371 km (Earth radius)
  h = satellite altitude
```

### Shadow Detection (Simplified)
```
IF (satellite · sunDirection) > 0:
    satellite is in sunlight
ELSE:
    perpDistance = |satellite - (satellite · sun) × sun|
    IF perpDistance < Earth_radius:
        satellite is in shadow
```

---

## Architecture Overview

### Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         DATA FLOW                                    │
└─────────────────────────────────────────────────────────────────────┘

1. LOAD PHASE (on startup)
   CelesTrak ──────────────→ Parse TLEs ──────────→ Initialize satrecs
   (HTTP fetch)              (text → objects)       (twoline2satrec)

2. RENDER LOOP (60 FPS)
   ┌─────────────────────────────────────────────────────────────────┐
   │                      requestAnimationFrame                       │
   │                              │                                   │
   │    ┌─────────────────────────┼─────────────────────────┐        │
   │    ↓                         ↓                         ↓        │
   │  Get current time      Calculate gmst        For each satellite │
   │  (Date.now())          (gstime)              ├─ propagate()     │
   │                                              ├─ eciToGeodetic()  │
   │                                              └─ Update Cesium    │
   │                                                                  │
   │    ↓                                                             │
   │  Cesium renders scene                                           │
   └─────────────────────────────────────────────────────────────────┘
```

### File Structure (Recommended)

```
worldwatch/
├── src/
│   ├── satellites/
│   │   ├── SatelliteManager.js     // Main satellite controller
│   │   ├── TLEParser.js            // TLE parsing and validation
│   │   ├── OrbitalCalculator.js    // SGP4 wrapper, coordinate conversion
│   │   ├── PathGenerator.js        // Orbital path/ground track generation
│   │   ├── CoverageCalculator.js   // Coverage cone calculations
│   │   ├── VisibilityCalculator.js // Sunlight/shadow detection
│   │   ├── SatelliteRenderer.js    // Cesium entity management
│   │   └── data/
│   │       ├── categories.json     // Satellite category definitions
│   │       └── notable.json        // Featured satellite metadata
│   └── ...
```

---

## Implementation Priorities

### Phase 4B-1: Core Functionality
1. TLE fetching from CelesTrak
2. TLE parsing with validation
3. SGP4 propagation using satellite.js
4. Basic Cesium satellite entities
5. Real-time position updates at 60 FPS

### Phase 4B-2: Visualization
1. Orbital path polylines
2. Ground track visualization
3. Coverage cone polygons
4. Satellite icons and labels

### Phase 4B-3: Features
1. Category filtering UI
2. Search functionality
3. Satellite info panel
4. Featured satellites sidebar

### Phase 4B-4: Performance
1. LOD (Level of Detail) by zoom
2. Frustum culling
3. Starlink sampling (limit to 200)
4. Performance monitoring

---

## CelesTrak Endpoints

### Primary TLE Sources

```javascript
const CELESTRAK_GROUPS = {
    // Priority 1 - Load immediately
    'stations': 'Space stations (ISS, Tiangong)',
    'visual': 'Brightest satellites',
    
    // Priority 2 - Load in background
    'gps-ops': 'GPS operational',
    'glo-ops': 'GLONASS operational',
    'galileo': 'Galileo constellation',
    'weather': 'Weather satellites',
    
    // Priority 3 - Load on demand
    'starlink': 'Starlink (sample only!)',
    'science': 'Science missions',
    'geo': 'Geostationary'
};

const TLE_URL = (group) => 
    `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`;
```

---

## Performance Targets

| Metric | Target | Maximum |
|--------|--------|---------|
| Frame rate | 60 FPS | 30 FPS min |
| Frame time | < 16 ms | < 33 ms |
| Satellites displayed | 500 | 1000 |
| SGP4 calc time | < 5 ms | < 15 ms |
| Memory usage | < 50 MB | < 100 MB |
| TLE load time | < 2 sec | < 5 sec |

---

## Testing Scenarios

### Functional Tests
1. **ISS tracking**: Position should match nasa.gov tracker
2. **GPS constellation**: Should show ~31 satellites at 20,200 km
3. **GEO satellite**: Should appear stationary
4. **Orbital period**: ISS should complete orbit in ~92 min

### Edge Case Tests
1. **Invalid TLE**: Should skip with warning
2. **Dateline crossing**: Path should split, not span globe
3. **Stale TLE**: Should show warning after 7 days
4. **5000+ satellites**: Should sample, not crash

### Performance Tests
1. **100 satellites at 60 FPS**: Should pass easily
2. **500 satellites at 60 FPS**: Should maintain
3. **1000 satellites**: May drop to 30 FPS
4. **Mobile device**: Should degrade gracefully

---

## Cesium Integration Notes

### Satellite Entity
```javascript
viewer.entities.add({
    id: `satellite-${noradId}`,
    name: satelliteName,
    position: new Cesium.CallbackProperty(() => {
        return Cesium.Cartesian3.fromDegrees(lon, lat, alt * 1000);
    }, false),
    point: {
        pixelSize: 8,
        color: Cesium.Color.LIME,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 1
    },
    label: {
        text: satelliteName,
        font: '12px sans-serif',
        pixelOffset: new Cesium.Cartesian2(10, 0),
        showBackground: true
    }
});
```

### Orbital Path
```javascript
viewer.entities.add({
    polyline: {
        positions: Cesium.Cartesian3.fromDegreesArrayHeights(pathPoints),
        width: 2,
        material: new Cesium.PolylineGlowMaterialProperty({
            color: Cesium.Color.CYAN,
            glowPower: 0.2
        })
    }
});
```

### Coverage Polygon
```javascript
viewer.entities.add({
    polygon: {
        hierarchy: Cesium.Cartesian3.fromDegreesArray(coveragePoints),
        material: Cesium.Color.CYAN.withAlpha(0.3),
        outline: true,
        outlineColor: Cesium.Color.CYAN
    }
});
```

---

## Error Handling Checklist

- [ ] Validate TLE checksums before use
- [ ] Handle propagation failures (satellite.js returns false)
- [ ] Check coordinate bounds (lat: ±90, lon: ±180)
- [ ] Implement TLE caching for offline/failure
- [ ] Add stale TLE warnings (> 7 days old)
- [ ] Limit satellite count for performance
- [ ] Handle network timeouts gracefully

---

## Questions for Implementation

If uncertain during implementation, consult documentation:

1. **TLE parsing details** → `docs/TLE-FORMAT.md`
2. **SGP4 algorithm** → `docs/SGP4-ALGORITHM.md`
3. **Path generation** → `docs/ORBITAL-PATHS.md`
4. **Coverage calculation** → `docs/COVERAGE-CONE.md`
5. **Shadow detection** → `docs/SATELLITE-VISIBILITY.md`
6. **Update frequency** → `docs/UPDATE-STRATEGY.md`
7. **Categories/filtering** → `docs/SATELLITE-CATEGORIES.md`
8. **Error handling** → `docs/SATELLITE-EDGE-CASES.md`

---

## Success Criteria for Phase 4B

- [ ] Satellites load from CelesTrak on app start
- [ ] ISS and featured satellites always visible
- [ ] Real-time position updates at smooth frame rate
- [ ] Orbital paths displayed for selected satellite
- [ ] Category filter UI functional
- [ ] Search by name/NORAD ID works
- [ ] Coverage cone shown on selection
- [ ] Invalid TLEs handled gracefully
- [ ] Performance acceptable with 500 satellites

---

## Next Phase

After Phase 4B implementation is complete, proceed to **Phase 5** (Claude Sonnet) for UI/UX improvements and the satellite info panel design.

---

*Documentation completed by Claude Opus 4.5 — Phase 4A*
*Ready for implementation by GPT Codex — Phase 4B*
