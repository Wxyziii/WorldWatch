# PHASE 4B — Satellite Tracking Implementation (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing satellite tracking based on Opus's orbital mechanics design from Phase 4A.

**⚠️ CRITICAL**: Read ALL documentation from Phase 4A BEFORE starting. Implement the algorithms Opus designed.

---

## Prerequisites

**MUST READ** before starting:
1. `docs/TLE-FORMAT.md`
2. `docs/SGP4-ALGORITHM.md`
3. `docs/ORBITAL-PATHS.md`
4. `docs/COVERAGE-CONE.md`
5. `docs/SATELLITE-VISIBILITY.md`
6. `docs/UPDATE-STRATEGY.md`
7. `docs/SATELLITE-CATEGORIES.md`
8. `PHASE4-HANDOFF-TO-CODEX.md`

---

## Your Responsibilities

### PART A: Backend Service

#### 1. Install Dependencies
```bash
npm install satellite.js axios node-cron
npm install -D @types/satellite.js
```

#### 2. TLE Service (`src/services/tle.service.ts`)
**Your task**: Fetch and cache TLE data

```typescript
class TLEService {
  // Fetch TLE from CelesTrak
  async fetchTLEData(category: string): Promise<TLE[]>
  
  // Parse TLE text format
  parseTLE(tleText: string): TLE[]
  
  // Cache TLE locally
  saveTLECache(category: string, data: TLE[]): void
  
  // Load from cache
  loadTLECache(category: string): TLE[] | null
}
```

**CelesTrak URLs**:
```
https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle
https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle
https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle
https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle
```

#### 3. Orbital Service (`src/services/orbital.service.ts`)
**Your task**: Implement orbital calculations using `satellite.js`

```typescript
import * as satellite from 'satellite.js';

class OrbitalService {
  // Calculate position at given time
  calculatePosition(tle: TLE, date: Date): Position3D {
    // Use satellite.js sgp4 propagator
    const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
    const positionAndVelocity = satellite.propagate(satrec, date);
    // Convert ECI to ECEF to lat/lon/altitude
    // Return Position3D
  }
  
  // Calculate velocity
  calculateVelocity(tle: TLE, date: Date): Velocity3D
  
  // Check if in sunlight
  isInSunlight(position: Position3D, date: Date): boolean
  
  // Calculate orbital period (minutes)
  calculateOrbitalPeriod(tle: TLE): number
  
  // Generate orbit path (array of positions)
  generateOrbitPath(tle: TLE, steps: number): Position3D[]
  
  // Calculate ground track
  calculateGroundTrack(tle: TLE, duration: number): Position2D[]
  
  // Calculate coverage area (footprint)
  calculateCoverageArea(position: Position3D, altitude: number): Position2D[]
}
```

**Implementation notes**:
- Use formulas from Opus's documentation
- Handle coordinate conversions (ECI → ECEF → Lat/Lon)
- Implement coverage cone geometry
- Cache orbital paths (don't recalculate every frame)

#### 4. Satellite Service (`src/services/satellite.service.ts`)
**Your task**: Manage satellite data

```typescript
class SatelliteService {
  private satellites: Map<string, Satellite>
  
  async loadSatellites(categories: string[]): Promise<void>
  
  // Update positions (called by client, not server)
  updatePositions(time: Date): void
  
  getAllSatellites(): Satellite[]
  getSatellite(id: string): Satellite | null
  filterByCategory(category: SatelliteCategory): Satellite[]
  getVisibleFromLocation(lat: number, lon: number): Satellite[]
}
```

#### 5. TLE Update Job
**Your task**: Schedule daily TLE updates

```typescript
import cron from 'node-cron';

// Update TLEs daily at midnight
cron.schedule('0 0 * * *', async () => {
  await tleService.updateAllCategories();
});
```

#### 6. REST Endpoints
```
GET  /api/satellites              # Get all satellites
GET  /api/satellites/:id          # Get specific satellite
GET  /api/satellites/category/:cat # By category
GET  /api/satellites/orbit/:id    # Get orbital path
POST /api/satellites/visible      # Visible from location
GET  /api/tle/update              # Trigger update
```

---

### PART B: Frontend Integration

#### 1. Satellite Layer Component (`src/components/Layers/SatelliteLayer.tsx`)
**Your task**: Render satellites on globe

**Features**:
- Display as points or small spheres
- Color by category:
  - ISS: Red
  - Starlink: Blue
  - GPS: Green
  - Weather: Yellow
  - Scientific: Purple
  - Debris: Gray
- Draw orbital paths (polylines)
- Show labels (name + altitude)
- Animate along orbit
- Click → info panel

**Performance**:
- Calculate positions at 60 FPS using `requestAnimationFrame`
- Use Web Worker if needed
- Limit rendered satellites (500 max)

#### 2. Client-Side Satellite.js Integration
**Your task**: Calculate positions in browser

```typescript
// In useEffect or custom hook
useEffect(() => {
  const animate = () => {
    const now = new Date();
    
    satellites.forEach(sat => {
      const position = calculatePosition(sat.tle, now);
      updateSatelliteEntity(sat.id, position);
    });
    
    requestAnimationFrame(animate);
  };
  
  animate();
  
  return () => cancelAnimationFrame(animationId);
}, [satellites]);
```

#### 3. Orbital Path Visualization
**Your task**: Render orbital paths

- Calculate one complete orbit
- Render as Cesium PolylineCollection
- Color matches satellite color
- Optional ground track
- Show ascending/descending nodes

#### 4. Coverage Area Rendering
**Your task**: Render satellite footprint

- Calculate coverage cone using Opus's formula
- Render as Cesium Polygon
- Update in real-time as satellite moves
- Toggle on/off for tracked satellite

#### 5. Satellite Store (`src/stores/useSatelliteStore.ts`)
**Your task**: State management

```typescript
interface SatelliteStore {
  satellites: Map<string, Satellite>;
  setSatellites: (satellites: Satellite[]) => void;
  updateSatellite: (id: string, satellite: Satellite) => void;
  getSatellite: (id: string) => Satellite | undefined;
  filteredSatellites: Satellite[];
  filters: SatelliteFilters;
  setFilters: (filters: SatelliteFilters) => void;
  trackedSatellite: string | null;
  trackSatellite: (id: string | null) => void;
}
```

#### 6. Satellite Info Panel
**Your task**: Display satellite details

```
Name: [name]
NORAD ID: [id]
Category: [category]
Altitude: [altitude] km
Velocity: [velocity] km/s
Period: [period] minutes
Inclination: [inclination]°
Apogee: [apogee] km
Perigee: [perigee] km
In Sunlight: [yes/no]
Next Pass: [time] (if tracking)
TLE Epoch: [tle_epoch]
```

#### 7. Satellite Tracking Feature
**Your task**: Implement "Track" button

- Camera follows satellite smoothly
- Show real-time altitude, velocity
- Show coverage cone
- Show next pass time (if tracking from location)

#### 8. Featured Satellites
**Your task**: Highlight important satellites

- ISS (International Space Station) - always visible
- Tiangong (Chinese Space Station)
- Hubble Space Telescope
- James Webb Space Telescope
- Starlink (show sample, not all 10,000)

#### 9. Filters
**Your task**: Add satellite filters

```typescript
interface SatelliteFilters {
  categories: SatelliteCategory[];
  altitudeMin: number;          // km
  altitudeMax: number;
  inclinationMin: number;       // degrees
  inclinationMax: number;
  nameSearch: string;
  showOrbits: boolean;
  showCoverage: boolean;
}
```

---

## Data Types

```typescript
interface Satellite {
  id: string;                  // NORAD catalog number
  name: string;
  intlDesignator: string;
  category: SatelliteCategory;
  tle: TLE;
  position: Position3D | null;
  velocity: Velocity3D | null;
  altitude: number | null;     // km
  visibility: boolean;         // In sunlight?
  period: number;              // minutes
  inclination: number;         // degrees
  apogee: number;              // km
  perigee: number;             // km
  lastUpdate: number;
}

interface TLE {
  line1: string;
  line2: string;
}

enum SatelliteCategory {
  SPACE_STATION = 'space_station',
  COMMUNICATION = 'communication',
  NAVIGATION = 'navigation',
  EARTH_OBSERVATION = 'earth_obs',
  WEATHER = 'weather',
  SCIENTIFIC = 'scientific',
  MILITARY = 'military',
  AMATEUR = 'amateur',
  DEBRIS = 'debris'
}
```

---

## Performance Optimizations

**Your task**: Implement these

- Don't render all Starlink (10,000+) → Show 100 random
- Use LOD for orbital paths
- Disable paths when zoomed out
- Limit calculations to visible satellites
- Consider Web Worker for heavy calculations

---

## Testing Checklist

- [ ] Backend fetches TLE from CelesTrak
- [ ] Satellites render with accurate positions
- [ ] ISS position matches real-time tracker
- [ ] Orbital paths render correctly
- [ ] Info panel shows accurate data
- [ ] Positions update in real-time (60 FPS)
- [ ] Category filters work
- [ ] Tracking follows satellite
- [ ] Coverage cone renders
- [ ] Performance OK (100+ satellites)
- [ ] No console errors

---

## Validation

**Compare ISS position with**:
- https://www.n2yo.com/
- https://www.heavens-above.com/

Positions should match within ~1km.

---

## Success Criteria

- [ ] Satellites visible on globe
- [ ] ISS position verified accurate
- [ ] Smooth real-time movement
- [ ] Orbital paths correct
- [ ] Info panel functional
- [ ] Tracking feature works
- [ ] Performance acceptable
- [ ] Code typed and clean

---

## Common Issues to Handle

- Satellites not moving → Check calculation loop
- Incorrect positions → Verify TLE parsing & SGP4
- Paths wrong → Check orbital period calculation
- Performance lag → Limit satellites, use LOD
- Satellites underground → Check altitude (positive)

---

## Resources

- **satellite.js docs**: https://github.com/shashwatak/satellite-js
- **CelesTrak**: https://celestrak.org/
- **Cesium Satellite Example**: https://sandcastle.cesium.com/?src=Satellite.html

---

## Next Phase

Once complete, hand off to **Claude Sonnet 4.5** for Phase 5 (Natural Events).
