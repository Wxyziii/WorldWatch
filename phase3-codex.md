# PHASE 3 — Ship Tracking (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing real-time ship tracking using AIS data via AISStream WebSocket API.

**⚠️ CRITICAL**: This is very similar to Phase 2 (Aircraft). Follow the same patterns. Build backend AIS ingestion + frontend ship visualization.

---

## Your Responsibilities

### PART A: Backend Service

#### 1. AIS Service (`src/services/ais.service.ts`)
**Your task**: Build AISStream WebSocket client

```typescript
class AISService {
  private ws: WebSocket;
  
  // Connect to AISStream
  connect(apiKey: string, bounds?: BoundingBox): void
  
  // Subscribe to regions or ship types
  subscribe(filter: AISFilter): void
  
  // Handle incoming AIS messages
  onMessage(callback: (ship: Ship) => void): void
  
  // Reconnection with exponential backoff
  reconnect(): void
}
```

**AISStream Setup**:
```typescript
const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');

ws.send(JSON.stringify({
  APIKey: process.env.AISSTREAM_API_KEY,
  BoundingBoxes: [[[-90, -180], [90, 180]]]  // Global
}));
```

#### 2. Ship Service (`src/services/ship.service.ts`)
**Your task**: Manage ship state

```typescript
class ShipService {
  private shipCache: Map<string, Ship>
  
  addOrUpdateShip(ship: Ship): void
  getAllShips(): Ship[]
  getShip(mmsi: string): Ship | null
  filterShips(filter: ShipFilter): Ship[]
  cleanupStaleShips(): void  // 30 min timeout
}
```

#### 3. Port Service (`src/services/port.service.ts`)
**Your task**: Load port data

```typescript
interface Port {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  type: 'seaport' | 'river_port' | 'container_terminal';
  unlocode: string;  // UN/LOCODE
}

class PortService {
  loadPorts(): Port[]
  getPortsInBounds(bounds: BoundingBox): Port[]
  findNearestPort(lat: number, lon: number): Port | null
}
```

**Port Data Source**: Create `data/ports.json` with ~500 major ports

#### 4. REST Endpoints
```
GET  /api/ships              # Get all ships
GET  /api/ships/:mmsi        # Get specific ship
POST /api/ships/filter       # Filter ships
GET  /api/ports              # Get all ports
GET  /api/ports/bounds       # Get ports in bounds
```

#### 5. WebSocket Events
```typescript
// Server → Client
'ships:update'      // Batch updates every 10s
'ships:add'         // New ship
'ships:remove'      // Ship disappeared

// Client → Server
'ships:subscribe'   // Subscribe
'ships:unsubscribe' // Unsubscribe
```

---

### PART B: Frontend Integration

#### 1. Ship Layer Component (`src/components/Layers/ShipLayer.tsx`)
**Your task**: Render ships on globe

**Features**:
- Display ships as billboard icons (by ship type)
- Rotate icon based on heading/COG
- Color by navigation status:
  - Green: Underway
  - Yellow: At anchor
  - Red: Not under command / Aground
  - Blue: Moored
- Show ship name label
- Click → info panel
- Smooth interpolation

#### 2. Ship Icons
**Your task**: Create/source icons for:
- Cargo ship (container)
- Tanker (oil tanker)
- Passenger ship (cruise)
- Fishing vessel
- Tug boat
- Sailing vessel
- Military vessel
- Generic ship (default)

Store in `src/assets/icons/ships/`

#### 3. Port Markers (`src/components/Layers/PortLayer.tsx`)
**Your task**: Render port markers

- Circle markers for ports
- Size by importance
- Color: Gray (inactive), Green (highlighted)
- Label on hover
- Click → port info panel

#### 4. Ship Store (`src/stores/useShipStore.ts`)
**Your task**: State management

```typescript
interface ShipStore {
  ships: Map<string, Ship>;
  addOrUpdateShip: (ship: Ship) => void;
  removeShip: (mmsi: string) => void;
  setShips: (ships: Ship[]) => void;
  getShip: (mmsi: string) => Ship | undefined;
  filteredShips: Ship[];
  filters: ShipFilters;
  setFilters: (filters: ShipFilters) => void;
}
```

#### 5. Ship Info Panel
**Your task**: Display ship details

```
Name: [name]
Type: [shipType]
MMSI: [mmsi]
IMO: [imo]
Callsign: [callsign]
Status: [navStatus]
Speed: [sog] knots ([sog_kmh] km/h)
Course: [cog]° [direction]
Heading: [heading]°
Destination: [destination]
ETA: [eta]
Length: [length] m
Width: [width] m
Draught: [draught] m
Last Update: [time_ago]
```

#### 6. Ship Trails
**Your task**: Render ship wake

- Store last 50 positions
- Render as polyline
- Color by ship type
- Toggle on/off

#### 7. Filters
**Your task**: Add ship filters in Sidebar

```typescript
interface ShipFilters {
  shipTypes: ShipType[];
  navStatuses: NavigationStatus[];
  speedMin: number;             // knots
  speedMax: number;
  nameSearch: string;
  showAnchored: boolean;
}
```

---

## Data Types

```typescript
interface Ship {
  mmsi: string;                 // Unique ID
  imo: string | null;
  name: string;
  callsign: string | null;
  shipType: ShipType;
  latitude: number;
  longitude: number;
  sog: number;                  // Speed Over Ground (knots)
  cog: number;                  // Course Over Ground (degrees)
  heading: number | null;       // True heading
  navStatus: NavigationStatus;
  destination: string | null;
  eta: string | null;
  draught: number | null;       // meters
  length: number | null;
  width: number | null;
  lastUpdate: number;
  trail?: Position2D[];
}

enum ShipType {
  CARGO = 'cargo',
  TANKER = 'tanker',
  PASSENGER = 'passenger',
  FISHING = 'fishing',
  TUG = 'tug',
  PLEASURE_CRAFT = 'pleasure',
  MILITARY = 'military',
  SAILING = 'sailing',
  OTHER = 'other'
}

enum NavigationStatus {
  UNDERWAY_ENGINE = 'underway_engine',
  AT_ANCHOR = 'at_anchor',
  NOT_UNDER_COMMAND = 'not_under_command',
  RESTRICTED_MANEUVERABILITY = 'restricted',
  CONSTRAINED_BY_DRAUGHT = 'constrained',
  MOORED = 'moored',
  AGROUND = 'aground',
  ENGAGED_IN_FISHING = 'fishing',
  UNDERWAY_SAILING = 'underway_sailing',
  UNDEFINED = 'undefined'
}
```

---

## Backend Folder Structure

```
backend/src/
├── services/
│   ├── ais.service.ts
│   ├── ship.service.ts
│   └── port.service.ts
├── controllers/
│   └── ship.controller.ts
├── models/
│   └── ship.model.ts
├── types/
│   └── ship.types.ts
└── data/
    └── ports.json
```

---

## Performance Optimizations

- Viewport culling (only visible ships)
- Clustering when zoomed out
- Entity collection for performance
- Throttle updates with many ships
- Lazy load port data

---

## Testing Checklist

- [ ] Backend connects to AISStream
- [ ] Ships display with correct icons
- [ ] Icons rotate based on heading/COG
- [ ] Click shows info panel
- [ ] Ship trails render
- [ ] Ports display as markers
- [ ] Filters work (type, status)
- [ ] Layer toggles ships and ports
- [ ] Performance OK (1000+ ships)
- [ ] WebSocket auto-reconnects
- [ ] No console errors

---

## Testing Areas

Focus testing on:
- **Busy areas**: Singapore, English Channel, Mediterranean
- **Ports**: Rotterdam, Shanghai, Los Angeles
- **Ship types**: Mix of cargo, tankers, passenger ships

---

## Common Issues to Handle

- No ships appearing → Check AISStream API key
- Ships jumping → Check interpolation
- Icons not rotating → Verify COG is 0-360
- Ports not loading → Check ports.json path
- Performance lag → Clustering & culling

---

## Success Criteria

- [ ] Ships visible on globe
- [ ] Smooth movement
- [ ] Info panel functional
- [ ] Ports displayed
- [ ] Filters working
- [ ] Performance acceptable
- [ ] Code typed and clean

---

## Next Phase

Once complete, hand off to **Claude Opus 4.5 + GPT Codex 5.3** for Phase 4 (Satellites) — this is a complex phase requiring orbital mechanics.
