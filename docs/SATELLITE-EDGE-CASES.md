# Satellite Edge Cases and Error Handling

## Overview

This document identifies potential issues, edge cases, and error scenarios that must be handled gracefully in the satellite tracking implementation.

---

## TLE Data Issues

### 1. Invalid TLE Format

**Problem**: Malformed TLE strings that fail parsing.

```
VALID TLE:
1 25544U 98067A   23001.50000000  .00016717  00000-0  10270-3 0  9004
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391 12345

INVALID EXAMPLES:
- Missing line 2
- Wrong number of characters
- Non-numeric characters in numeric fields
- Checksum mismatch
- Line number mismatch (both say "1")
```

**Solution**:

```javascript
function validateTLE(line1, line2) {
    const errors = [];
    
    // Check line lengths
    if (line1.length !== 69) errors.push('Line 1 wrong length');
    if (line2.length !== 69) errors.push('Line 2 wrong length');
    
    // Check line numbers
    if (line1[0] !== '1') errors.push('Line 1 must start with 1');
    if (line2[0] !== '2') errors.push('Line 2 must start with 2');
    
    // Check satellite numbers match
    const satNum1 = line1.substring(2, 7).trim();
    const satNum2 = line2.substring(2, 7).trim();
    if (satNum1 !== satNum2) errors.push('Satellite numbers do not match');
    
    // Validate checksum
    if (!validateChecksum(line1)) errors.push('Line 1 checksum invalid');
    if (!validateChecksum(line2)) errors.push('Line 2 checksum invalid');
    
    // Check mean motion is reasonable (0.035 - 18.0 rev/day)
    const meanMotion = parseFloat(line2.substring(52, 63));
    if (meanMotion < 0.035 || meanMotion > 18.0) {
        errors.push(`Mean motion out of range: ${meanMotion}`);
    }
    
    return {
        valid: errors.length === 0,
        errors
    };
}

function validateChecksum(line) {
    let sum = 0;
    for (let i = 0; i < 68; i++) {
        const char = line[i];
        if (char >= '0' && char <= '9') {
            sum += parseInt(char);
        } else if (char === '-') {
            sum += 1;
        }
    }
    const expected = sum % 10;
    const actual = parseInt(line[68]);
    return expected === actual;
}
```

### 2. Expired/Stale TLEs

**Problem**: TLEs degrade in accuracy over time.

| Time Since Epoch | Typical Error (LEO) | Action |
|------------------|---------------------|--------|
| < 1 day | < 5 km | Normal use |
| 1-3 days | 5-15 km | Acceptable |
| 3-7 days | 15-50 km | Warning |
| > 7 days | > 50 km | Stale warning |
| > 30 days | > 200 km | Reject/refresh |

**Solution**:

```javascript
function checkTLEAge(tle) {
    const epochYear = parseInt(tle.line1.substring(18, 20));
    const epochDay = parseFloat(tle.line1.substring(20, 32));
    
    // Convert epoch to Date
    const fullYear = epochYear > 56 ? 1900 + epochYear : 2000 + epochYear;
    const epochDate = new Date(fullYear, 0, 1);
    epochDate.setDate(epochDay);
    
    const ageInDays = (Date.now() - epochDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (ageInDays > 30) {
        return { status: 'expired', ageInDays, message: 'TLE is over 30 days old' };
    } else if (ageInDays > 7) {
        return { status: 'stale', ageInDays, message: 'TLE accuracy may be reduced' };
    } else if (ageInDays > 3) {
        return { status: 'warning', ageInDays, message: 'Consider refreshing TLE' };
    }
    return { status: 'fresh', ageInDays, message: 'TLE is current' };
}
```

### 3. Decayed Satellites

**Problem**: Satellite has re-entered atmosphere but TLE still exists.

**Indicators**:
- Very low mean motion trend (increasing drag)
- Altitude below ~150 km
- NORAD decay flag (in supplemental data)

**Solution**:

```javascript
function checkForDecay(satellite) {
    // Very low altitude indicates imminent decay
    const altitude = estimateAltitude(satellite);
    if (altitude < 150) {
        return {
            decayed: true,
            reason: `Extremely low altitude: ${altitude.toFixed(0)} km`
        };
    }
    
    // High first derivative of mean motion indicates rapid decay
    const ndot = parseFloat(satellite.line1.substring(33, 43));
    if (ndot > 0.001) {
        return {
            decayed: false,
            decaying: true,
            reason: 'Satellite is decaying rapidly'
        };
    }
    
    return { decayed: false, decaying: false };
}
```

---

## SGP4 Calculation Errors

### 1. Propagation Failure

**Problem**: SGP4 returns invalid results for certain inputs.

```javascript
// satellite.js returns false for position if error occurs
const positionAndVelocity = propagate(satrec, date);

if (positionAndVelocity.position === false) {
    // Propagation failed
}
```

**Causes**:
- Satellite has decayed
- Time too far from epoch
- Invalid TLE elements
- Numerical instability (rare edge cases)

**Solution**:

```javascript
function safePropagation(satellite, date) {
    try {
        const result = propagate(satellite.satrec, date);
        
        if (result.position === false) {
            console.warn(`Propagation failed for ${satellite.name}`);
            satellite.status = 'error';
            satellite.lastError = 'Propagation failure';
            return null;
        }
        
        // Additional sanity checks
        const pos = result.position;
        const distance = Math.sqrt(pos.x**2 + pos.y**2 + pos.z**2);
        
        // Should be at least above Earth's surface (6371 km)
        if (distance < 6371) {
            console.warn(`${satellite.name}: Position inside Earth!`);
            return null;
        }
        
        // Should be below reasonable GEO+ altitude (50,000 km)
        if (distance > 50000) {
            console.warn(`${satellite.name}: Position unreasonably far`);
            return null;
        }
        
        return result;
    } catch (error) {
        console.error(`Exception propagating ${satellite.name}:`, error);
        satellite.status = 'error';
        satellite.lastError = error.message;
        return null;
    }
}
```

### 2. Time-Related Edge Cases

**Problem**: Extreme time values cause issues.

```javascript
// Edge cases to handle:
// 1. Time before TLE epoch (backward propagation)
// 2. Time far in the future (accumulated errors)
// 3. Leap seconds
// 4. Dates before 1957 (no satellites existed)
// 5. JavaScript Date limitations

function validatePropagationTime(date, tleEpoch) {
    const daysSinceEpoch = (date - tleEpoch) / (1000 * 60 * 60 * 24);
    
    if (daysSinceEpoch < -365) {
        return { valid: false, reason: 'Cannot propagate more than 1 year backward' };
    }
    
    if (daysSinceEpoch > 365) {
        return { valid: false, reason: 'Cannot propagate more than 1 year forward' };
    }
    
    if (date.getFullYear() < 1957) {
        return { valid: false, reason: 'No satellites existed before 1957' };
    }
    
    return { valid: true, daysSinceEpoch };
}
```

---

## Coordinate System Edge Cases

### 1. Dateline Crossing

**Problem**: Longitude wrapping from +180° to -180° causes rendering issues.

**Symptoms**:
- Orbital path line drawn across entire globe
- Coverage circle split incorrectly
- Ground track discontinuity

**Solution**: (See ORBITAL-PATHS.md for detailed algorithm)

```javascript
function normalizeCoordinates(positions) {
    const segments = [];
    let currentSegment = [positions[0]];
    
    for (let i = 1; i < positions.length; i++) {
        const prev = positions[i - 1];
        const curr = positions[i];
        
        // Detect dateline crossing
        if (Math.abs(curr.longitude - prev.longitude) > 180) {
            // End current segment, start new one
            segments.push(currentSegment);
            currentSegment = [];
        }
        
        currentSegment.push(curr);
    }
    
    segments.push(currentSegment);
    return segments;
}
```

### 2. Polar Regions

**Problem**: Coordinates behave strangely near poles.

**Issues**:
- Longitude becomes meaningless at exactly 90° latitude
- Coverage circles near poles wrap oddly
- Map projections distort heavily

**Solution**:

```javascript
function handlePolarCoordinates(lat, lon) {
    // Clamp latitude to valid range
    lat = Math.max(-89.999, Math.min(89.999, lat));
    
    // At extreme latitudes, longitude precision matters less
    if (Math.abs(lat) > 89) {
        // Round longitude to reduce jitter
        lon = Math.round(lon);
    }
    
    return { lat, lon };
}
```

### 3. Sub-Satellite Point Calculation

**Problem**: Ground position directly below satellite.

```javascript
function getSubsatellitePoint(position) {
    const geodetic = eciToGeodetic(position, gmst);
    
    return {
        latitude: geodetic.latitude * RAD_TO_DEG,
        longitude: geodetic.longitude * RAD_TO_DEG
        // Note: altitude is satellite altitude, not 0
    };
}
```

---

## Special Orbit Types

### 1. Geostationary Satellites

**Problem**: GEO satellites should appear stationary but may drift slightly.

```javascript
function handleGeostationarySatellite(satellite) {
    const meanMotion = satellite.meanMotion;  // rev/day
    
    // GEO satellites orbit once per sidereal day (~1.0027 rev/day)
    const isGEO = meanMotion > 0.99 && meanMotion < 1.01;
    
    if (isGEO) {
        // These satellites should appear nearly stationary
        // Their "motion" is mostly small drift corrections
        satellite.isGeostationary = true;
        satellite.updateFrequency = 'low';  // Update less often
        
        // Lock to nominal position for display stability
        satellite.showDriftWarning = false;
    }
    
    return isGEO;
}
```

### 2. Highly Elliptical Orbits (HEO)

**Problem**: Satellites like Molniya have extreme altitude variations.

```javascript
function handleHEO(satellite) {
    const eccentricity = satellite.eccentricity;
    
    if (eccentricity > 0.5) {
        satellite.isHEO = true;
        
        // Calculate apogee and perigee
        const a = satellite.semiMajorAxis;
        satellite.apogee = a * (1 + eccentricity) - EARTH_RADIUS;  // ~40,000 km
        satellite.perigee = a * (1 - eccentricity) - EARTH_RADIUS; // ~500 km
        
        // These need more orbital path points due to varying speed
        satellite.pathPointsMultiplier = 2;
    }
}
```

### 3. Sun-Synchronous Orbits

**Problem**: These orbits precess to maintain constant sun angle.

```javascript
function isSunSynchronous(satellite) {
    const inclination = satellite.inclination;
    const altitude = estimateAltitude(satellite);
    
    // Sun-synchronous orbits have specific inclination for each altitude
    // Typically 96-99° inclination for 500-900 km altitude
    if (inclination > 95 && inclination < 100 && altitude > 400 && altitude < 1000) {
        satellite.isSunSynchronous = true;
        satellite.localSolarTime = calculateLocalSolarTime(satellite);
    }
}
```

---

## Performance Edge Cases

### 1. Too Many Satellites

**Problem**: Attempting to render 5000+ satellites crashes browser.

```javascript
const MAX_SATELLITES = 1000;
const STARLINK_SAMPLE_SIZE = 200;

function enforceSatelliteLimits(satellites) {
    if (satellites.length > MAX_SATELLITES) {
        console.warn(`Too many satellites (${satellites.length}), limiting to ${MAX_SATELLITES}`);
        
        // Keep featured satellites, sample the rest
        const featured = satellites.filter(s => s.featured);
        const others = satellites.filter(s => !s.featured);
        
        const sampled = sampleArray(others, MAX_SATELLITES - featured.length);
        return [...featured, ...sampled];
    }
    return satellites;
}
```

### 2. Memory Leaks

**Problem**: Orbital paths accumulate without cleanup.

```javascript
class SatelliteManager {
    constructor() {
        this.pathCache = new Map();
        this.maxCachedPaths = 50;
    }
    
    getOrCreatePath(satellite) {
        if (this.pathCache.has(satellite.noradId)) {
            return this.pathCache.get(satellite.noradId);
        }
        
        // Evict old entries if at capacity
        if (this.pathCache.size >= this.maxCachedPaths) {
            const oldestKey = this.pathCache.keys().next().value;
            this.destroyPath(oldestKey);
            this.pathCache.delete(oldestKey);
        }
        
        const path = this.createPath(satellite);
        this.pathCache.set(satellite.noradId, path);
        return path;
    }
    
    destroyPath(noradId) {
        const path = this.pathCache.get(noradId);
        if (path && path.entity) {
            viewer.entities.remove(path.entity);
        }
    }
}
```

### 3. Frame Rate Drops

**Problem**: Sudden FPS drops when many satellites become visible.

```javascript
let frameTimeHistory = [];
const LOW_FPS_THRESHOLD = 24;

function monitorPerformance() {
    const avgFrameTime = average(frameTimeHistory);
    const currentFPS = 1000 / avgFrameTime;
    
    if (currentFPS < LOW_FPS_THRESHOLD) {
        // Reduce satellite count
        reduceVisibleSatellites();
        
        // Disable expensive features
        disableOrbitalPaths();
        disableCoverageCones();
        
        console.warn(`Low FPS (${currentFPS.toFixed(1)}), reducing quality`);
    }
}
```

---

## Network and Data Errors

### 1. CelesTrak Unavailable

**Problem**: Can't fetch fresh TLE data.

```javascript
async function fetchTLEWithFallback(category) {
    try {
        // Try primary source
        const response = await fetch(
            `https://celestrak.org/NORAD/elements/gp.php?GROUP=${category}&FORMAT=tle`,
            { timeout: 10000 }
        );
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        
        return await response.text();
    } catch (error) {
        console.warn(`CelesTrak failed: ${error.message}`);
        
        // Try cached data
        const cached = localStorage.getItem(`tle-cache-${category}`);
        if (cached) {
            console.log('Using cached TLE data');
            return cached;
        }
        
        // Try backup source
        try {
            const backup = await fetch(`/api/tle/${category}`);
            return await backup.text();
        } catch {
            throw new Error(`All TLE sources failed for ${category}`);
        }
    }
}
```

### 2. Malformed API Response

**Problem**: CelesTrak returns unexpected format.

```javascript
function parseTLEResponse(text) {
    const lines = text.split('\n').filter(l => l.trim());
    const satellites = [];
    
    for (let i = 0; i < lines.length; i += 3) {
        try {
            const name = lines[i]?.trim();
            const line1 = lines[i + 1]?.trim();
            const line2 = lines[i + 2]?.trim();
            
            if (!name || !line1 || !line2) {
                console.warn(`Incomplete TLE at line ${i}`);
                continue;
            }
            
            if (!line1.startsWith('1 ') || !line2.startsWith('2 ')) {
                console.warn(`Invalid TLE format at line ${i}`);
                continue;
            }
            
            const validation = validateTLE(line1, line2);
            if (!validation.valid) {
                console.warn(`TLE validation failed for ${name}:`, validation.errors);
                continue;
            }
            
            satellites.push({ name, line1, line2 });
        } catch (error) {
            console.error(`Error parsing TLE at line ${i}:`, error);
        }
    }
    
    return satellites;
}
```

---

## User Input Edge Cases

### 1. Invalid NORAD ID Search

```javascript
function searchByNoradId(id) {
    // Validate input
    const numericId = parseInt(id, 10);
    
    if (isNaN(numericId)) {
        return { error: 'NORAD ID must be a number' };
    }
    
    if (numericId < 1 || numericId > 99999) {
        return { error: 'NORAD ID must be between 1 and 99999' };
    }
    
    const satellite = satellites.find(s => s.noradId === numericId);
    
    if (!satellite) {
        return { error: `No satellite found with NORAD ID ${numericId}` };
    }
    
    return { satellite };
}
```

### 2. Custom TLE Input

```javascript
function importCustomTLE(line1, line2, name = 'Custom Satellite') {
    // Clean input
    line1 = line1.trim().toUpperCase();
    line2 = line2.trim().toUpperCase();
    
    // Validate
    const validation = validateTLE(line1, line2);
    if (!validation.valid) {
        throw new Error(`Invalid TLE: ${validation.errors.join(', ')}`);
    }
    
    // Check for duplicate
    const satNum = parseInt(line1.substring(2, 7));
    if (satellites.some(s => s.noradId === satNum)) {
        throw new Error(`Satellite ${satNum} already exists`);
    }
    
    // Create satellite
    const satellite = createSatellite({ name, line1, line2 });
    satellites.push(satellite);
    
    return satellite;
}
```

---

## Error Recovery Strategies

### Graceful Degradation

```javascript
const qualityLevels = {
    HIGH: { satellites: 1000, paths: true, coverage: true, shadows: true },
    MEDIUM: { satellites: 500, paths: true, coverage: true, shadows: false },
    LOW: { satellites: 200, paths: false, coverage: false, shadows: false },
    MINIMAL: { satellites: 50, paths: false, coverage: false, shadows: false }
};

function degradeGracefully(reason) {
    console.warn(`Degrading quality: ${reason}`);
    
    switch (currentQuality) {
        case 'HIGH': setQuality('MEDIUM'); break;
        case 'MEDIUM': setQuality('LOW'); break;
        case 'LOW': setQuality('MINIMAL'); break;
        case 'MINIMAL': 
            alert('Performance issues detected. Try refreshing the page.');
            break;
    }
}
```

### Error Reporting

```javascript
function reportError(error, context) {
    const report = {
        timestamp: new Date().toISOString(),
        error: error.message,
        stack: error.stack,
        context,
        userAgent: navigator.userAgent,
        memory: performance?.memory?.usedJSHeapSize,
        satelliteCount: satellites.length
    };
    
    // Log locally
    console.error('Error Report:', report);
    
    // Could send to analytics service
    // analytics.trackError(report);
}
```

---

## Summary Checklist

### Must Handle
- [ ] Invalid TLE format (skip with warning)
- [ ] Stale TLE data (warn user)
- [ ] Propagation failures (hide satellite)
- [ ] Dateline crossing (split paths)
- [ ] Too many satellites (enforce limits)
- [ ] Network failures (use cache)

### Should Handle
- [ ] Decayed satellites (mark/filter)
- [ ] Geostationary special display
- [ ] HEO altitude variations
- [ ] Memory cleanup
- [ ] Performance monitoring

### Nice to Have
- [ ] Automatic quality adjustment
- [ ] Error analytics
- [ ] Graceful degradation
- [ ] Custom TLE validation
