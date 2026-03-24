# ADR-003: Client-Side Satellite Propagation

## Status
Accepted

## Context
Satellite tracking requires calculating positions from TLE (Two-Line Element) data. Options:
1. **Server-side**: Server calculates positions, sends to client
2. **Client-side**: Browser calculates positions using satellite.js
3. **Pre-computed**: Store positions in database, refresh periodically

## Decision
Use **client-side calculation** with the satellite.js library.

## Rationale

### Why Client-Side
- **No server needed**: Calculations run in browser at 60fps
- **Real-time accuracy**: Positions calculated for exact current time
- **Free**: No compute costs
- **Smooth animation**: Native requestAnimationFrame loop

### How It Works
1. Load TLE data once from CelesTrak (via API proxy)
2. Parse TLE into satellite records
3. Use SGP4 algorithm (satellite.js) to propagate positions
4. Update positions every frame (60fps) for smooth motion

### Performance
- satellite.js is lightweight (~15KB)
- Can handle 1000+ satellites at 60fps
- Only TLE fetch uses network (once per session or daily)

### Example Flow
```
Page Load
    ↓
Fetch TLE from /api/satellites/tle
    ↓
Parse TLE → satrec objects
    ↓
requestAnimationFrame loop:
    - propagate(satrec, new Date())
    - eciToGeodetic(position)
    - Update Cesium entities
    ↓
Repeat at 60fps
```

## Consequences

### Positive
- Real-time satellite positions without server
- Smooth 60fps animation
- Works offline after TLE load
- No API rate limits (calculation is local)

### Negative
- Initial TLE load required (~500KB for all sats)
- TLE data becomes stale after ~1 week
- CPU usage on client (minimal with modern browsers)

### Mitigations
- Lazy load satellites (only when layer enabled)
- Refresh TLE daily or on user request
- Limit displayed satellites (filter by type/visibility)

## Implementation

```typescript
import * as satellite from 'satellite.js';

function propagate(tle: { line1: string; line2: string }, date: Date) {
  const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
  const { position } = satellite.propagate(satrec, date);
  const gmst = satellite.gstime(date);
  const geo = satellite.eciToGeodetic(position, gmst);
  
  return {
    latitude: satellite.degreesLat(geo.latitude),
    longitude: satellite.degreesLong(geo.longitude),
    altitude: geo.height // km
  };
}
```
