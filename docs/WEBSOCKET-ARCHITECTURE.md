# WebSocket Architecture

## Overview

Real-time data delivery using WebSockets (Socket.io) for aircraft positions, ship movements, live events, and satellite updates. This document defines the WebSocket architecture, event types, room management, and scaling strategy.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         WEBSOCKET ARCHITECTURE                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐                       │
│   │  Client 1   │   │  Client 2   │   │  Client 3   │                       │
│   │ (Browser)   │   │ (Browser)   │   │ (Mobile)    │                       │
│   └──────┬──────┘   └──────┬──────┘   └──────┬──────┘                       │
│          │                 │                 │                               │
│          └────────────────────────────────────┘                              │
│                           │                                                  │
│                           ▼                                                  │
│              ┌────────────────────────┐                                     │
│              │     Load Balancer      │                                     │
│              │   (sticky sessions)    │                                     │
│              └───────────┬────────────┘                                     │
│                          │                                                   │
│          ┌───────────────┼───────────────┐                                  │
│          ▼               ▼               ▼                                  │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                          │
│   │  Server 1   │ │  Server 2   │ │  Server 3   │                          │
│   │ Socket.io   │ │ Socket.io   │ │ Socket.io   │                          │
│   └──────┬──────┘ └──────┬──────┘ └──────┬──────┘                          │
│          │               │               │                                   │
│          └───────────────┼───────────────┘                                  │
│                          │                                                   │
│                          ▼                                                   │
│              ┌────────────────────────┐                                     │
│              │     Redis Adapter      │                                     │
│              │  (cross-server sync)   │                                     │
│              └───────────┬────────────┘                                     │
│                          │                                                   │
│          ┌───────────────┼───────────────┐                                  │
│          ▼               ▼               ▼                                  │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                          │
│   │   Redis     │ │ PostgreSQL  │ │ Data Feeds  │                          │
│   │  Pub/Sub    │ │  (events)   │ │ (OpenSky)   │                          │
│   └─────────────┘ └─────────────┘ └─────────────┘                          │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Socket.io Server Setup

### Server Initialization

```typescript
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';

// Create Socket.io server
const io = new Server(httpServer, {
    cors: {
        origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
        credentials: true
    },
    
    // Connection settings
    pingTimeout: 60000,
    pingInterval: 25000,
    
    // Transport settings
    transports: ['websocket', 'polling'],
    
    // Size limits
    maxHttpBufferSize: 1e6,  // 1MB
    
    // Connection state recovery
    connectionStateRecovery: {
        maxDisconnectionDuration: 2 * 60 * 1000,  // 2 minutes
        skipMiddlewares: true
    }
});

// Redis adapter for multi-server scaling
const pubClient = new Redis(process.env.REDIS_URL);
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));
```

### Authentication Middleware

```typescript
import { verifyAccessToken } from './auth';

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth.token || 
                      socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
            // Allow anonymous connections with limited access
            socket.data.user = null;
            socket.data.role = 'guest';
            return next();
        }
        
        const payload = await verifyAccessToken(token);
        socket.data.user = payload;
        socket.data.role = payload.role;
        
        next();
    } catch (error) {
        next(new Error('Authentication failed'));
    }
});
```

---

## Room Structure

### Room Hierarchy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            ROOM STRUCTURE                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  GLOBAL ROOMS (all users can join)                                          │
│  ──────────────────────────────────                                         │
│  • aircraft:global         → All aircraft updates                           │
│  • ships:global            → All ship updates                               │
│  • events:global           → All event updates                              │
│  • earthquakes:global      → All earthquake alerts                          │
│                                                                              │
│  GEOGRAPHIC ROOMS (location-based filtering)                                │
│  ────────────────────────────────────────────                               │
│  • aircraft:region:{regionCode}   → Aircraft in specific region            │
│  • ships:region:{regionCode}      → Ships in specific region               │
│  • events:region:{regionCode}     → Events in specific region              │
│                                                                              │
│  Region codes: eu, na, sa, af, as, oc, me (continents/regions)             │
│                                                                              │
│  ENTITY TRACKING (specific items)                                           │
│  ─────────────────────────────────                                          │
│  • aircraft:track:{icao24}        → Track specific aircraft                │
│  • ships:track:{mmsi}             → Track specific ship                    │
│  • satellite:track:{noradId}      → Track specific satellite               │
│                                                                              │
│  USER ROOMS (private)                                                        │
│  ─────────────────────                                                       │
│  • user:{userId}                  → Private notifications                   │
│  • user:{userId}:alerts           → Custom alert delivery                   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Room Management

```typescript
// Room subscription limits
const ROOM_LIMITS = {
    maxRoomsPerSocket: 20,
    maxTrackingPerSocket: 10,
    maxGlobalRooms: 5
};

// Join room with validation
async function joinRoom(socket: Socket, room: string): Promise<boolean> {
    // Check room limit
    if (socket.rooms.size >= ROOM_LIMITS.maxRoomsPerSocket) {
        socket.emit('error', { code: 'ROOM_LIMIT', message: 'Maximum rooms reached' });
        return false;
    }
    
    // Validate room name
    if (!isValidRoom(room)) {
        socket.emit('error', { code: 'INVALID_ROOM', message: 'Invalid room name' });
        return false;
    }
    
    // Check permissions
    if (room.startsWith('user:') && !socket.data.user) {
        socket.emit('error', { code: 'UNAUTHORIZED', message: 'Authentication required' });
        return false;
    }
    
    await socket.join(room);
    logger.debug({ socketId: socket.id, room }, 'Socket joined room');
    return true;
}

// Leave room
async function leaveRoom(socket: Socket, room: string): Promise<void> {
    await socket.leave(room);
    logger.debug({ socketId: socket.id, room }, 'Socket left room');
}
```

---

## Event Types

### Client → Server Events

```typescript
interface ClientToServerEvents {
    // Room management
    'subscribe': (data: { rooms: string[] }) => void;
    'unsubscribe': (data: { rooms: string[] }) => void;
    
    // Entity tracking
    'track:aircraft': (data: { icao24: string }) => void;
    'untrack:aircraft': (data: { icao24: string }) => void;
    'track:ship': (data: { mmsi: string }) => void;
    'untrack:ship': (data: { mmsi: string }) => void;
    
    // View state
    'viewport:update': (data: ViewportData) => void;
    
    // Heartbeat
    'ping': () => void;
}

interface ViewportData {
    bounds: {
        north: number;
        south: number;
        east: number;
        west: number;
    };
    zoom: number;
    center: { lat: number; lng: number };
}
```

### Server → Client Events

```typescript
interface ServerToClientEvents {
    // Connection
    'connected': (data: { socketId: string; serverTime: number }) => void;
    'reconnected': (data: { missedEvents: number }) => void;
    
    // Aircraft
    'aircraft:update': (data: AircraftUpdate[]) => void;
    'aircraft:remove': (data: { icao24: string[] }) => void;
    
    // Ships
    'ships:update': (data: ShipUpdate[]) => void;
    'ships:remove': (data: { mmsi: string[] }) => void;
    
    // Events
    'events:new': (data: EventData[]) => void;
    'events:update': (data: EventData[]) => void;
    
    // Earthquakes
    'earthquake:alert': (data: EarthquakeData) => void;
    
    // System
    'error': (data: { code: string; message: string }) => void;
    'pong': () => void;
}
```

### Event Payloads

```typescript
interface AircraftUpdate {
    icao24: string;
    callsign: string | null;
    latitude: number;
    longitude: number;
    altitude: number;          // meters
    velocity: number;          // m/s
    heading: number;           // degrees
    verticalRate: number;      // m/s
    onGround: boolean;
    timestamp: number;         // Unix timestamp
}

interface ShipUpdate {
    mmsi: string;
    name: string | null;
    latitude: number;
    longitude: number;
    heading: number;
    speed: number;             // knots
    shipType: string;
    destination: string | null;
    timestamp: number;
}

interface EventData {
    id: string;
    type: 'conflict' | 'protest' | 'disaster' | 'political';
    title: string;
    latitude: number;
    longitude: number;
    severity: number;          // 1-10
    timestamp: number;
    source: string;
}

interface EarthquakeData {
    id: string;
    magnitude: number;
    depth: number;             // km
    latitude: number;
    longitude: number;
    location: string;
    timestamp: number;
    tsunamiWarning: boolean;
}
```

---

## Connection Handling

### Connection Lifecycle

```typescript
io.on('connection', (socket: Socket) => {
    const clientIp = getClientIP(socket);
    
    logger.info({
        event: 'socket_connect',
        socketId: socket.id,
        userId: socket.data.user?.id,
        ip: clientIp
    }, 'Client connected');
    
    // Send welcome message
    socket.emit('connected', {
        socketId: socket.id,
        serverTime: Date.now()
    });
    
    // Handle subscriptions
    socket.on('subscribe', async (data) => {
        for (const room of data.rooms) {
            await joinRoom(socket, room);
        }
        socket.emit('subscribed', { rooms: Array.from(socket.rooms) });
    });
    
    socket.on('unsubscribe', async (data) => {
        for (const room of data.rooms) {
            await leaveRoom(socket, room);
        }
    });
    
    // Handle entity tracking
    socket.on('track:aircraft', async (data) => {
        const trackingCount = countTracking(socket, 'aircraft');
        if (trackingCount >= ROOM_LIMITS.maxTrackingPerSocket) {
            socket.emit('error', { code: 'TRACK_LIMIT', message: 'Maximum tracking limit reached' });
            return;
        }
        await joinRoom(socket, `aircraft:track:${data.icao24}`);
    });
    
    // Handle viewport updates
    socket.on('viewport:update', (data) => {
        socket.data.viewport = data;
        // Optionally adjust room subscriptions based on viewport
    });
    
    // Heartbeat
    socket.on('ping', () => {
        socket.emit('pong');
    });
    
    // Disconnection
    socket.on('disconnect', (reason) => {
        logger.info({
            event: 'socket_disconnect',
            socketId: socket.id,
            userId: socket.data.user?.id,
            reason
        }, 'Client disconnected');
    });
});
```

---

## Data Broadcasting

### Broadcast Patterns

```typescript
class BroadcastService {
    constructor(private io: Server) {}
    
    // Broadcast to all clients in a room
    broadcastToRoom(room: string, event: string, data: any): void {
        this.io.to(room).emit(event, data);
    }
    
    // Broadcast with compression for large payloads
    broadcastCompressed(room: string, event: string, data: any): void {
        const compressed = compress(JSON.stringify(data));
        this.io.to(room).compress(true).emit(event, compressed);
    }
    
    // Broadcast aircraft updates
    broadcastAircraftUpdates(updates: AircraftUpdate[]): void {
        // Global broadcast
        this.broadcastToRoom('aircraft:global', 'aircraft:update', updates);
        
        // Regional broadcasts
        const byRegion = groupByRegion(updates);
        for (const [region, regionUpdates] of Object.entries(byRegion)) {
            this.broadcastToRoom(`aircraft:region:${region}`, 'aircraft:update', regionUpdates);
        }
        
        // Individual tracking
        for (const update of updates) {
            this.broadcastToRoom(`aircraft:track:${update.icao24}`, 'aircraft:update', [update]);
        }
    }
    
    // Broadcast new events
    broadcastNewEvents(events: EventData[]): void {
        this.broadcastToRoom('events:global', 'events:new', events);
        
        // Regional broadcasts
        const byRegion = groupByRegion(events);
        for (const [region, regionEvents] of Object.entries(byRegion)) {
            this.broadcastToRoom(`events:region:${region}`, 'events:new', regionEvents);
        }
    }
    
    // Broadcast earthquake alert (high priority)
    broadcastEarthquakeAlert(earthquake: EarthquakeData): void {
        this.io.to('earthquakes:global').volatile.emit('earthquake:alert', earthquake);
        
        // Also notify regional subscribers
        const region = getRegionForLocation(earthquake.latitude, earthquake.longitude);
        this.io.to(`events:region:${region}`).volatile.emit('earthquake:alert', earthquake);
    }
}
```

### Data Feed Integration

```typescript
class DataFeedProcessor {
    constructor(
        private broadcast: BroadcastService,
        private redis: Redis
    ) {}
    
    // Process OpenSky data
    async processAircraftFeed(data: OpenSkyResponse): Promise<void> {
        const updates = data.states.map(state => ({
            icao24: state[0],
            callsign: state[1]?.trim() || null,
            latitude: state[6],
            longitude: state[5],
            altitude: state[7] || state[13],
            velocity: state[9],
            heading: state[10],
            verticalRate: state[11],
            onGround: state[8],
            timestamp: state[3] || data.time
        }));
        
        // Broadcast updates
        this.broadcast.broadcastAircraftUpdates(updates);
        
        // Store for late joiners
        await this.redis.setex('latest:aircraft', 30, JSON.stringify(updates));
    }
    
    // Process GDELT events
    async processEventFeed(events: GDELTEvent[]): Promise<void> {
        const processed = events.map(event => ({
            id: event.globalEventId,
            type: mapGDELTType(event.eventCode),
            title: event.title,
            latitude: event.lat,
            longitude: event.lon,
            severity: calculateSeverity(event),
            timestamp: new Date(event.dateAdded).getTime(),
            source: event.sourceUrl
        }));
        
        // Broadcast new events
        this.broadcast.broadcastNewEvents(processed);
    }
}
```

---

## Scaling with Redis

### Redis Pub/Sub Integration

```typescript
// Message types for Redis pub/sub
interface RedisMessage {
    type: 'aircraft' | 'ships' | 'events' | 'earthquake' | 'system';
    room?: string;
    event: string;
    data: any;
    timestamp: number;
}

class RedisPubSubBridge {
    private publisher: Redis;
    private subscriber: Redis;
    
    constructor(redisUrl: string) {
        this.publisher = new Redis(redisUrl);
        this.subscriber = new Redis(redisUrl);
    }
    
    // Publish message to all servers
    async publish(message: RedisMessage): Promise<void> {
        await this.publisher.publish('osint:broadcast', JSON.stringify(message));
    }
    
    // Subscribe to messages from other servers
    subscribe(io: Server): void {
        this.subscriber.subscribe('osint:broadcast');
        
        this.subscriber.on('message', (channel, rawMessage) => {
            const message: RedisMessage = JSON.parse(rawMessage);
            
            if (message.room) {
                io.to(message.room).emit(message.event, message.data);
            } else {
                io.emit(message.event, message.data);
            }
        });
    }
}
```

### Connection State Recovery

```typescript
// Store connection state in Redis for recovery
async function saveConnectionState(socket: Socket): Promise<void> {
    const state = {
        rooms: Array.from(socket.rooms).filter(r => r !== socket.id),
        viewport: socket.data.viewport,
        userId: socket.data.user?.id,
        timestamp: Date.now()
    };
    
    await redis.setex(
        `socket:state:${socket.id}`,
        300,  // 5 minutes
        JSON.stringify(state)
    );
}

// Restore connection state after reconnect
async function restoreConnectionState(socket: Socket): Promise<void> {
    const state = await redis.get(`socket:state:${socket.id}`);
    if (!state) return;
    
    const parsed = JSON.parse(state);
    
    // Rejoin rooms
    for (const room of parsed.rooms) {
        await socket.join(room);
    }
    
    // Restore viewport
    socket.data.viewport = parsed.viewport;
    
    // Send missed updates since last seen
    const missedUpdates = await getMissedUpdates(parsed.timestamp);
    if (missedUpdates.length > 0) {
        socket.emit('reconnected', { 
            missedEvents: missedUpdates.length,
            updates: missedUpdates 
        });
    }
}
```

---

## Monitoring

### WebSocket Metrics

```typescript
const wsMetrics = {
    connectionsTotal: new Gauge('ws_connections_total'),
    connectionsActive: new Gauge('ws_connections_active'),
    messagesReceived: new Counter('ws_messages_received_total', { labels: ['event'] }),
    messagesSent: new Counter('ws_messages_sent_total', { labels: ['event'] }),
    errors: new Counter('ws_errors_total', { labels: ['type'] })
};

// Update metrics
io.on('connection', (socket) => {
    wsMetrics.connectionsTotal.inc();
    wsMetrics.connectionsActive.inc();
    
    socket.onAny((event) => {
        wsMetrics.messagesReceived.inc({ event });
    });
    
    socket.on('disconnect', () => {
        wsMetrics.connectionsActive.dec();
    });
});

// Periodic metrics export
setInterval(async () => {
    const sockets = await io.fetchSockets();
    wsMetrics.connectionsActive.set(sockets.length);
    
    const rooms = io.sockets.adapter.rooms;
    logger.debug({
        event: 'ws_metrics',
        connections: sockets.length,
        rooms: rooms.size
    });
}, 30000);
```

---

## Summary

### Event Reference

| Direction | Event | Description |
|-----------|-------|-------------|
| C→S | subscribe | Join rooms |
| C→S | unsubscribe | Leave rooms |
| C→S | track:aircraft | Track specific aircraft |
| C→S | viewport:update | Update visible area |
| S→C | connected | Connection established |
| S→C | aircraft:update | Aircraft position updates |
| S→C | ships:update | Ship position updates |
| S→C | events:new | New events |
| S→C | earthquake:alert | Earthquake notification |

### Room Types

| Room Pattern | Description |
|--------------|-------------|
| `{type}:global` | All updates of type |
| `{type}:region:{code}` | Regional updates |
| `{type}:track:{id}` | Individual entity tracking |
| `user:{id}` | Private user room |

### Configuration

```typescript
const WEBSOCKET_CONFIG = {
    pingTimeout: 60000,
    pingInterval: 25000,
    maxRoomsPerSocket: 20,
    maxTrackingPerSocket: 10,
    connectionRecoveryDuration: 120000
};
```
