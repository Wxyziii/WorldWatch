# TLE (Two-Line Element) Format Documentation

## Overview

Two-Line Element sets (TLEs) are a standardized format for describing the orbital elements of Earth-orbiting objects. Developed by NORAD, TLEs encode the position and velocity of satellites at a specific epoch time, allowing prediction of future positions using SGP4/SDP4 propagators.

---

## TLE Structure

A complete TLE consists of three lines:
1. **Title Line** (Line 0): Satellite name (optional, max 24 characters)
2. **Line 1**: Epoch and orbital decay information
3. **Line 2**: Orbital elements (shape and orientation of orbit)

### Example TLE (ISS ZARYA)

```
ISS (ZARYA)
1 25544U 98067A   23001.50000000  .00016717  00000-0  10270-3 0  9004
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391 12345
```

---

## Line 1 Structure (Character Positions)

| Position | Field | Example | Description |
|----------|-------|---------|-------------|
| 1 | Line Number | `1` | Always "1" for line 1 |
| 3-7 | Satellite Number | `25544` | NORAD catalog number (unique identifier) |
| 8 | Classification | `U` | U=Unclassified, C=Classified, S=Secret |
| 10-11 | Launch Year | `98` | Last 2 digits (00-56 = 2000s, 57-99 = 1900s) |
| 12-14 | Launch Number | `067` | Launch number of that year |
| 15-17 | Piece of Launch | `A` | A=Primary payload, B,C,D...=Secondary |
| 19-20 | Epoch Year | `23` | Last 2 digits of year |
| 21-32 | Epoch Day | `001.50000000` | Day of year + fractional day (UTC) |
| 34-43 | First Derivative of Mean Motion | `.00016717` | Ballistic coefficient (rev/day²) ÷ 2 |
| 45-52 | Second Derivative of Mean Motion | `00000-0` | Usually 0 (rev/day³) ÷ 6 |
| 54-61 | BSTAR Drag Term | `10270-3` | Atmospheric drag coefficient (1/Earth radii) |
| 63 | Ephemeris Type | `0` | Always 0 for SGP4 |
| 65-68 | Element Set Number | `900` | Incremented when new TLE issued |
| 69 | Checksum | `4` | Modulo 10 checksum of line |

### Detailed Field Explanations

#### Satellite Number (NORAD ID)
- 5-digit unique identifier assigned by NORAD
- ISS = 25544, Hubble = 20580
- Used to track objects across TLE updates

#### Epoch (Columns 19-32)
The reference time for all orbital elements.

```
23001.50000000
││ │└──────────── Fractional day: 0.5 = 12:00:00 UTC
││ └───────────── Day of year: 001 = January 1
│└─────────────── Year: 23 = 2023
```

**Conversion to JavaScript Date**:
```
Year: 2023
Day: 001
Fraction: 0.5 (12 hours)
Result: 2023-01-01 12:00:00 UTC
```

#### First Derivative of Mean Motion (ṅ/2)
- Measures how fast the orbit is decaying
- Positive value = satellite speeding up (falling)
- Units: revolutions per day²
- Indicates atmospheric drag effect

#### BSTAR Drag Term
- Modified atmospheric drag coefficient
- Format: `XXXXX±Y` where actual value = 0.XXXXX × 10^±Y
- Example: `10270-3` = 0.10270 × 10⁻³ = 0.00010270
- Used in SGP4 for drag calculations

---

## Line 2 Structure (Character Positions)

| Position | Field | Example | Description |
|----------|-------|---------|-------------|
| 1 | Line Number | `2` | Always "2" for line 2 |
| 3-7 | Satellite Number | `25544` | Must match line 1 |
| 9-16 | Inclination | `51.6416` | Degrees (0-180°) |
| 18-25 | RAAN | `247.4627` | Right Ascension of Ascending Node (°) |
| 27-33 | Eccentricity | `0006703` | Decimal assumed (0.0006703) |
| 35-42 | Argument of Perigee | `130.5360` | Degrees (0-360°) |
| 44-51 | Mean Anomaly | `325.0288` | Degrees (0-360°) |
| 53-63 | Mean Motion | `15.72125391` | Revolutions per day |
| 64-68 | Revolution Number | `12345` | Orbit count since launch |
| 69 | Checksum | (varies) | Modulo 10 checksum |

### Detailed Field Explanations

#### Inclination (i)
The angle between orbital plane and Earth's equatorial plane.

| Inclination | Orbit Type |
|-------------|------------|
| 0° | Equatorial (same direction as Earth rotation) |
| 51.6° | ISS orbit (reaches ±51.6° latitude) |
| 90° | Polar orbit |
| 98° | Sun-synchronous (retrograde) |
| 180° | Equatorial retrograde |

#### Right Ascension of Ascending Node (Ω)
- Where the satellite crosses the equator going north
- Measured from vernal equinox (First Point of Aries)
- Changes over time due to Earth's oblateness

#### Eccentricity (e)
Shape of the orbit (0 = circle, 1 = parabola).

| Eccentricity | Orbit Shape |
|--------------|-------------|
| 0.0006703 | Nearly circular (ISS) |
| 0.001-0.01 | Circular LEO |
| 0.7-0.75 | Highly elliptical (Molniya) |

**Note**: TLE omits leading decimal point. `0006703` = 0.0006703

#### Argument of Perigee (ω)
- Angle from ascending node to perigee (closest point to Earth)
- Measured in orbital plane
- Defines orientation of ellipse within orbital plane

#### Mean Anomaly (M)
- Position of satellite in orbit at epoch time
- 0° = perigee, 180° = apogee
- Not the actual angle, but a time-averaged position

#### Mean Motion (n)
Revolutions per day - critical for orbit type identification.

| Mean Motion | Orbital Period | Orbit Type |
|-------------|----------------|------------|
| 15.72 rev/day | ~91.5 min | LEO (ISS) |
| 12-14 rev/day | ~100-120 min | LEO |
| 2.0 rev/day | ~12 hours | MEO |
| 1.0027 rev/day | ~24 hours | Geostationary |

---

## Checksum Calculation

The checksum is the modulo 10 sum of all characters:
- Digits: Add their value (0-9)
- Minus sign (`-`): Add 1
- All other characters: Add 0

```
Line 1: 1 25544U 98067A   23001.50000000  .00016717  00000-0  10270-3 0  9004
Sum = 1+2+5+5+4+4+9+8+0+6+7+2+3+0+0+1+5+0+0+0+0+0+0+0+0+0+0+1+6+7+1+7+0+0+0+0+0+1+0+1+0+2+7+0+1+3+0+9+0+0
Checksum = Sum mod 10 = 4
```

---

## TLE to Orbital Parameters Conversion

### Calculate Orbital Period
```
Mean Motion (n) = 15.72125391 rev/day
Period (T) = 1440 / n minutes
T = 1440 / 15.72125391 = 91.6 minutes
```

### Calculate Semi-Major Axis
```
μ = 398600.4418 km³/s² (Earth's gravitational parameter)
n = mean motion in rad/s = (15.72125391 × 2π) / 86400
a = (μ / n²)^(1/3)
a ≈ 6780 km (from Earth center)
Altitude = a - 6371 km = ~409 km
```

### Calculate Apogee and Perigee
```
a = semi-major axis
e = eccentricity = 0.0006703

Apogee altitude = a × (1 + e) - Earth_radius
Perigee altitude = a × (1 - e) - Earth_radius
```

---

## TLE Data Sources

### CelesTrak (https://celestrak.org)
Primary source for TLE data:

| Endpoint | Contents |
|----------|----------|
| `/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle` | Space stations |
| `/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle` | Starlink |
| `/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle` | GPS |
| `/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle` | Weather satellites |

### TLE Age Considerations
- TLEs degrade in accuracy over time
- LEO satellites: Accurate for 1-3 days
- Higher orbits: Accurate for 1-2 weeks
- Recommend daily updates for LEO

---

## Parsing TLE in Code

### Key Parsing Rules

1. **Fixed-width fields**: Use character positions, not delimiters
2. **Implied decimals**: Eccentricity has no leading "0."
3. **Scientific notation**: BSTAR uses `XXXXX±Y` format
4. **Year handling**: 57-99 = 1957-1999, 00-56 = 2000-2056
5. **Checksum validation**: Verify before use

### JavaScript Pseudo-code
```javascript
function parseTLE(line1, line2) {
  return {
    satNum: parseInt(line1.substring(2, 7)),
    epochYear: parseInt(line1.substring(18, 20)),
    epochDay: parseFloat(line1.substring(20, 32)),
    inclination: parseFloat(line2.substring(8, 16)),
    raan: parseFloat(line2.substring(17, 25)),
    eccentricity: parseFloat('0.' + line2.substring(26, 33)),
    argPerigee: parseFloat(line2.substring(34, 42)),
    meanAnomaly: parseFloat(line2.substring(43, 51)),
    meanMotion: parseFloat(line2.substring(52, 63))
  };
}
```

---

## Common TLE Issues

### Invalid TLE Signs
- Checksum mismatch
- Satellite number mismatch between lines
- Invalid characters in numeric fields
- Mean motion outside valid range (0.035 - 18.0 rev/day)

### Decayed Satellites
- TLE may exist but satellite has re-entered
- Check TLE age and mean motion trends
- NORAD marks decayed objects

### Multiple TLEs for Same Satellite
- Use most recent epoch
- Compare element set numbers

---

## Annotated Example

```
ISS (ZARYA)                         ← Satellite name
1 25544U 98067A   23001.50000000  .00016717  00000-0  10270-3 0  9004
  │││││ │││││    │││││           │          │        │       │  ││││
  │││││ │││││    │││││           │          │        │       │  │││└─ Checksum
  │││││ │││││    │││││           │          │        │       │  ││└── Element set #
  │││││ │││││    │││││           │          │        │       │  │└─── Ephemeris type
  │││││ │││││    │││││           │          │        │       └──┴──── BSTAR drag
  │││││ │││││    │││││           │          └────────────────────── 2nd deriv (zero)
  │││││ │││││    │││││           └───────────────────────────────── 1st deriv mean motion
  │││││ │││││    └───────────────────────────────────────────────── Epoch (year + day)
  │││││ └────────────────────────────────────────────────────────── Intl designator
  ││││└──────────────────────────────────────────────────────────── Classification
  └───────────────────────────────────────────────────────────────── Satellite number

2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391 12345
  │││││  │       │        │       │        │        │           │││││
  │││││  │       │        │       │        │        │           └────── Revolution #
  │││││  │       │        │       │        │        └────────────────── Mean motion
  │││││  │       │        │       │        └─────────────────────────── Mean anomaly
  │││││  │       │        │       └──────────────────────────────────── Arg of perigee
  │││││  │       │        └─────────────────────────────────────────── Eccentricity
  │││││  │       └──────────────────────────────────────────────────── RAAN
  │││││  └──────────────────────────────────────────────────────────── Inclination
  └─────────────────────────────────────────────────────────────────── Satellite number
```

---

## Summary for Implementation

For the OSINT Globe project, implementation (via Codex) should:

1. **Use `satellite.js` library** - Handles TLE parsing and SGP4 calculations
2. **Validate TLEs** - Check checksums and format before use
3. **Store metadata** - Satellite name, NORAD ID, category
4. **Update regularly** - Fetch new TLEs daily for LEO satellites
5. **Handle errors** - Gracefully skip invalid or decayed TLEs
