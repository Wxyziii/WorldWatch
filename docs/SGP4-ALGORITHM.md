# SGP4/SDP4 Propagator Algorithm Design

## Overview

Simplified General Perturbations 4 (SGP4) and its deep-space variant (SDP4) are analytical orbital propagation algorithms used to predict satellite positions from TLE data. These algorithms account for various perturbation forces that cause real orbits to deviate from ideal Keplerian orbits.

---

## Why Not Simple Kepler?

### Keplerian Orbits (Ideal)
In a perfect two-body problem:
- Earth is a point mass
- No atmosphere
- No other gravitational bodies
- Orbit is a perfect ellipse forever

### Reality: Perturbations
Real orbits are affected by:

| Perturbation | Effect | Magnitude |
|--------------|--------|-----------|
| Earth's oblateness (J2) | Orbital plane precession | ~10 km/day for LEO |
| Atmospheric drag | Orbit decay, period change | Variable by altitude |
| Solar radiation pressure | Orbit changes | Significant for high A/m |
| Third-body gravity (Sun, Moon) | Long-term oscillations | Important for high orbits |
| Earth's tesseral harmonics | Small periodic variations | ~100 m |

**SGP4 models these perturbations analytically** rather than numerically integrating forces.

---

## SGP4 vs SDP4: When to Use Which

The choice depends on orbital period:

| Algorithm | Orbital Period | Mean Motion | Orbit Type |
|-----------|---------------|-------------|------------|
| SGP4 | < 225 minutes | > 6.4 rev/day | LEO, MEO |
| SDP4 | ≥ 225 minutes | ≤ 6.4 rev/day | HEO, GEO |

**Deep-space perturbations** (SDP4 adds):
- Solar gravitational effects
- Lunar gravitational effects
- Solar radiation pressure
- Resonance terms

**Most satellites use SGP4** (ISS, Starlink, GPS, weather satellites).

---

## SGP4 Algorithm Overview

### High-Level Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         SGP4 PROPAGATION                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  1. INITIALIZATION (once per TLE)                                   │
│     ├── Parse TLE elements                                          │
│     ├── Convert units to internal format                            │
│     ├── Recover original mean motion and semi-major axis            │
│     ├── Calculate constants for perturbation terms                  │
│     └── Store initialization record                                 │
│                                                                      │
│  2. PROPAGATION (for each time T)                                   │
│     ├── Calculate time since epoch (tsince)                         │
│     ├── Apply secular perturbations (mean motion, eccentricity)     │
│     ├── Apply periodic perturbations (short and long period)        │
│     ├── Calculate position vector (ECI)                             │
│     └── Calculate velocity vector (ECI)                             │
│                                                                      │
│  3. COORDINATE CONVERSION                                           │
│     ├── ECI → ECEF (apply Earth rotation)                           │
│     └── ECEF → Geodetic (lat/lon/alt)                               │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Step 1: TLE Initialization

### Unit Conversions

TLE elements must be converted to SGP4 internal units:

| TLE Value | TLE Units | SGP4 Internal Units |
|-----------|-----------|---------------------|
| Mean motion | rev/day | rad/min |
| Inclination | degrees | radians |
| RAAN | degrees | radians |
| Eccentricity | (dimensionless) | (no change) |
| Arg of perigee | degrees | radians |
| Mean anomaly | degrees | radians |
| BSTAR | 1/Earth radii | 1/Earth radii (no change) |

### Mean Motion Recovery

The TLE mean motion is "Kozai" mean motion. SGP4 needs "Brouwer" mean motion:

```
n₀" = n₀ / (1 + Δn)

Where Δn includes J2 perturbation corrections
```

### Semi-Major Axis Calculation

```
a₀ = (kₑ/n₀")^(2/3)

Where:
  kₑ = √(GM) in Earth radii and minutes
  n₀" = recovered mean motion
```

---

## Step 2: Secular Perturbations

### What are Secular Terms?

Secular terms represent **steady, cumulative changes** over time:
- Mean longitude increases (satellite moves along orbit)
- Argument of perigee precesses (apsidal precession)
- RAAN precesses (nodal regression)
- Eccentricity changes slightly (for deep-space only)

### J2 Effect (Earth Oblateness)

Earth's equatorial bulge is the dominant perturbation:

```
J2 = 0.00108263 (second zonal harmonic)

Node precession rate:
Ω̇ = -1.5 × n₀ × J2 × (R/a)² × cos(i) / (1-e²)²

Perigee precession rate:  
ω̇ = 0.75 × n₀ × J2 × (R/a)² × (4 - 5sin²i) / (1-e²)²
```

**Example: ISS**
- Inclination: 51.6°
- Node regression: ~5° per day westward
- One complete RAAN cycle: ~72 days

### Atmospheric Drag

For LEO satellites, drag causes:
- Mean motion increase (satellite speeds up as it falls)
- Semi-major axis decrease (orbit shrinks)
- Eccentricity decrease (orbit becomes more circular)

```
Drag perturbation uses BSTAR:
n = n₀ + ṅ×t + (1/2)×n̈×t²

Where ṅ and n̈ from TLE incorporate BSTAR
```

---

## Step 3: Periodic Perturbations

### Short-Period Terms

Variations that repeat once per orbit (~90 minutes for LEO):
- Oscillations in semi-major axis
- Oscillations in eccentricity
- Position variations ~10-20 km

### Long-Period Terms

Variations over multiple orbits:
- Monthly oscillations from lunar gravity
- Annual oscillations from solar gravity
- Period: days to months

### Combined Effect

```
Actual position = Mean position + Short-period + Long-period
```

---

## Step 4: Position Calculation

### From Elements to Position

After applying perturbations, calculate Keplerian position:

```
1. True anomaly (ν) from Mean anomaly (M):
   M → E (eccentric anomaly via Kepler's equation)
   E → ν (true anomaly)

2. Distance from Earth center:
   r = a(1 - e×cos(E))

3. Position in orbital plane:
   x_orbital = r × cos(ν)
   y_orbital = r × sin(ν)

4. Rotate to ECI frame:
   Apply rotations for:
   - Argument of perigee (ω)
   - Inclination (i)
   - RAAN (Ω)
```

### ECI Coordinate System

Earth-Centered Inertial (ECI) frame:
- Origin: Earth's center
- X-axis: Vernal equinox (First Point of Aries)
- Z-axis: North celestial pole
- Y-axis: Completes right-handed system

**Does NOT rotate with Earth** - fixed in space.

---

## Step 5: Coordinate Transformations

### ECI to ECEF

Earth-Centered Earth-Fixed (ECEF) rotates with Earth:

```
θ = GMST (Greenwich Mean Sidereal Time)

x_ECEF = x_ECI × cos(θ) + y_ECI × sin(θ)
y_ECEF = -x_ECI × sin(θ) + y_ECI × cos(θ)
z_ECEF = z_ECI
```

### GMST Calculation

Greenwich Mean Sidereal Time (Earth rotation angle):

```
GMST = 280.46061837 + 360.98564736629 × (JD - 2451545.0) + ...

Where JD = Julian Date
```

### ECEF to Geodetic (Lat/Lon/Alt)

```
Longitude = atan2(y_ECEF, x_ECEF)

Latitude and Altitude require iterative solution
(Bowring's method or similar)

Latitude ≈ atan2(z, √(x² + y²) × (1 - e²))
Altitude = √(x² + y²)/cos(lat) - N

Where:
  e = Earth's eccentricity (~0.0818)
  N = Earth's radius of curvature
```

---

## Algorithm Complexity Analysis

### Initialization (Once per TLE)

| Operation | Complexity | Time |
|-----------|------------|------|
| Parse TLE | O(1) | ~1 μs |
| Calculate constants | O(1) | ~10 μs |
| Store record | O(1) | ~1 μs |

### Propagation (Per Time Point)

| Operation | Complexity | Time |
|-----------|------------|------|
| Secular terms | O(1) | ~1 μs |
| Periodic terms | O(1) | ~2 μs |
| Kepler equation | O(iterations) | ~3 μs |
| Coordinate transforms | O(1) | ~2 μs |
| **Total** | **O(1)** | **~10 μs** |

**At 60 FPS**: Can calculate ~1,600 satellite positions per frame (16.67 ms budget)

---

## Error Sources and Accuracy

### Propagation Error vs Time Since Epoch

| Time Since TLE | Typical Error (LEO) | Error Source |
|----------------|---------------------|--------------|
| 0 hours | ~1 km | TLE measurement error |
| 1 day | ~2-5 km | Drag model limitations |
| 3 days | ~5-15 km | Accumulated drag error |
| 7 days | ~20-50 km | Atmospheric variability |
| 14+ days | ~100+ km | TLE is stale |

### Why Errors Accumulate

1. **Atmospheric density varies**: Solar activity, day/night, seasons
2. **BSTAR is an approximation**: Single value for complex drag
3. **Maneuvers not predicted**: Station-keeping, debris avoidance
4. **TLE fitting process**: Mean elements vs osculating elements

### Recommendation

**Update TLEs daily** for LEO satellites to maintain ~5 km accuracy.

---

## SGP4 Limitations

### What SGP4 Cannot Handle

| Situation | Issue | Solution |
|-----------|-------|----------|
| Very low orbits (< 150 km) | Extreme drag | Use numerical integrator |
| Highly elliptical | Deep space effects | Use SDP4 |
| Near decayed | TLE invalid | Check TLE age |
| Post-maneuver | TLE outdated | Wait for new TLE |
| High precision needs | Inherent limits | Use high-fidelity propagator |

### Edge Cases

1. **Epoch exactly at propagation time**: tsince = 0, use TLE directly
2. **Negative time**: Propagate backward (valid but less accurate)
3. **Very long propagation**: Errors compound, limit to ±7 days
4. **Near-circular orbit**: E ≈ M (faster Kepler solution)

---

## Implementation Notes for Codex

### Use satellite.js Library

Do NOT implement SGP4 from scratch. Use `satellite.js`:

```javascript
import { twoline2satrec, propagate, gstime, eciToGeodetic } from 'satellite.js';

// Initialize from TLE (once)
const satrec = twoline2satrec(tle1, tle2);

// Propagate to time (every frame)
const positionAndVelocity = propagate(satrec, date);

// Convert to lat/lon
const gmst = gstime(date);
const geodetic = eciToGeodetic(positionAndVelocity.position, gmst);

// Extract coordinates
const longitude = degreesLong(geodetic.longitude);
const latitude = degreesLat(geodetic.latitude);
const altitude = geodetic.height; // km
```

### Performance Optimizations

1. **Batch initialization**: Parse all TLEs at load time
2. **Cache satrec objects**: Don't re-parse TLEs each frame
3. **Reuse GMST**: Calculate once per frame, reuse for all satellites
4. **Skip invisible**: Don't calculate off-screen satellites (if using 2D map)
5. **LOD strategy**: Calculate fewer satellites when zoomed out

### Error Handling

```javascript
// Check for propagation errors
if (positionAndVelocity.position === false) {
  // Satellite may have decayed or TLE is invalid
  console.warn(`Propagation failed for satellite ${satrec.satnum}`);
  return null;
}
```

---

## Validation and Testing

### Known Position Verification

Test against publicly known satellite positions:
1. ISS current position from NASA
2. GPS satellite positions from NAVCEN
3. Historical passes from Heavens-Above

### Sanity Checks

```javascript
// Altitude should be positive
if (altitude < 0) throw new Error('Invalid altitude');

// LEO altitude typically 150-2000 km
if (altitude < 150 || altitude > 2000) console.warn('Unusual LEO altitude');

// Latitude must be -90 to +90
if (Math.abs(latitude) > 90) throw new Error('Invalid latitude');

// Longitude must be -180 to +180
if (Math.abs(longitude) > 180) throw new Error('Invalid longitude');
```

---

## Summary

### Key Concepts for Implementation

1. **SGP4 is analytical**: No numerical integration, fast execution
2. **TLE + Time → Position**: The core function
3. **Perturbations matter**: J2 dominates for LEO
4. **Coordinate transforms**: ECI → ECEF → Geodetic
5. **Use satellite.js**: Don't reinvent the wheel
6. **Handle errors**: Invalid TLEs, decayed satellites
7. **Update TLEs**: Daily for best accuracy

### Performance Target

| Metric | Target | Notes |
|--------|--------|-------|
| Satellites per frame | 500+ | At 60 FPS |
| Time per satellite | < 30 μs | Includes transforms |
| Total calculation time | < 15 ms | Per frame |
| TLE initialization | < 1 second | For 1000 satellites |
