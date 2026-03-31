# Coverage Cone Calculation Design

## Overview

The coverage cone (or footprint) represents the area on Earth's surface that a satellite can "see" or communicate with at any given moment. This is critical for communication satellites, imaging satellites, and understanding satellite capabilities.

---

## Geometry Fundamentals

### The Coverage Problem

```
                    🛰️ Satellite
                   ╱ │ ╲
                  ╱  │  ╲  ← Half-angle θ (beam width)
                 ╱   │   ╲
                ╱    │    ╲
               ╱     │     ╲
              ╱      │ h    ╲  ← Altitude
             ╱       │       ╲
    ────────●────────●────────●────────
           ╱    r    │    r    ╲
          ╱          │          ╲  ← Earth surface
         ╱           │           ╲
        ╱            ↓            ╲
       ●─────────────●─────────────●
                     │
                Subsatellite
                   Point
```

### Key Variables

| Variable | Description | Typical Values |
|----------|-------------|----------------|
| R | Earth radius | 6,371 km |
| h | Satellite altitude | 400-36,000 km |
| θ | Half-angle (beam width) | 5° - 80° |
| r | Ground coverage radius | Calculated |
| ψ | Earth central angle | Calculated |

---

## Coverage Radius Calculation

### Maximum Theoretical Coverage

The maximum coverage occurs when the satellite can see to the horizon (grazing angle = 0°):

```
Maximum Earth Central Angle:
ψ_max = arccos(R / (R + h))

Maximum Ground Radius:
r_max = R × ψ_max (in km, ψ in radians)
```

### Examples of Maximum Coverage

| Satellite | Altitude (h) | ψ_max | r_max |
|-----------|--------------|-------|-------|
| ISS | 420 km | 19.2° | 2,136 km |
| Starlink | 550 km | 21.8° | 2,423 km |
| GPS | 20,200 km | 70.5° | 7,835 km |
| GEO | 35,786 km | 81.3° | 9,035 km |

### Practical Coverage (with Beam Width)

For a specific antenna beam width θ:

```
Step 1: Calculate elevation angle at edge
η = arcsin((R / (R + h)) × cos(θ)) - θ

Step 2: Calculate Earth central angle
ψ = 90° - η - θ

Step 3: Calculate ground radius
r = R × ψ (radians) × (π/180)
```

### Simplified Formula (for small angles)

For LEO satellites with narrow beams:

```
r ≈ h × tan(θ)

Example: ISS with 60° half-angle
r ≈ 420 × tan(60°) ≈ 727 km
```

---

## Coverage Types

### 1. Horizon Coverage (Visibility)

Can the satellite be seen at all from a ground point?

```
FUNCTION canSeeFromGround(satPosition, groundPosition):
    distance = calculateDistance(satPosition, groundPosition)
    elevation = calculateElevationAngle(satPosition, groundPosition)
    
    // Must be above horizon
    RETURN elevation > 0
```

### 2. Communication Coverage (Signal Quality)

Is the elevation angle sufficient for good signal?

```
Minimum elevation for communication: ~10°
(Atmosphere attenuates signals at low angles)

FUNCTION hasGoodSignal(satPosition, groundPosition):
    elevation = calculateElevationAngle(satPosition, groundPosition)
    RETURN elevation > 10°  // Degrees
```

### 3. Imaging Coverage (Nadir Pointing)

Area directly visible for Earth observation:

```
Typical imaging swath width: 10-100 km
Much narrower than communication coverage
```

---

## Generating Coverage Polygon

### Algorithm: Circle of Points

```
FUNCTION generateCoveragePolygon(satLat, satLon, satAlt, halfAngle):
    // Calculate ground radius
    R = 6371  // Earth radius in km
    
    // Earth central angle for this coverage
    // Using spherical geometry
    centralAngle = calculateCentralAngle(R, satAlt, halfAngle)
    
    // Generate points around subsatellite point
    numPoints = 72  // 5° increments
    polygon = []
    
    FOR bearing = 0 TO 360 STEP (360 / numPoints):
        point = calculateDestination(satLat, satLon, centralAngle, bearing)
        polygon.push(point)
    
    // Close the polygon
    polygon.push(polygon[0])
    
    RETURN polygon
```

### Destination Point Calculation

Given a starting point, angular distance, and bearing:

```
FUNCTION calculateDestination(lat1, lon1, angularDistance, bearing):
    // Convert to radians
    φ1 = toRadians(lat1)
    λ1 = toRadians(lon1)
    θ = toRadians(bearing)
    δ = toRadians(angularDistance)
    
    // Calculate destination
    φ2 = asin(sin(φ1) × cos(δ) + cos(φ1) × sin(δ) × cos(θ))
    λ2 = λ1 + atan2(
        sin(θ) × sin(δ) × cos(φ1),
        cos(δ) - sin(φ1) × sin(φ2)
    )
    
    RETURN {
        latitude: toDegrees(φ2),
        longitude: toDegrees(λ2)
    }
```

---

## Elevation Angle Calculation

### From Ground Observer to Satellite

```
FUNCTION calculateElevationAngle(groundLat, groundLon, satLat, satLon, satAlt):
    R = 6371  // Earth radius
    
    // Convert to Earth-centered coordinates
    groundPos = latLonToXYZ(groundLat, groundLon, 0)
    satPos = latLonToXYZ(satLat, satLon, satAlt)
    
    // Vector from ground to satellite
    dx = satPos.x - groundPos.x
    dy = satPos.y - groundPos.y
    dz = satPos.z - groundPos.z
    
    // Distance
    range = sqrt(dx² + dy² + dz²)
    
    // Local Up vector at ground position
    upX = groundPos.x / R
    upY = groundPos.y / R
    upZ = groundPos.z / R
    
    // Dot product gives cos(zenith angle)
    cosZenith = (dx×upX + dy×upY + dz×upZ) / range
    
    // Elevation = 90° - zenith angle
    elevation = 90 - toDegrees(acos(cosZenith))
    
    RETURN elevation
```

### Minimum Usable Elevation

| Application | Min Elevation | Reason |
|-------------|--------------|--------|
| Visibility | 0° | Geometric horizon |
| Communication | 10° | Atmospheric interference |
| High-quality signal | 25° | Reduced path loss |
| Precise positioning | 15° | Multipath reduction |

---

## Dynamic Coverage (Moving Satellite)

### Real-Time Footprint

The coverage cone moves with the satellite:

```
FUNCTION updateCoverageFootprint(satellite, time):
    // Get current satellite position
    position = propagateSGP4(satellite.satrec, time)
    geodetic = convertToGeodetic(position)
    
    // Generate new coverage polygon
    coverage = generateCoveragePolygon(
        geodetic.latitude,
        geodetic.longitude,
        geodetic.altitude,
        satellite.halfAngle || 60  // Default 60° half-angle
    )
    
    RETURN coverage
```

### Update Strategy

| Update Frequency | Use Case |
|------------------|----------|
| Every frame (60 FPS) | Smooth animation |
| Every second | Near real-time display |
| Every 10 seconds | Performance optimization |

**Recommendation**: Update coverage every 1-2 seconds (imperceptible lag).

---

## Special Cases

### 1. Polar Orbit Coverage

When satellite passes near poles:
- Coverage circle may extend past pole
- Handle latitude > 90° by wrapping

```
FUNCTION normalizeLatitude(lat):
    IF lat > 90:
        lat = 180 - lat
        // Also flip longitude by 180°
    ELSE IF lat < -90:
        lat = -180 - lat
    RETURN lat
```

### 2. Geostationary Coverage

GEO satellites are fixed relative to Earth:
- Coverage is constant (same polygon always)
- Can cover ~1/3 of Earth's surface
- Cannot see high latitudes (>81°) well

```
GEO Coverage:
  Altitude: 35,786 km
  Max Earth central angle: 81.3°
  Visible latitude range: ~±70°
  
Note: Three GEO satellites can cover almost entire Earth
      except polar regions
```

### 3. Coverage Near Equator vs Poles

Projection distortion affects visualization:

```
Near Equator:
  - Coverage appears roughly circular
  - Minimal distortion

Near Poles:
  - Coverage appears stretched on 2D maps
  - Use proper geodesic calculations
```

---

## Cesium Implementation

### Coverage Polygon Entity

```javascript
// Create coverage polygon in Cesium
const coverageEntity = viewer.entities.add({
    polygon: {
        hierarchy: new Cesium.CallbackProperty(() => {
            const points = calculateCoveragePoints(satellite);
            return new Cesium.PolygonHierarchy(
                Cesium.Cartesian3.fromDegreesArray(flattenPoints(points))
            );
        }, false),
        
        material: Cesium.Color.CYAN.withAlpha(0.3),
        outline: true,
        outlineColor: Cesium.Color.CYAN,
        outlineWidth: 2,
        
        // Options for rendering
        height: 0,              // On ground
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    }
});
```

### Performance Optimization

```javascript
// Pre-calculate coverage polygon, update less frequently
let cachedCoverage = null;
let lastUpdateTime = 0;

function getCoverage(satellite, currentTime) {
    // Update every 2 seconds
    if (currentTime - lastUpdateTime > 2000) {
        cachedCoverage = calculateCoveragePolygon(satellite);
        lastUpdateTime = currentTime;
    }
    return cachedCoverage;
}
```

### 3D Coverage Cone (Volumetric)

For true 3D visualization:

```javascript
// Create cone from satellite to ground
const coneEntity = viewer.entities.add({
    cylinder: {
        length: satellite.altitude * 1000,  // meters
        topRadius: 0,
        bottomRadius: coverageRadius * 1000,
        material: Cesium.Color.CYAN.withAlpha(0.2),
        outline: true,
        outlineColor: Cesium.Color.CYAN
    },
    position: satellitePosition,
    orientation: Cesium.Transforms.headingPitchRollQuaternion(
        satellitePosition,
        new Cesium.HeadingPitchRoll(0, Math.PI, 0)  // Point down
    )
});
```

---

## Coverage by Satellite Type

### Communication Satellites (Starlink, OneWeb)

```
Typical configuration:
  - Altitude: 550 km (Starlink), 1,200 km (OneWeb)
  - Beam width: 40-60° half-angle
  - Multiple spot beams within main beam
  - Ground radius: ~400-600 km per spot beam

Total visible area ≈ 2,500 km diameter
Usable coverage ≈ 500-1000 km diameter (per user beam)
```

### Imaging Satellites (Landsat, WorldView)

```
Typical configuration:
  - Altitude: 400-800 km
  - Very narrow beam (nadir pointing)
  - Swath width: 10-100 km

Coverage is a thin strip under satellite path
```

### GPS Satellites

```
Configuration:
  - Altitude: 20,200 km
  - Broad coverage (Earth-facing antenna)
  - Each satellite covers ~1/3 of Earth
  - 4 satellites visible from any point

Ground radius: ~7,800 km
```

### Weather Satellites (GOES, Himawari)

```
Geostationary configuration:
  - Altitude: 35,786 km
  - Full-disk Earth imaging
  - Coverage: Hemisphere

Ground radius: ~9,000 km
Can see entire hemisphere from equator to ~70° latitude
```

---

## Signal Strength Visualization

### Concentric Coverage Rings

Show signal strength decreasing with distance:

```
FUNCTION generateCoverageRings(satLat, satLon, satAlt, maxAngle):
    rings = []
    
    FOR fraction = 0.25 TO 1.0 STEP 0.25:
        angle = maxAngle * fraction
        ring = generateCirclePoints(satLat, satLon, satAlt, angle)
        rings.push({
            points: ring,
            strength: 1 - fraction + 0.25,  // 1.0, 0.75, 0.5, 0.25
            color: interpolateColor(GREEN, YELLOW, RED, fraction)
        })
    
    RETURN rings
```

### Elevation-Based Coloring

```javascript
// Color by elevation angle
function getCoverageColor(elevation) {
    if (elevation > 60) return Cesium.Color.GREEN;      // Excellent
    if (elevation > 30) return Cesium.Color.YELLOW;     // Good
    if (elevation > 10) return Cesium.Color.ORANGE;     // Marginal
    return Cesium.Color.RED;                             // Poor
}
```

---

## Algorithm Summary

### Complete Coverage System

```
INITIALIZATION:
  FOR each satellite:
    1. Determine satellite type (comm, imaging, GPS, etc.)
    2. Set appropriate half-angle/beam width
    3. Calculate base coverage polygon
    4. Create Cesium entity with callback

RUNTIME (every 1-2 seconds):
  FOR each visible satellite:
    1. Get current satellite position
    2. Recalculate coverage polygon
    3. Handle edge cases (poles, dateline)
    4. Update Cesium entity

ON SATELLITE SELECT:
  1. Show detailed coverage with signal strength rings
  2. Display coverage statistics (radius, area)
  3. Show ground stations in coverage (if applicable)
```

### Default Half-Angles by Satellite Category

| Category | Default Half-Angle | Notes |
|----------|-------------------|-------|
| Space Stations | 60° | Large visible area |
| Starlink | 45° | User terminal coverage |
| GPS | 70° | Broad Earth coverage |
| Weather (LEO) | 50° | Wide swath |
| Weather (GEO) | 81° | Full disk |
| Science | 30° | Instrument-specific |

---

## Testing Checklist

- [ ] Coverage circle correct size for ISS (~2000 km radius)
- [ ] Coverage moves with satellite position
- [ ] Polar regions handled correctly
- [ ] Geostationary coverage is static
- [ ] Dateline crossing doesn't break polygon
- [ ] Performance acceptable with 100+ satellites
- [ ] Color coding reflects elevation angle
