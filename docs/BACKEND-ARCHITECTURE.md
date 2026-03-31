# Backend Architecture Design

## Overview

This document defines the complete backend architecture for the OSINT Globe application. The system is designed for real-time data aggregation, efficient spatial queries, and secure multi-user access.

---

## System Architecture

### High-Level Diagram

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                                  CLIENTS                                          │
│                                                                                   │
│    ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐                     │
│    │ Browser │    │ Browser │    │ Mobile  │    │   API   │                     │
│    │  (Web)  │    │  (Web)  │    │   App   │    │ Client  │                     │
│    └────┬────┘    └────┬────┘    └────┬────┘    └────┬────┘                     │
│         │              │              │              │                           │
└─────────┼──────────────┼──────────────┼──────────────┼───────────────────────────┘
          │              │              │              │
          └──────────────┼──────────────┼──────────────┘
                         │              │
         ┌───────────────┴──────────────┴───────────────┐
         │            LOAD BALANCER / CDN               │
         │           (Nginx / Cloudflare)               │
         └───────────────┬──────────────┬───────────────┘
                         │              │
              ┌──────────┴──┐       ┌───┴──────────┐
              │   HTTPS     │       │   WSS        │
              │   REST API  │       │   WebSocket  │
              └──────┬──────┘       └───────┬──────┘
                     │                      │
┌────────────────────┼──────────────────────┼──────────────────────────────────────┐
│                    │      API LAYER       │                                       │
│    ┌───────────────▼──────────────────────▼───────────────┐                      │
│    │                 EXPRESS SERVER                        │                      │
│    │                 (Node.js + TypeScript)               │                      │
│    ├──────────────────────────────────────────────────────┤                      │
│    │  ┌────────────┐  ┌────────────┐  ┌────────────────┐ │                      │
│    │  │   Auth     │  │   Rate     │  │   Request      │ │                      │
│    │  │ Middleware │  │  Limiter   │  │  Validation    │ │                      │
│    │  └────────────┘  └────────────┘  └────────────────┘ │                      │
│    ├──────────────────────────────────────────────────────┤                      │
│    │  ┌────────────────────────────────────────────────┐ │                      │
│    │  │              ROUTE HANDLERS                     │ │                      │
│    │  │  • /api/auth/*     • /api/aircraft/*           │ │                      │
│    │  │  • /api/ships/*    • /api/satellites/*         │ │                      │
│    │  │  • /api/events/*   • /api/infrastructure/*     │ │                      │
│    │  │  • /api/disasters/*• /api/search/*             │ │                      │
│    │  └────────────────────────────────────────────────┘ │                      │
│    ├──────────────────────────────────────────────────────┤                      │
│    │  ┌────────────┐  ┌────────────┐  ┌────────────────┐ │                      │
│    │  │  Service   │  │  Socket.io │  │   Error        │ │                      │
│    │  │   Layer    │  │   Server   │  │   Handler      │ │                      │
│    │  └─────┬──────┘  └─────┬──────┘  └────────────────┘ │                      │
│    └────────┼───────────────┼─────────────────────────────┘                      │
│             │               │                                                     │
└─────────────┼───────────────┼─────────────────────────────────────────────────────┘
              │               │
              │    ┌──────────┘
              │    │
┌─────────────┼────┼────────────────────────────────────────────────────────────────┐
│             │    │          DATA LAYER                                            │
│    ┌────────▼────▼──────┐                                                         │
│    │       REDIS        │                                                         │
│    │  ┌───────────────┐ │                                                         │
│    │  │ Session Store │ │                                                         │
│    │  │ Rate Limits   │ │                                                         │
│    │  │ API Cache     │ │                                                         │
│    │  │ Pub/Sub       │ │                                                         │
│    │  └───────────────┘ │                                                         │
│    └────────────────────┘                                                         │
│                                                                                   │
│    ┌────────────────────────────────────────────────────────────────────────┐    │
│    │                      POSTGRESQL + PostGIS                               │    │
│    │  ┌──────────────────────────────────────────────────────────────────┐  │    │
│    │  │ TABLES                                                            │  │    │
│    │  │ • users, user_settings, api_keys                                 │  │    │
│    │  │ • aircraft_positions, ships, satellites                          │  │    │
│    │  │ • earthquakes, wildfires, storms                                 │  │    │
│    │  │ • news_events, conflict_events                                   │  │    │
│    │  │ • airports, seaports, power_plants, military_bases               │  │    │
│    │  └──────────────────────────────────────────────────────────────────┘  │    │
│    │  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────┐ │    │
│    │  │   GIST Indexes   │  │  Time Partitions │  │    Full-Text Search │ │    │
│    │  │  (Spatial Query) │  │  (Historical)    │  │    (GIN Indexes)    │ │    │
│    │  └──────────────────┘  └──────────────────┘  └──────────────────────┘ │    │
│    └────────────────────────────────────────────────────────────────────────┘    │
│                                                                                   │
└───────────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────────┐
│                           BACKGROUND WORKERS                                       │
│                                                                                   │
│    ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│    │   OpenSky    │  │    GDELT     │  │    USGS      │  │   CelesTrak  │       │
│    │   Ingester   │  │   Ingester   │  │   Ingester   │  │   Ingester   │       │
│    └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘       │
│           │                 │                 │                 │                │
│           └─────────────────┼─────────────────┼─────────────────┘                │
│                             │                 │                                   │
│                    ┌────────▼─────────────────▼────────┐                         │
│                    │         DATA PIPELINE             │                         │
│                    │  • Fetch from external APIs       │                         │
│                    │  • Transform & validate           │                         │
│                    │  • Deduplicate                    │                         │
│                    │  • Store in PostgreSQL            │                         │
│                    │  • Update Redis cache             │                         │
│                    │  • Broadcast via WebSocket        │                         │
│                    └───────────────────────────────────┘                         │
│                                                                                   │
└───────────────────────────────────────────────────────────────────────────────────┘
```

---

## Technology Choices

### Web Framework: Express.js

**Choice**: Express.js (with TypeScript)

**Justification**:
| Factor | Express | Fastify |
|--------|---------|---------|
| Maturity | ✅ 10+ years, battle-tested | ⚠️ Newer, less ecosystem |
| Ecosystem | ✅ Largest middleware ecosystem | ⚠️ Growing but smaller |
| Performance | ⚠️ Adequate for our scale | ✅ 2x faster raw throughput |
| Learning curve | ✅ Team familiarity | ⚠️ Different patterns |
| Socket.io | ✅ First-class integration | ⚠️ Requires adapter |

**Verdict**: Express wins due to ecosystem, Socket.io integration, and team familiarity. Performance difference negligible at our scale (<10k concurrent users).

### ORM: Prisma

**Choice**: Prisma

**Justification**:
| Factor | Prisma | TypeORM | Raw SQL |
|--------|--------|---------|---------|
| Type safety | ✅ Excellent | ⚠️ Good | ❌ Manual |
| Migrations | ✅ Automated | ✅ Good | ❌ Manual |
| PostGIS | ⚠️ Via raw queries | ⚠️ Limited | ✅ Full control |
| Performance | ✅ Good | ⚠️ Can be slow | ✅ Optimal |
| Developer UX | ✅ Excellent | ⚠️ Complex | ❌ Tedious |

**Verdict**: Prisma for most operations, raw SQL for PostGIS spatial queries.

### WebSocket: Socket.io

**Choice**: Socket.io

**Justification**:
| Factor | Socket.io | ws |
|--------|-----------|-----|
| Protocol fallback | ✅ HTTP long-polling | ❌ WebSocket only |
| Rooms/namespaces | ✅ Built-in | ❌ Manual |
| Redis scaling | ✅ @socket.io/redis-adapter | ⚠️ Manual pub/sub |
| Binary support | ✅ Yes | ✅ Yes |
| Reconnection | ✅ Automatic | ❌ Manual |

**Verdict**: Socket.io for reliability, rooms, and Redis scaling.

### Caching: Redis

**Choice**: Redis

**Justification**:
- Versatile: Cache, sessions, rate limiting, pub/sub all in one
- Fast: In-memory, single-threaded, O(1) operations
- Persistent: Optional disk persistence
- Scalable: Redis Cluster for horizontal scaling
- Socket.io: Native adapter available

### Database: PostgreSQL + PostGIS

**Choice**: PostgreSQL with PostGIS extension

**Justification**:
- **PostGIS**: Industry-standard spatial database
- **GIST indexes**: Efficient spatial queries (points in polygon, nearest neighbor)
- **Partitioning**: Native table partitioning for time-series data
- **JSON support**: JSONB for flexible schemas
- **Full-text search**: Built-in for news/event searching
- **Reliability**: ACID compliance, battle-tested

---

## Directory Structure

```
backend/
├── src/
│   ├── index.ts                 # Application entry point
│   ├── app.ts                   # Express app configuration
│   ├── config/
│   │   ├── index.ts             # Configuration loader
│   │   ├── database.ts          # Database configuration
│   │   └── redis.ts             # Redis configuration
│   │
│   ├── middleware/
│   │   ├── auth.ts              # JWT authentication
│   │   ├── rateLimit.ts         # Rate limiting
│   │   ├── validate.ts          # Request validation
│   │   ├── errorHandler.ts      # Global error handler
│   │   └── requestId.ts         # Request ID injection
│   │
│   ├── routes/
│   │   ├── index.ts             # Route aggregator
│   │   ├── auth.routes.ts       # /api/auth/*
│   │   ├── aircraft.routes.ts   # /api/aircraft/*
│   │   ├── ships.routes.ts      # /api/ships/*
│   │   ├── satellites.routes.ts # /api/satellites/*
│   │   ├── events.routes.ts     # /api/events/*
│   │   ├── disasters.routes.ts  # /api/disasters/*
│   │   ├── infrastructure.routes.ts
│   │   └── search.routes.ts
│   │
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── aircraft.controller.ts
│   │   ├── ships.controller.ts
│   │   └── ... (one per route)
│   │
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── aircraft.service.ts
│   │   ├── cache.service.ts
│   │   ├── spatial.service.ts   # PostGIS queries
│   │   └── ...
│   │
│   ├── models/
│   │   ├── user.model.ts
│   │   ├── aircraft.model.ts
│   │   └── ... (Prisma-generated + extensions)
│   │
│   ├── socket/
│   │   ├── index.ts             # Socket.io setup
│   │   ├── handlers/
│   │   │   ├── aircraft.handler.ts
│   │   │   ├── ships.handler.ts
│   │   │   └── events.handler.ts
│   │   └── rooms.ts             # Room management
│   │
│   ├── workers/
│   │   ├── opensky.worker.ts    # Aircraft data ingestion
│   │   ├── gdelt.worker.ts      # News data ingestion
│   │   ├── usgs.worker.ts       # Earthquake data
│   │   ├── celestrak.worker.ts  # TLE updates
│   │   └── cleanup.worker.ts    # Old data cleanup
│   │
│   ├── utils/
│   │   ├── logger.ts            # Winston logger
│   │   ├── crypto.ts            # Password hashing
│   │   ├── jwt.ts               # Token utilities
│   │   ├── geo.ts               # Geo calculations
│   │   └── validators.ts        # Zod schemas
│   │
│   └── types/
│       ├── index.ts
│       ├── express.d.ts         # Express type extensions
│       └── socket.d.ts          # Socket.io type extensions
│
├── prisma/
│   ├── schema.prisma            # Prisma schema
│   └── migrations/              # Database migrations
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── scripts/
│   ├── seed.ts                  # Database seeding
│   └── migrate.ts               # Migration runner
│
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Request Flow

### Typical API Request

```
1. CLIENT REQUEST
   │
   ▼
2. LOAD BALANCER (Nginx)
   │ • SSL termination
   │ • Request routing
   │
   ▼
3. EXPRESS MIDDLEWARE CHAIN
   │
   ├─► requestId()        → Assign unique request ID
   ├─► helmet()           → Security headers
   ├─► cors()             → CORS handling
   ├─► rateLimiter()      → Check rate limits (Redis)
   ├─► authenticate()     → Verify JWT (if required)
   ├─► validate()         → Validate request body/params
   │
   ▼
4. ROUTE HANDLER
   │
   ▼
5. CONTROLLER
   │ • Parse request
   │ • Call services
   │ • Format response
   │
   ▼
6. SERVICE LAYER
   │
   ├─► Check Redis Cache
   │   • HIT → Return cached data
   │   • MISS → Continue
   │
   ├─► Query PostgreSQL/PostGIS
   │
   ├─► Update Redis Cache
   │
   ▼
7. RESPONSE
   │ • Format JSON
   │ • Add response headers
   │ • Log request
   │
   ▼
8. CLIENT RECEIVES RESPONSE
```

---

## Scalability Considerations

### Horizontal Scaling

```
                    ┌─────────────┐
                    │   Clients   │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │Load Balancer│
                    └──────┬──────┘
                           │
          ┌────────────────┼────────────────┐
          │                │                │
   ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
   │  Server 1   │  │  Server 2   │  │  Server 3   │
   │  (Express)  │  │  (Express)  │  │  (Express)  │
   └──────┬──────┘  └──────┬──────┘  └──────┬──────┘
          │                │                │
          └────────────────┼────────────────┘
                           │
                    ┌──────▼──────┐
                    │   Redis     │ ◄── Shared state
                    │   Cluster   │     (sessions, cache, pub/sub)
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │  PostgreSQL │ ◄── Shared database
                    │   Primary   │
                    │  + Replicas │
                    └─────────────┘
```

### Stateless Design

- **JWT tokens**: No server-side session state needed
- **Redis sessions**: Shared across servers
- **Socket.io + Redis adapter**: WebSocket events broadcast to all servers

---

## Configuration

### Environment Variables

```bash
# Server
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/osint_globe
DATABASE_POOL_SIZE=20

# Redis
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-256-bit-secret
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# External APIs
OPENSKY_USERNAME=
OPENSKY_PASSWORD=
CESIUM_ION_TOKEN=

# Rate Limiting
RATE_LIMIT_ANONYMOUS=100
RATE_LIMIT_AUTHENTICATED=1000

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# Security
CORS_ORIGINS=https://osint-globe.com,https://app.osint-globe.com
BCRYPT_ROUNDS=12
```

---

## Summary

### Architecture Principles

1. **Layered architecture**: Clear separation of concerns
2. **Stateless servers**: Horizontal scaling without sticky sessions
3. **Cache-first**: Redis for frequently accessed data
4. **PostGIS for spatial**: Efficient geographic queries
5. **TypeScript everywhere**: End-to-end type safety
6. **Security by default**: Middleware chain enforces security

### Key Components

| Component | Technology | Purpose |
|-----------|------------|---------|
| API Server | Express + TypeScript | REST & WebSocket handling |
| Database | PostgreSQL + PostGIS | Persistent storage, spatial queries |
| Cache | Redis | Caching, sessions, rate limiting, pub/sub |
| ORM | Prisma | Type-safe database access |
| WebSocket | Socket.io | Real-time updates |
| Logging | Winston | Structured logging |
| Validation | Zod | Request/response validation |
