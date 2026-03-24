# PHASE 2 — Aircraft Tracking (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing real-time aircraft tracking with OpenSky Network API integration, WebSocket server, and smooth aircraft rendering.

**⚠️ CRITICAL**: Build both backend API service AND frontend visualization. This is heavy API + WebSocket + rendering work.

---

## Your Responsibilities

### PART A: Backend Service

#### 1. Project Setup
```bash
cd backend
npm init -y
npm install express socket.io axios cors dotenv
npm install -D @types/express @types/node @types/cors typescript ts-node nodemon
npx tsc --init
```

#### 2. OpenSky Service (`src/services/opensky.service.ts`)
**Your task**: Build OpenSky API client

```typescript
class OpenSkyService {
  // Fetch all aircraft (global or bounded)
  async getAllAircraft(bounds?: BoundingBox): Promise<OpenSkyResponse>
  
  // Fetch specific aircraft by ICAO24
  async getAircraftByICAO(icao24: string): Promise<OpenSkyAircraft | null>
  
  // Rate limiting: 10 requests/min for anonymous
  // Implement request throttling
}
```

**API Endpoint**: `https://opensky-network.org/api/states/all`

**Features**:
- Request throttling (10 req/min)
- Error handling with retries
- Response caching (10 sec)
- Bounding box filtering

#### 3. Aircraft Service (`src/services/aircraft.service.ts`)
**Your task**: Manage aircraft state

```typescript
class AircraftService {
  private aircraftCache: Map<string, Aircraft>
  
  async updateAircraftData(): Promise<void>
  getAllAircraft(): Aircraft[]
  getAircraft(icao24: string): Aircraft | null
  cleanupStaleAircraft(): void  // Remove if not updated in 5 min
}
```

#### 4. WebSocket Service (`src/services/websocket.service.ts`)
**Your task**: Build Socket.io server

```typescript
class WebSocketService {
  private io: SocketIO.Server
  
  init(httpServer: Server): void
  broadcastAircraftUpdate(aircraft: Aircraft[]): void
  onConnection(socket: Socket): void
}
```

**Events**:
- `aircraft:update` → Batch updates every 5s
- `aircraft:add` → New aircraft detected
- `aircraft:remove` → Aircraft disappeared
- `aircraft:subscribe` → Client subscribes
- `aircraft:track` → Track specific aircraft

#### 5. REST Endpoints
```
GET  /api/aircraft          # Get all aircraft snapshot
GET  /api/aircraft/:icao24  # Get specific aircraft
GET  /api/aircraft/bounds   # Get aircraft in bounding box
POST /api/aircraft/filter   # Filter by criteria
```

#### 6. Update Strategy
- Fetch from OpenSky every **10 seconds**
- Cache in memory (Map or Redis)
- Broadcast via WebSocket every **5 seconds**
- Frontend interpolates between updates

---

### PART B: Frontend Integration

#### 1. Aircraft Layer Component (`src/components/Layers/AircraftLayer.tsx`)
**Your task**: Render aircraft on globe

**Features**:
- Display as billboard icons (airplane SVG)
- Rotate icon based on heading
- Color by altitude:
  - Ground: Gray
  - 0-3000m: Green
  - 3000-10000m: Yellow
  - >10000m: Blue
  - >12000m: Red
- Show callsign label
- Click → show info panel
- Smooth interpolation between updates

#### 2. Position Interpolation
**Your task**: Implement smooth movement

```typescript
// Calculate intermediate positions between updates
// Update at 30 FPS
// Handle dateline crossing
function interpolatePosition(
  current: Position,
  next: Position,
  progress: number
): Position
```

#### 3. Aircraft Store (`src/stores/useAircraftStore.ts`)
**Your task**: State management

```typescript
interface AircraftStore {
  aircraft: Map<string, Aircraft>;
  addOrUpdateAircraft: (aircraft: Aircraft) => void;
  removeAircraft: (icao24: string) => void;
  setAircraft: (aircraft: Aircraft[]) => void;
  getAircraft: (icao24: string) => Aircraft | undefined;
  filteredAircraft: Aircraft[];
  filters: AircraftFilters;
  setFilters: (filters: AircraftFilters) => void;
}
```

#### 4. WebSocket Client (`src/services/websocket.ts`)
**Your task**: Connect to backend

- Connect on component mount
- Listen for `aircraft:update`
- Update store
- Re-render entities
- Auto-reconnect on disconnect

#### 5. Aircraft Info Panel
**Your task**: Update InfoPanel.tsx for aircraft

```
Flight: [callsign]
ICAO24: [icao24]
Altitude: [altitude] m / [altitude_feet] ft
Speed: [velocity] km/h
Heading: [heading]° [N/NE/E/SE/S/SW/W/NW]
Vertical Rate: [vertical_rate] m/s (climbing/descending)
On Ground: [yes/no]
Origin: [origin]
Destination: [destination]
Last Update: [time_ago]
```

#### 6. Aircraft Trails
**Your task**: Render historical positions

- Store last 50 positions per aircraft
- Render as polyline
- Fade opacity (gradient)
- Toggle on/off in settings

#### 7. Filters
**Your task**: Add filter controls in Sidebar

```typescript
interface AircraftFilters {
  altitudeMin: number;      // meters
  altitudeMax: number;      // meters
  speedMin: number;         // km/h
  speedMax: number;         // km/h
  onGroundOnly: boolean;
  callsignSearch: string;
}
```

---

## Data Types

```typescript
interface Aircraft {
  icao24: string;           // Unique ID
  callsign: string | null;  // Flight number
  origin: string | null;
  destination: string | null;
  latitude: number;
  longitude: number;
  altitude: number;         // meters
  velocity: number;         // m/s
  heading: number;          // 0-360 degrees
  verticalRate: number;     // m/s
  onGround: boolean;
  lastUpdate: number;       // Unix timestamp
  trail?: Position3D[];
}
```

---

## Backend Folder Structure

```
backend/src/
├── services/
│   ├── opensky.service.ts
│   ├── aircraft.service.ts
│   └── websocket.service.ts
├── controllers/
│   └── aircraft.controller.ts
├── types/
│   └── aircraft.types.ts
├── utils/
│   └── dataTransform.ts
├── config/
│   └── config.ts
├── app.ts
└── server.ts
```

---

## Performance Optimizations

**Your task**: Implement these optimizations

- Viewport culling (only render visible aircraft)
- Entity collection (Cesium performance)
- Debounce filter updates
- Limit rendered aircraft when zoomed out
- Optional clustering (1000+ aircraft)

---

## Testing Checklist

- [ ] Backend fetches from OpenSky every 10s
- [ ] WebSocket broadcasts every 5s
- [ ] Aircraft appear on globe with icons
- [ ] Icons rotate based on heading
- [ ] Click shows info panel
- [ ] Smooth movement (interpolation works)
- [ ] Trails render correctly
- [ ] Filters work (altitude, speed)
- [ ] Layer toggle shows/hides aircraft
- [ ] No performance issues (1000+ aircraft)
- [ ] WebSocket auto-reconnects
- [ ] No console errors

---

## Success Criteria

- [ ] Backend running and fetching data
- [ ] WebSocket server operational
- [ ] Frontend displays aircraft
- [ ] Smooth animations
- [ ] Info panel shows details
- [ ] Filters functional
- [ ] Performance acceptable
- [ ] Code is typed and clean

---

## Common Issues to Handle

- OpenSky API down → Graceful degradation
- Aircraft not moving → Check interpolation timing
- Icons not rotating → Verify heading is 0-360
- Performance lag → Implement viewport culling
- WebSocket disconnect → Exponential backoff reconnect

---

## Next Phase

Once complete, hand off to **GPT Codex 5.3** for Phase 3 (Ship Tracking).
