# Orbital Path Calculation Design

## Overview

Orbital paths visualize a satellite's trajectory around Earth. This document covers the design for generating and rendering orbital paths efficiently, including ground tracks (the projection of the orbit onto Earth's surface).

---

## Types of Orbital Visualizations

### 1. Orbital Path (3D)
The actual path through space, shown as a 3D polyline at satellite altitude.

```
       ╭────────────────────╮
      ╱                      ╲  ← Orbital path at ~400 km altitude
     ╱                        ╲
    ╱     🌍 EARTH 🌍          ╲
   ╱                            ╲
  ╱                              ╲
 ╱                                ╲
╰──────────────────────────────────╯
```

### 2. Ground Track (2D projected)
The path on Earth's surface directly below the satellite.

```
    ┌────────────────────────────────────────┐
    │     ╭──────╮     ╭──────╮     ╭────   │
    │    ╱        ╲   ╱        ╲   ╱        │  ← Ground track
    │   ╱          ╲ ╱          ╲ ╱          │
90°N├──╱────────────╳────────────╳──────────│
    │ ╱            ╱ ╲          ╱ ╲          │
    │╱            ╱   ╲        ╱   ╲         │
 0° ├────────────╱─────╲──────╱─────╲───────│
    │           ╱       ╲    ╱       ╲       │
    │          ╱         ╲  ╱         ╲      │
90°S├─────────╱───────────╲╱───────────╲────│
    └────────────────────────────────────────┘
   180°W                  0°                180°E
```

### 3. Future Path Prediction
Show where satellite will be in the next N minutes/hours.

---

## Orbital Period Calculations

### Formula
```
Period (T) = 2π × √(a³/μ)

Where:
  a = semi-major axis (km)
  μ = 398600.4418 km³/s² (Earth's gravitational parameter)
```

### From TLE Mean Motion
```
Period (T) = 1440 / mean_motion (minutes)

Example (ISS):
  Mean motion = 15.72 rev/day
  Period = 1440 / 15.72 = 91.6 minutes
```

### Typical Orbital Periods

| Satellite Type | Altitude | Period | Revolutions/Day |
|----------------|----------|--------|-----------------|
| ISS | 420 km | 92 min | 15.5 |
| Starlink | 550 km | 96 min | 15.0 |
| GPS | 20,200 km | 12 hours | 2.0 |
| Geostationary | 35,786 km | 24 hours | 1.0 |
| Molniya | Variable | 12 hours | 2.0 |

---

## Path Generation Algorithm

### Algorithm: Generate One Complete Orbit

```
FUNCTION generateOrbitalPath(tle, currentTime, numPoints):
    satrec = initializeSGP4(tle)
    period = calculateOrbitalPeriod(satrec)
    timeStep = period / numPoints
    
    points = []
    
    FOR i = 0 TO numPoints - 1:
        t = currentTime + (i * timeStep)
        position = propagateSGP4(satrec, t)
        
        IF position is valid:
            latLonAlt = convertToGeodetic(position)
            points.push({
                time: t,
                latitude: latLonAlt.latitude,
                longitude: latLonAlt.longitude,
                altitude: latLonAlt.altitude
            })
    
    RETURN points
```

### Number of Points Trade-off

| Points/Orbit | Time Step (ISS) | Accuracy | Performance |
|--------------|-----------------|----------|-------------|
| 60 | 91.6s | Low | Excellent |
| 120 | 45.8s | Medium | Good |
| 360 | 15.3s | High | Moderate |
| 720 | 7.6s | Very High | Slower |

**Recommendation**: 180-360 points per orbit (20-30 second intervals)

### Adaptive Resolution

Vary point density based on orbital characteristics:

```
FUNCTION calculateOptimalPoints(period, eccentricity):
    basePoints = 180
    
    // More points for longer periods
    IF period > 300 minutes:
        basePoints = 120  // GEO doesn't need many points
    ELSE IF period > 120 minutes:
        basePoints = 240
    
    // More points for elliptical orbits (varying speed)
    IF eccentricity > 0.1:
        basePoints = basePoints * (1 + eccentricity)
    
    RETURN Math.round(basePoints)
```

---

## Ground Track Generation

### Ground Track vs Orbital Path

| Aspect | Orbital Path | Ground Track |
|--------|--------------|--------------|
| Altitude | Actual altitude | 0 (on surface) |
| Coordinates | 3D (x, y, z) | 2D (lat, lon) |
| Use case | 3D globe view | 2D map overlay |
| Earth rotation | Not visible | Creates "drift" |

### Algorithm: Ground Track

```
FUNCTION generateGroundTrack(tle, startTime, duration, numPoints):
    satrec = initializeSGP4(tle)
    timeStep = duration / numPoints
    
    groundTrack = []
    
    FOR i = 0 TO numPoints:
        t = startTime + (i * timeStep)
        position = propagateSGP4(satrec, t)
        latLon = convertToGeodetic(position)
        
        groundTrack.push({
            latitude: latLon.latitude,
            longitude: latLon.longitude,
            time: t
        })
    
    RETURN handleDatelineCrossing(groundTrack)
```

### Why Ground Tracks Appear Wavy

Earth rotates during each orbit:
- Earth rotation: ~15°/hour
- ISS orbital period: ~92 minutes
- Earth rotates: ~23° during one ISS orbit
- Each pass is shifted 23° westward

---

## Handling Dateline Crossing

### The Problem

When longitude jumps from +180° to -180° (or vice versa), a naive polyline will draw a line across the entire map.

```
BAD:
Point A: lon = 179°
Point B: lon = -179°
Result: Line drawn from 179° to -179° (across entire map!)

GOOD:
Detect crossing, split into segments
```

### Algorithm: Split at Dateline

```
FUNCTION handleDatelineCrossing(points):
    segments = [[]]
    currentSegment = 0
    
    FOR i = 1 TO points.length - 1:
        prevLon = points[i-1].longitude
        currLon = points[i].longitude
        
        // Detect crossing (large longitude jump)
        IF Math.abs(currLon - prevLon) > 180:
            // Calculate intersection point at ±180°
            intersection = interpolateDatelineCrossing(
                points[i-1], points[i]
            )
            
            // Add intersection to current segment
            segments[currentSegment].push(intersection.before)
            
            // Start new segment
            currentSegment++
            segments[currentSegment] = [intersection.after]
        
        segments[currentSegment].push(points[i])
    
    RETURN segments  // Array of segment arrays
```

### Interpolation at Dateline

```
FUNCTION interpolateDatelineCrossing(pointA, pointB):
    // Determine which way we're crossing
    IF pointA.longitude > 0:
        crossLon = 180
    ELSE:
        crossLon = -180
    
    // Linear interpolation factor
    t = (crossLon - pointA.longitude) / 
        (pointB.longitude + 360 - pointA.longitude)
    
    crossLat = pointA.latitude + t * (pointB.latitude - pointA.latitude)
    
    RETURN {
        before: { lat: crossLat, lon: 180 },
        after: { lat: crossLat, lon: -180 }
    }
```

---

## Multi-Orbit Visualization

### Past and Future Orbits

```
FUNCTION generateMultiOrbitPath(tle, currentTime, orbitsBack, orbitsFwd):
    period = calculatePeriod(tle)
    
    startTime = currentTime - (orbitsBack * period)
    endTime = currentTime + (orbitsFwd * period)
    totalDuration = endTime - startTime
    
    // More points for longer durations
    numPoints = Math.round(totalDuration / 30000)  // ~30 sec intervals
    
    RETURN generatePath(tle, startTime, totalDuration, numPoints)
```

### Visual Differentiation

| Time Period | Visual Style | Purpose |
|-------------|--------------|---------|
| Past orbit | Dashed, dimmed | Show where it was |
| Current position | Bright point | Real-time location |
| Future orbit | Solid, bright | Show where it's going |

### Configuration Options

```javascript
const orbitDisplayConfig = {
    pastOrbits: 0.5,        // Show half orbit behind
    futureOrbits: 1.5,      // Show 1.5 orbits ahead
    pointsPerOrbit: 180,    // Resolution
    updateInterval: 10000,  // Recalculate every 10 seconds
    pathColor: '#00ff00',   // Green for active
    fadedColor: '#006600',  // Dimmed for past
}
```

---

## Cesium-Specific Considerations

### Polyline Entity

```javascript
// Cesium polyline for orbital path
viewer.entities.add({
    polyline: {
        positions: Cesium.Cartesian3.fromDegreesArrayHeights(
            flattenedPoints  // [lon, lat, alt, lon, lat, alt, ...]
        ),
        width: 2,
        material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.2,
            color: Cesium.Color.CYAN
        }),
        clampToGround: false  // Important: path is at altitude!
    }
});
```

### SampledPositionProperty for Animation

Better approach for moving satellites:

```javascript
const positionProperty = new Cesium.SampledPositionProperty();

for (const point of pathPoints) {
    const time = Cesium.JulianDate.fromDate(point.time);
    const position = Cesium.Cartesian3.fromDegrees(
        point.longitude, 
        point.latitude, 
        point.altitude * 1000  // Convert km to meters
    );
    positionProperty.addSample(time, position);
}

// Set interpolation for smooth movement
positionProperty.setInterpolationOptions({
    interpolationDegree: 5,
    interpolationAlgorithm: Cesium.LagrangePolynomialApproximation
});
```

### Performance: Entity vs Primitive

| Approach | Pros | Cons | Best For |
|----------|------|------|----------|
| Entity | Easy API, auto-updates | Slower, more memory | Few satellites |
| Primitive | Fast, low memory | Complex API | Many satellites |

**Recommendation**: Use Entity for up to 100 satellites, Primitive for more.

---

## Interpolation Between Points

### Linear Interpolation (Simple)

```
FUNCTION interpolateLinear(point1, point2, t):
    // t = 0 at point1, t = 1 at point2
    RETURN {
        latitude: point1.lat + t * (point2.lat - point1.lat),
        longitude: point1.lon + t * (point2.lon - point1.lon),
        altitude: point1.alt + t * (point2.alt - point1.alt)
    }
```

**Problem**: Orbits are curves, linear creates "corners" with few points.

### Great Circle Interpolation (Better)

For ground tracks, interpolate along great circle:

```
FUNCTION interpolateGreatCircle(point1, point2, t):
    // Convert to radians
    lat1 = toRadians(point1.lat)
    lon1 = toRadians(point1.lon)
    lat2 = toRadians(point2.lat)
    lon2 = toRadians(point2.lon)
    
    // Angular distance
    d = acos(sin(lat1)*sin(lat2) + cos(lat1)*cos(lat2)*cos(lon2-lon1))
    
    // Interpolation
    A = sin((1-t)*d) / sin(d)
    B = sin(t*d) / sin(d)
    
    x = A*cos(lat1)*cos(lon1) + B*cos(lat2)*cos(lon2)
    y = A*cos(lat1)*sin(lon1) + B*cos(lat2)*sin(lon2)
    z = A*sin(lat1) + B*sin(lat2)
    
    RETURN {
        latitude: toDegrees(atan2(z, sqrt(x*x + y*y))),
        longitude: toDegrees(atan2(y, x))
    }
```

### Cesium Built-in Interpolation

Use Cesium's interpolation algorithms:
- `Cesium.LinearApproximation` - Fast, simple
- `Cesium.LagrangePolynomialApproximation` - Smooth curves
- `Cesium.HermitePolynomialApproximation` - Smoothest, needs velocity

---

## Real-Time Path Updates

### Strategy: Sliding Window

Don't recalculate entire path every frame. Use a sliding window:

```
FUNCTION updatePathRealtime(existingPath, currentTime):
    // Remove points too far in the past
    WHILE existingPath[0].time < currentTime - pastWindow:
        existingPath.shift()
    
    // Add points to future if needed
    lastPoint = existingPath[existingPath.length - 1]
    WHILE lastPoint.time < currentTime + futureWindow:
        nextTime = lastPoint.time + timeStep
        nextPoint = propagateToTime(nextTime)
        existingPath.push(nextPoint)
        lastPoint = nextPoint
    
    RETURN existingPath
```

### Update Frequency

| Update Type | Frequency | Purpose |
|-------------|-----------|---------|
| Satellite position | 60 FPS | Smooth movement |
| Orbital path | Every 10-30 sec | Path visualization |
| Full recalculation | Every 5 min | Accumulated error correction |

---

## Memory Considerations

### Memory per Satellite

```
Path point: 
  - latitude: 8 bytes (float64)
  - longitude: 8 bytes (float64)
  - altitude: 8 bytes (float64)
  - time: 8 bytes (Date)
  Total: ~32 bytes per point

360 points/orbit × 32 bytes = 11.5 KB per satellite
100 satellites = 1.15 MB
1000 satellites = 11.5 MB
```

### Memory Optimization

1. **Store positions as Float32**: Half the memory, sufficient precision
2. **Don't store time for static paths**: Calculate from index
3. **Share path data**: Starlink satellites have similar orbits
4. **Lazy loading**: Generate paths only when satellite is selected

---

## Algorithm Summary

### Recommended Implementation

```
CONFIGURATION:
  - Points per orbit: 180 (for LEO), 120 (for GEO)
  - Past display: 0.5 orbits
  - Future display: 1.5 orbits
  - Update interval: 10 seconds
  - Dateline handling: Split segments

INITIALIZATION:
  FOR each satellite:
    1. Parse TLE, initialize satrec
    2. Calculate orbital period
    3. Generate initial path (2 orbits of points)
    4. Handle dateline crossings
    5. Create Cesium entity/primitive

RUNTIME:
  Every frame:
    1. Update satellite position (SGP4)
    2. Update Cesium entity position
  
  Every 10 seconds:
    1. Extend path forward (add new points)
    2. Trim path backward (remove old points)
    3. Update Cesium polyline

ON SATELLITE SELECT:
  1. Generate detailed path (more points)
  2. Show path with glow effect
  3. Display orbital parameters
```

---

## Testing Scenarios

### Verification Tests

1. **ISS orbit**: Should complete one orbit in ~92 minutes
2. **GPS orbit**: Should be at ~20,200 km altitude
3. **GEO satellite**: Should appear stationary
4. **Polar orbit**: Ground track should pass over poles
5. **Dateline crossing**: No lines across map

### Edge Cases

1. **Highly elliptical orbit (Molniya)**: Varying altitude along path
2. **Near-equatorial orbit**: Minimal latitude variation
3. **Retrograde orbit**: Ground track moves east to west
4. **Decaying satellite**: Altitude decreasing
