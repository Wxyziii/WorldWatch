# Satellite Visibility (Sunlight) Calculation Design

## Overview

Determining whether a satellite is in sunlight or shadow is important for:
1. **Visual appearance**: Satellites glow brightly when sunlit, invisible when shadowed
2. **Power systems**: Solar-powered satellites rely on sunlight
3. **Thermal analysis**: Temperature varies dramatically between sun and shadow
4. **Observation planning**: Best viewing when satellite is sunlit but observer is in darkness

---

## The Shadow Problem

### Earth's Shadow Geometry

```
                          ☀️ SUN
                          │
                          │ (150 million km)
                          │
                          ↓
    ══════════════════════════════════════════════════
    
                    PENUMBRA (partial shadow)
                   ╱                          ╲
                  ╱                            ╲
                 ╱      UMBRA (full shadow)     ╲
                ╱      ╱                  ╲      ╲
               ╱      ╱                    ╲      ╲
    ──────────●──────●──────🌍──────●──────●──────────
              │      │    EARTH    │      │
              │      │             │      │
              │      │←──Umbra cone───→    │
              │←────────Penumbra cone──────→│
              │                             │
              
    ═══════════════════════════════════════════════════
```

### Shadow Types

| Shadow Type | Description | Effect on Satellite |
|-------------|-------------|---------------------|
| Sunlit | No shadow | Fully illuminated, visible |
| Penumbra | Partial shadow | Partially illuminated, dimmed |
| Umbra | Full shadow | No direct sunlight, invisible |

---

## Sun Position Calculation

### Simplified Solar Position

For most applications, we need the Sun's position in ECI (Earth-Centered Inertial) coordinates:

```
FUNCTION calculateSunPosition(julianDate):
    // Days since J2000.0 epoch (Jan 1, 2000, 12:00 TT)
    T = (julianDate - 2451545.0) / 36525.0
    
    // Mean longitude of Sun (degrees)
    L0 = 280.46646 + 36000.76983 × T
    
    // Mean anomaly of Sun (degrees)
    M = 357.52911 + 35999.05029 × T
    
    // Equation of center (degrees)
    C = (1.914602 - 0.004817 × T) × sin(M) 
      + 0.019993 × sin(2×M)
    
    // Sun's true longitude
    sunLon = L0 + C
    
    // Obliquity of ecliptic
    ε = 23.439291 - 0.0130042 × T
    
    // Sun position in ECI coordinates (unit vector)
    sunX = cos(sunLon)
    sunY = cos(ε) × sin(sunLon)
    sunZ = sin(ε) × sin(sunLon)
    
    // Sun distance (AU)
    R = 1.00014 - 0.01671 × cos(M) - 0.00014 × cos(2×M)
    
    RETURN {
        direction: normalize(sunX, sunY, sunZ),
        distance: R × 149597870.7  // Convert AU to km
    }
```

### Using satellite.js for Sun Position

The `satellite.js` library doesn't include sun position. Options:
1. Implement simplified algorithm above
2. Use a separate library like `suncalc` or `astronomy-engine`
3. Pre-calculate sun positions for the day

---

## Shadow Detection Algorithm

### Cylindrical Shadow Model (Simple)

Treats Earth's shadow as a cylinder:

```
FUNCTION isInSunlight_Cylindrical(satPosition, sunDirection):
    // Project satellite position onto sun direction
    dotProduct = satPosition · sunDirection
    
    // If satellite is on sun-side of Earth
    IF dotProduct > 0:
        RETURN true  // In sunlight
    
    // Check if satellite is within Earth's shadow cylinder
    // Distance from satellite to sun-Earth line
    perpDistance = |satPosition - (dotProduct × sunDirection)|
    
    IF perpDistance < EARTH_RADIUS:
        RETURN false  // In shadow
    ELSE:
        RETURN true   // In sunlight
```

**Limitation**: Ignores cone shape, treats shadow as infinite cylinder.

### Conical Shadow Model (Accurate)

Models the actual cone shape of umbra and penumbra:

```
CONSTANTS:
    R_EARTH = 6371 km
    R_SUN = 696340 km
    D_SUN = ~149,597,870 km (varies slightly)

Umbra Cone:
    Half-angle: α_umbra = arcsin((R_SUN - R_EARTH) / D_SUN) ≈ 0.264°
    Apex distance behind Earth: L_umbra = R_EARTH / sin(α_umbra) ≈ 1,384,000 km
    
Penumbra Cone:
    Half-angle: α_penumbra = arcsin((R_SUN + R_EARTH) / D_SUN) ≈ 0.269°
    Apex distance in front of Earth: L_penumbra ≈ 1,384,000 km
```

### Conical Shadow Algorithm

```
FUNCTION getShadowState(satPosition, sunDirection):
    // Vector from Earth center to satellite
    satVector = satPosition  // Already Earth-centered
    
    // Vector from Earth center to Sun
    sunVector = sunDirection × SUN_DISTANCE
    
    // Check if satellite is behind Earth relative to Sun
    sunSatAngle = angleBetween(-sunVector, satVector)
    
    // If angle is less than 90°, satellite is on sun-side
    IF sunSatAngle < 90°:
        RETURN "SUNLIT"
    
    // Calculate satellite's perpendicular distance from Earth-Sun line
    // and distance behind Earth along Earth-Sun line
    behindEarth = -dot(satVector, normalize(sunVector))
    perpDistance = |satVector + behindEarth × normalize(sunVector)|
    
    // Calculate shadow radius at satellite's distance behind Earth
    // Umbra radius decreases linearly
    umbraRadius = R_EARTH × (1 - behindEarth / L_UMBRA)
    
    IF umbraRadius > 0 AND perpDistance < umbraRadius:
        RETURN "UMBRA"  // Full shadow
    
    // Penumbra radius increases
    penumbraRadius = R_EARTH × (1 + behindEarth / L_PENUMBRA)
    
    IF perpDistance < penumbraRadius:
        RETURN "PENUMBRA"  // Partial shadow
    
    RETURN "SUNLIT"
```

---

## Eclipse Duration Calculation

### How Long is Satellite in Shadow?

```
FUNCTION calculateEclipseDuration(satellite, currentTime):
    period = getOrbitalPeriod(satellite)
    timeStep = period / 360  // Check every degree of orbit
    
    inShadow = false
    shadowStart = null
    shadowEnd = null
    
    FOR t = currentTime TO currentTime + period STEP timeStep:
        position = propagate(satellite, t)
        sunDir = getSunDirection(t)
        state = getShadowState(position, sunDir)
        
        IF state != "SUNLIT" AND NOT inShadow:
            shadowStart = t
            inShadow = true
        ELSE IF state == "SUNLIT" AND inShadow:
            shadowEnd = t
            inShadow = false
            BREAK
    
    IF shadowStart AND shadowEnd:
        RETURN shadowEnd - shadowStart
    ELSE:
        RETURN 0  // No eclipse this orbit
```

### Typical Eclipse Durations

| Orbit Type | Altitude | Eclipse Duration | % of Orbit |
|------------|----------|------------------|------------|
| LEO | 400 km | ~35 minutes | ~38% |
| LEO | 700 km | ~36 minutes | ~37% |
| GPS/MEO | 20,200 km | ~56 minutes | ~8% |
| GEO | 35,786 km | ~70 minutes | ~5% |

**Note**: GEO satellites experience no eclipse around equinoxes and maximum eclipse (~70 min) around solstices.

---

## Visual Rendering

### Satellite Appearance by Lighting State

```javascript
FUNCTION getSatelliteAppearance(shadowState):
    SWITCH shadowState:
        CASE "SUNLIT":
            RETURN {
                color: Cesium.Color.WHITE,
                brightness: 1.0,
                glow: true,
                icon: 'satellite-bright.png'
            }
        
        CASE "PENUMBRA":
            RETURN {
                color: Cesium.Color.GRAY,
                brightness: 0.5,
                glow: false,
                icon: 'satellite-dim.png'
            }
        
        CASE "UMBRA":
            RETURN {
                color: Cesium.Color.DARKGRAY,
                brightness: 0.2,
                glow: false,
                icon: 'satellite-shadow.png'
            }
```

### Day/Night Terminator on Globe

Show where it's day/night on Earth:

```javascript
// Cesium built-in day/night visualization
viewer.scene.globe.enableLighting = true;

// Or manual terminator line
FUNCTION calculateTerminator(sunDirection, numPoints):
    points = []
    
    // Terminator is great circle perpendicular to sun direction
    // Rotate around axis perpendicular to sun vector
    perpAxis = cross(sunDirection, [0, 0, 1])
    normalize(perpAxis)
    
    FOR angle = 0 TO 360 STEP (360/numPoints):
        // Point on terminator (90° from sun)
        point = rotate(sunDirection, perpAxis, 90°)
        point = rotate(point, sunDirection, angle)
        
        latLon = cartesianToLatLon(point × EARTH_RADIUS)
        points.push(latLon)
    
    RETURN points
```

---

## Iridium Flares (Bonus)

### What are Iridium Flares?

Iridium satellites have large, flat antennas that can reflect sunlight brilliantly:
- Can reach magnitude -8 (brighter than Venus)
- Brief flash lasting 5-20 seconds
- Predictable based on geometry

### Flare Prediction (Simplified)

```
FUNCTION predictIridiumFlare(satellite, observerLocation):
    // Check if it's an Iridium satellite
    IF NOT isIridiumSatellite(satellite):
        RETURN null
    
    // Find when satellite is sunlit but observer is in darkness
    // (twilight to ~2 hours after sunset)
    
    // Calculate reflection angle
    // Flare occurs when sun reflection aims at observer
    
    FOR each pass over observer:
        satPos = getSatellitePosition(time)
        sunDir = getSunDirection(time)
        
        // Vector from satellite to observer
        toObserver = observerLocation - satPos
        
        // For Iridium, antenna normal is approximately nadir
        antennaDir = -normalize(satPos)
        
        // Reflection direction
        reflectionDir = reflect(sunDir, antennaDir)
        
        // Angle between reflection and observer direction
        angle = angleBetween(reflectionDir, normalize(toObserver))
        
        IF angle < 2°:  // Within flare cone
            RETURN {
                time: time,
                magnitude: estimateMagnitude(angle),
                duration: estimateDuration(angularRate)
            }
```

---

## Implementation Notes

### Performance Considerations

| Operation | Frequency | Time |
|-----------|-----------|------|
| Sun position | Once per frame | ~5 μs |
| Shadow check (per sat) | Every frame | ~2 μs |
| Eclipse duration | On demand | ~1 ms |

**100 satellites at 60 FPS**: ~200 μs for shadow checks (negligible).

### Caching Strategy

```javascript
// Cache sun position for frame (same for all satellites)
let cachedSunPosition = null;
let cachedSunTime = null;

function getSunPosition(time) {
    if (cachedSunTime !== time) {
        cachedSunPosition = calculateSunPosition(time);
        cachedSunTime = time;
    }
    return cachedSunPosition;
}
```

### Accuracy vs Simplicity Trade-off

| Method | Complexity | Accuracy | Use Case |
|--------|------------|----------|----------|
| Cylindrical | Simple | ±5 minutes | Visualization |
| Conical (umbra only) | Medium | ±2 minutes | General use |
| Full conical + penumbra | Complex | ±30 seconds | Analysis |
| Atmospheric refraction | Very complex | ±seconds | Scientific |

**Recommendation**: Conical umbra model is sufficient for OSINT Globe.

---

## Testing Scenarios

### Verification Tests

1. **ISS eclipse**: Should be ~35 minutes per orbit
2. **GEO at equinox**: No eclipse (satellite always sunlit)
3. **GEO at solstice**: ~70 minute eclipse
4. **Polar orbit**: Check shadow entry/exit near poles

### Edge Cases

1. **Satellite always in sunlight**: Some high orbits never enter shadow
2. **Satellite always in shadow**: Not possible (orbit unstable)
3. **Grazing shadow**: Brief penumbra passage
4. **Sun behind Earth**: Maximum shadow duration

---

## Algorithm Summary

### Recommended Implementation

```
CONSTANTS:
    EARTH_RADIUS = 6371 km
    UMBRA_HALF_ANGLE = 0.264°
    
EVERY FRAME:
    1. Calculate sun position (cache for frame)
    2. For each satellite:
       a. Get satellite ECI position
       b. Check if on sun-side of Earth (quick test)
       c. If behind Earth, check if within umbra cone
       d. Update satellite visual appearance

OPTIONAL FEATURES:
    - Penumbra detection (partial shadow)
    - Eclipse duration prediction
    - Day/night terminator display
    - Iridium flare prediction
```

### Implementation Checklist

- [ ] Sun position calculation working
- [ ] Cylindrical shadow model (baseline)
- [ ] Conical shadow model (improved)
- [ ] Visual feedback (bright/dim satellites)
- [ ] Enable Cesium globe lighting
- [ ] Test with known eclipse times
