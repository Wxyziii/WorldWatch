# Phase 8 Handoff: Backend Architecture Implementation

## Summary

This document provides implementation guidance for the backend architecture designed in Phase 8A. All design decisions, data structures, and algorithms are documented in detail to enable implementation without ambiguity.

---

## Deliverables Created

| Document | Description |
|----------|-------------|
| `BACKEND-ARCHITECTURE.md` | System architecture, technology choices, directory structure |
| `database-schema.sql` | Complete PostgreSQL + PostGIS schema with partitioning |
| `AUTH-DESIGN.md` | JWT authentication, API keys, RBAC |
| `RATE-LIMITING.md` | Tiered rate limits, Redis implementation |
| `CACHING-STRATEGY.md` | Multi-tier caching, TTL strategy, invalidation |
| `ERROR-HANDLING.md` | Error codes, logging, exception patterns |
| `WEBSOCKET-ARCHITECTURE.md` | Socket.io events, rooms, Redis scaling |
| `SECURITY.md` | OWASP mitigations, security headers, CORS |
| `MONITORING.md` | Prometheus metrics, Grafana dashboards, alerting |

---

## Technology Stack

### Core Technologies

| Component | Technology | Version |
|-----------|------------|---------|
| Runtime | Node.js | 20 LTS |
| Framework | Express.js | 4.x |
| Language | TypeScript | 5.x |
| Database | PostgreSQL + PostGIS | 16 + 3.4 |
| Cache | Redis | 7.x |
| ORM | Prisma | 5.x |
| WebSockets | Socket.io | 4.x |
| Validation | Zod | 3.x |

### Key Dependencies

```json
{
    "dependencies": {
        "express": "^4.18.0",
        "socket.io": "^4.7.0",
        "@socket.io/redis-adapter": "^8.2.0",
        "@prisma/client": "^5.0.0",
        "ioredis": "^5.3.0",
        "jsonwebtoken": "^9.0.0",
        "bcrypt": "^5.1.0",
        "zod": "^3.22.0",
        "helmet": "^7.0.0",
        "cors": "^2.8.0",
        "pino": "^8.15.0",
        "prom-client": "^15.0.0"
    }
}
```

---

## Implementation Order

### Phase 1: Foundation (Week 1)

1. **Project Setup**
   - Initialize TypeScript project
   - Configure ESLint, Prettier
   - Set up environment configuration
   - Create directory structure

2. **Database**
   - Run `database-schema.sql` to create schema
   - Configure Prisma with PostgreSQL
   - Implement database connection pool
   - Create seed scripts

3. **Basic Express Server**
   - Set up Express with middleware
   - Implement health check endpoints
   - Configure error handling middleware
   - Set up request logging

### Phase 2: Authentication (Week 2)

4. **User Authentication**
   - Implement registration/login endpoints
   - JWT token generation and verification
   - Refresh token rotation
   - Password hashing with bcrypt

5. **API Key System**
   - API key generation
   - Key validation middleware
   - Usage tracking

6. **Authorization**
   - Role-based permission checks
   - Resource ownership validation

### Phase 3: Core API (Week 3)

7. **Data Endpoints**
   - Aircraft API (`/api/aircraft`)
   - Ships API (`/api/ships`)
   - Events API (`/api/events`)
   - Satellites API (`/api/satellites`)

8. **Caching Layer**
   - Redis cache service
   - Cache-aside pattern implementation
   - TTL configuration

9. **Rate Limiting**
   - Redis-based rate limiter
   - Tiered limits by auth type
   - Response headers

### Phase 4: Real-Time (Week 4)

10. **WebSocket Server**
    - Socket.io initialization
    - Authentication middleware
    - Room management

11. **Data Broadcasting**
    - Aircraft position updates
    - Event notifications
    - Redis adapter for scaling

12. **External Data Feeds**
    - OpenSky integration
    - GDELT processing
    - CelesTrak TLE fetching

### Phase 5: Production (Week 5)

13. **Security Hardening**
    - Security headers (Helmet)
    - CORS configuration
    - Input validation

14. **Monitoring**
    - Prometheus metrics endpoint
    - Health check endpoints
    - Structured logging

15. **Deployment**
    - Docker containerization
    - Environment configuration
    - CI/CD pipeline

---

## Key Implementation Details

### Authentication Flow

```typescript
// Login endpoint
POST /api/auth/login
Request: { email: string, password: string }
Response: { accessToken: string, refreshToken: string, user: User }

// Token refresh
POST /api/auth/refresh
Request: { refreshToken: string }
Response: { accessToken: string, refreshToken: string }

// JWT payload
interface TokenPayload {
    sub: string;       // User ID
    email: string;
    role: 'admin' | 'moderator' | 'user' | 'guest';
    jti: string;       // Token ID for revocation
    iat: number;
    exp: number;
}

// Token lifetimes
ACCESS_TOKEN_EXPIRY = 15 minutes
REFRESH_TOKEN_EXPIRY = 7 days
```

### Rate Limit Configuration

```typescript
// Tiers
const RATE_LIMITS = {
    anonymous: { perHour: 100, perMinute: 10 },
    authenticated: { perHour: 1000, perMinute: 60 },
    apiKey: { perHour: 5000, perMinute: 120 },
    admin: { perHour: Infinity, perMinute: Infinity }
};

// Sensitive endpoints
const ENDPOINT_LIMITS = {
    '/api/auth/login': { perMinute: 5, perHour: 20 },
    '/api/auth/register': { perMinute: 3, perHour: 10 },
    '/api/search': { perMinute: 30, perHour: 500 }
};

// Redis key pattern
`ratelimit:{tier}:{identifier}:{window}`
```

### Cache Key Patterns

```typescript
// Aircraft
'aircraft:all:{timestamp}'
'aircraft:bounds:{minLat}:{minLon}:{maxLat}:{maxLon}'
'aircraft:icao:{icao24}'

// Ships
'ships:all:{timestamp}'
'ships:mmsi:{mmsi}'

// Satellites
'satellite:tle:{noradId}'
'satellite:category:{category}'

// External APIs
'external:opensky:{timestamp}'
'external:gdelt:{date}'

// Geocoding
'geocode:{normalizedLocation}'
```

### Cache TTLs

| Data Type | TTL |
|-----------|-----|
| Aircraft positions | 10 seconds |
| Ship positions | 30 seconds |
| Events | 5 minutes |
| Satellite TLE | 1 hour |
| Infrastructure | 24 hours |
| Geocode results | 7 days |

### WebSocket Events

```typescript
// Client → Server
'subscribe'     // { rooms: string[] }
'unsubscribe'   // { rooms: string[] }
'track:aircraft' // { icao24: string }
'viewport:update' // { bounds, zoom, center }

// Server → Client
'connected'      // { socketId, serverTime }
'aircraft:update' // AircraftUpdate[]
'ships:update'    // ShipUpdate[]
'events:new'      // EventData[]
'earthquake:alert' // EarthquakeData
```

### Room Structure

```
aircraft:global          // All aircraft updates
aircraft:region:{code}   // Regional (eu, na, as, etc.)
aircraft:track:{icao24}  // Single aircraft

ships:global
ships:region:{code}
ships:track:{mmsi}

events:global
events:region:{code}

user:{userId}            // Private notifications
```

### Error Response Format

```typescript
interface ErrorResponse {
    error: {
        code: string;        // 'AUTH_TOKEN_EXPIRED'
        message: string;     // 'Token has expired'
        requestId: string;   // 'req_abc123'
        timestamp: string;   // ISO 8601
        path: string;
        method: string;
        details?: any;       // Development only
    };
}
```

### Key Error Codes

| Code | HTTP Status |
|------|-------------|
| AUTH_INVALID_CREDENTIALS | 401 |
| AUTH_TOKEN_EXPIRED | 401 |
| AUTHZ_PERMISSION_DENIED | 403 |
| VALIDATION_ERROR | 400 |
| RESOURCE_NOT_FOUND | 404 |
| RATE_LIMIT_EXCEEDED | 429 |
| INTERNAL_ERROR | 500 |

---

## Database Notes

### Key Tables

- `users` - User accounts with auth data
- `api_keys` - API key storage (hashed)
- `refresh_tokens` - Refresh token tracking
- `aircraft_positions` - Time-series aircraft data (partitioned)
- `ship_positions` - Time-series ship data (partitioned)
- `satellites` - Satellite catalog with TLE
- `events` - News/conflict events
- `earthquakes` - Seismic events
- `geocode_cache` - Cached geocoding results

### Spatial Queries

Use PostGIS for all geospatial queries:

```sql
-- Find aircraft in bounding box
SELECT * FROM aircraft_positions
WHERE ST_Within(
    location,
    ST_MakeEnvelope(west, south, east, north, 4326)
);

-- Find events within radius
SELECT * FROM events
WHERE ST_DWithin(
    location::geography,
    ST_MakePoint(lon, lat)::geography,
    radius_meters
);
```

---

## Prometheus Metrics

### Key Metrics

```
# HTTP
http_requests_total{method, path, status}
http_request_duration_seconds{method, path}

# WebSocket
websocket_connections_active
websocket_messages_total{event}

# Business
aircraft_tracked_total
events_processed_total{type, source}

# External
external_api_calls_total{service, status}
external_api_latency_seconds{service}

# Cache
cache_hits_total{cache}
cache_misses_total{cache}

# Database
db_query_duration_seconds{operation}
```

### Alert Thresholds

| Alert | Condition | Severity |
|-------|-----------|----------|
| HighErrorRate | 5xx rate > 5% for 2m | Critical |
| ServiceDown | up == 0 for 1m | Critical |
| HighLatency | p99 > 2s for 5m | Warning |
| LowCacheHit | hit rate < 70% for 10m | Warning |

---

## Security Checklist

### Before Deployment

- [ ] JWT_SECRET is 32+ characters
- [ ] All secrets in environment variables
- [ ] HTTPS enforced
- [ ] Security headers configured (Helmet)
- [ ] CORS restricted to allowed origins
- [ ] Rate limiting enabled
- [ ] Input validation on all endpoints
- [ ] Parameterized queries only
- [ ] Audit logging enabled
- [ ] Dependencies audited (`npm audit`)

---

## File Structure

```
backend/
├── src/
│   ├── index.ts              # Entry point
│   ├── config/
│   │   ├── env.ts            # Environment validation
│   │   └── constants.ts      # App constants
│   ├── middleware/
│   │   ├── auth.ts           # JWT/API key auth
│   │   ├── rateLimiter.ts    # Rate limiting
│   │   ├── errorHandler.ts   # Global error handler
│   │   └── requestLogger.ts  # Request logging
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── aircraft.ts
│   │   ├── ships.ts
│   │   ├── events.ts
│   │   └── satellites.ts
│   ├── services/
│   │   ├── cache.ts          # Redis cache
│   │   ├── opensky.ts        # OpenSky client
│   │   ├── gdelt.ts          # GDELT client
│   │   └── broadcast.ts      # WebSocket broadcast
│   ├── websocket/
│   │   ├── server.ts         # Socket.io setup
│   │   ├── handlers.ts       # Event handlers
│   │   └── rooms.ts          # Room management
│   ├── utils/
│   │   ├── logger.ts         # Pino logger
│   │   ├── metrics.ts        # Prometheus metrics
│   │   └── errors.ts         # Custom error classes
│   └── types/
│       └── index.ts          # TypeScript types
├── prisma/
│   └── schema.prisma         # Prisma schema
├── tests/
│   └── ...
├── .env.example
├── package.json
└── tsconfig.json
```

---

## Commands Reference

```bash
# Development
npm run dev           # Start with hot reload
npm run build         # Compile TypeScript
npm run start         # Start production server

# Database
npm run db:migrate    # Run Prisma migrations
npm run db:seed       # Seed database
npm run db:studio     # Open Prisma Studio

# Testing
npm run test          # Run tests
npm run test:watch    # Watch mode

# Quality
npm run lint          # ESLint
npm run format        # Prettier
npm run typecheck     # TypeScript check
```

---

## Codex Implementation Notes

1. **Start with the database schema** - Run `database-schema.sql` first
2. **Environment variables** - Copy `.env.example` and configure
3. **Test authentication first** - Critical path for all other features
4. **WebSocket before API polling** - Real-time is core to the app
5. **Cache aggressively** - External APIs have rate limits
6. **Log everything** - Structured logs are essential for debugging
7. **Monitor from day one** - Set up Prometheus metrics early

---

## References

- Phase 4: Satellite orbital mechanics design
- Phase 6: News & events clustering design
- Phase 7: Database schema design
- `database-schema.sql`: Complete PostgreSQL schema
- `docs/`: All architecture documentation
