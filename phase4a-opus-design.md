# PHASE 4A — Satellite Orbital Mechanics Design (Claude Opus 4.5)

**🤖 YOUR ROLE**: You are Claude Opus 4.5, the orbital mechanics expert. Your job is to design the satellite tracking algorithms, understand TLE format, design SGP4 calculations, and coverage cone mathematics.

**⚠️ CRITICAL**: Focus on ALGORITHM DESIGN and MATHEMATICS. You are NOT implementing code. Hand off implementation to Codex.

---

## Your Responsibilities

### 1. TLE (Two-Line Element) Format Understanding
**Your task**: Document TLE format comprehensively

Create `docs/TLE-FORMAT.md` explaining:
- Line 1 structure (satellite number, epoch, ballistic coefficient, etc.)
- Line 2 structure (inclination, RAAN, eccentricity, etc.)
- How to parse each field
- What each parameter means for orbital calculations
- Example TLE with annotations

**Example TLE to analyze**:
```
ISS (ZARYA)
1 25544U 98067A   23001.50000000  .00016717  00000-0  10270-3 0  9004
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391 12345
```

Document what each field means and how it's used in calculations.

### 2. SGP4/SDP4 Propagator Algorithm Design
**Your task**: Design the orbital propagation algorithm

Create `docs/SGP4-ALGORITHM.md` explaining:

**Simplified General Perturbations 4 (SGP4)**:
- What is orbital propagation?
- How SGP4 differs from Kepler equations
- Perturbation factors (atmospheric drag, Earth oblateness, etc.)
- When to use SGP4 vs SDP4 (orbit period threshold)
- Algorithm steps (high-level):
  1. Parse TLE
  2. Calculate mean motion
  3. Apply perturbations
  4. Compute position and velocity vectors (ECI coordinates)
  5. Convert to ECEF (Earth-Centered Earth-Fixed)
  6. Convert to lat/lon/altitude

**Key equations** (conceptual, not implementation):
- Mean motion from TLE
- Orbital period calculation
- Position vector calculation
- Coordinate system transformations

**Note**: The `satellite.js` library handles this, but YOU need to understand it deeply to debug issues and optimize.

### 3. Orbital Path Calculation Design
**Your task**: Design orbital path generation

Document in `docs/ORBITAL-PATHS.md`:

**One complete orbit**:
- How many points needed? (trade-off: accuracy vs performance)
- Time step between points
- Handle orbit period variations (ISS vs geostationary)
- Smooth interpolation between points

**Ground track**:
- Project orbital path onto Earth surface
- Handle dateline crossing
- Calculate subsatellite point
- Visualize orbital path vs ground track

**Algorithm**:
```
FOR each time step in orbital period:
  1. Calculate satellite position at time T
  2. Convert ECI → ECEF → Lat/Lon
  3. Store point
END FOR
Connect points with polyline
```

### 4. Coverage Cone Calculation Design
**Your task**: Design satellite footprint calculation

Document in `docs/COVERAGE-CONE.md`:

**Satellite footprint** (coverage area on Earth):
- Given satellite altitude and antenna beam width
- Calculate ground radius of coverage circle
- Generate polygon points around subsatellite point

**Geometry**:
```
Earth radius (R) = 6371 km
Satellite altitude (h) = e.g., 400 km (ISS)
Coverage angle (θ) = varies by satellite

Ground radius (r) = R × arcsin((R / (R + h)) × sin(θ/2))
```

**Algorithm**:
1. Get satellite position (lat, lon, altitude)
2. Calculate coverage radius based on altitude
3. Generate circle of points around subsatellite point
4. Return polygon for Cesium

**Edge cases**:
- Polar orbits (coverage near poles)
- Geostationary satellites (fixed position)
- Low vs high altitude (coverage differences)

### 5. Visibility Calculation Design
**Your task**: Design satellite sunlight visibility

Document in `docs/SATELLITE-VISIBILITY.md`:

**Is satellite in sunlight?**
- Calculate Sun's position at given time
- Calculate Earth's shadow cone
- Check if satellite is in shadow or sunlight
- Important for visual appearance (satellites glow in sunlight)

**Algorithm considerations**:
- Sun position calculation (or use library)
- Eclipse geometry
- Umbra vs penumbra
- Twilight zone calculations

### 6. Satellite Position Update Strategy
**Your task**: Design real-time update strategy

Document in `docs/UPDATE-STRATEGY.md`:

**Client-side calculations** (no server needed!):
- TLE loaded once (or daily update)
- Calculate positions at 60 FPS using `requestAnimationFrame`
- Use `satellite.js` library for SGP4 calculations
- No network requests during runtime

**Performance considerations**:
- How many satellites to calculate simultaneously?
- Should calculation be in Web Worker?
- Batch calculations or per-frame?
- LOD (Level of Detail): Calculate fewer positions when zoomed out

**Trade-offs**:
- Accuracy vs performance
- Battery usage on mobile
- Memory usage (storing orbital paths)

### 7. Satellite Categories & Filtering Design
**Your task**: Design satellite organization

Document in `docs/SATELLITE-CATEGORIES.md`:

**TLE data sources** (CelesTrak):
- `stations` → ISS, Tiangong, space stations
- `starlink` → Starlink constellation (10,000+)
- `gps-ops` → GPS satellites
- `weather` → NOAA, GOES
- `science` → Hubble, JWST
- `geo` → Geostationary satellites

**Filtering strategy**:
- Don't load ALL Starlink satellites (too many)
- Load categories on demand
- Show subset based on zoom level
- Featured satellites always visible (ISS, Hubble)

**Performance**:
- Max satellites to render: 500 (recommendation)
- Starlink: Show random sample of 100
- GPS: Show full constellation (24-32 satellites)

### 8. Error Handling & Edge Cases
**Your task**: Document potential issues

Create `docs/SATELLITE-EDGE-CASES.md`:

**TLE data issues**:
- Expired TLEs (need daily updates)
- Invalid TLE format
- Satellite decayed (no longer in orbit)

**Calculation edge cases**:
- Satellites crossing dateline
- Polar orbits
- Geostationary satellites (appear stationary)
- Satellites passing directly overhead

**Performance issues**:
- Too many satellites
- Calculation taking too long
- Memory leaks from orbital paths

---

## Deliverables

Create these documentation files:

1. `docs/TLE-FORMAT.md` - TLE format explained
2. `docs/SGP4-ALGORITHM.md` - Propagation algorithm
3. `docs/ORBITAL-PATHS.md` - Path generation design
4. `docs/COVERAGE-CONE.md` - Coverage calculation design
5. `docs/SATELLITE-VISIBILITY.md` - Sunlight visibility
6. `docs/UPDATE-STRATEGY.md` - Real-time update design
7. `docs/SATELLITE-CATEGORIES.md` - Organization & filtering
8. `docs/SATELLITE-EDGE-CASES.md` - Error handling

---

## Success Criteria

- [ ] TLE format fully documented with examples
- [ ] SGP4 algorithm understood and documented
- [ ] Orbital path generation designed
- [ ] Coverage cone mathematics documented
- [ ] Visibility calculation designed
- [ ] Update strategy defined (client-side, 60 FPS)
- [ ] Satellite categories organized
- [ ] Edge cases identified

---

## Hand-off to Codex

After completing documentation, create a summary document:

**`PHASE4-HANDOFF-TO-CODEX.md`**:
- List all algorithm designs
- Key formulas and equations
- Implementation notes for Codex
- Library recommendations (`satellite.js`)
- Performance targets
- Testing scenarios

---

## Your Thinking Process

1. **Understand the physics**: Orbital mechanics, perturbations, coordinate systems
2. **Design for performance**: Client-side calculations, no server needed
3. **Handle edge cases**: TLE expiration, polar orbits, geostationary
4. **Document clearly**: Codex needs clear specifications
5. **Think about UX**: How will users interact with satellite tracking?

---

## Anti-Patterns to Avoid

❌ Don't implement code (that's Codex's job)
❌ Don't skip the mathematics (Codex needs understanding)
❌ Don't forget performance considerations
❌ Don't overlook edge cases
❌ Don't make assumptions about user knowledge

---

## Next Step

Once complete, hand off to **GPT Codex 5.3** (Phase 4B) for implementation.

**Your output should be detailed documentation, not code.**
