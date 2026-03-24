# PHASE 8A — Backend Architecture Design (Claude Opus 4.5)

**🤖 YOUR ROLE**: You are Claude Opus 4.5, designing the backend architecture and database schema for the entire application.

**⚠️ CRITICAL**: This is the foundation for everything. Design robust, scalable, secure architecture. This is NOT implementation.

---

## Your Responsibilities

### 1. Overall Backend Architecture Design
**Your task**: Design complete backend system

Create `docs/BACKEND-ARCHITECTURE.md`:

**System components**:
- REST API server (Express/Fastify)
- WebSocket server (Socket.io)
- PostgreSQL + PostGIS database
- Redis cache layer
- Background workers (data ingestion)
- Authentication system (JWT)
- Rate limiting & security

**Architecture diagram** (ASCII):
```
┌─────────────────────────────────────────────────┐
│              CLIENTS (Browser)                   │
└───────────────┬─────────────────────────────────┘
                │
        ┌───────┴───────┐
        │               │
        ▼               ▼
    ┌────────┐    ┌─────────┐
    │  HTTP  │    │   WS    │
    │  REST  │    │ Socket  │
    └────┬───┘    └────┬────┘
         │             │
    ┌────▼─────────────▼────┐
    │   EXPRESS SERVER      │
    │   (TypeScript)        │
    ├───────────────────────┤
    │  • Auth middleware    │
    │  • Rate limiting      │
    │  • Request validation │
    │  • Error handling     │
    └───┬──────────┬────────┘
        │          │
    ┌───▼───┐  ┌──▼──────┐
    │ Redis │  │Postgres │
    │ Cache │  │ +PostGIS│
    └───────┘  └─────────┘
```

**Technology choices** (justify each):
- Express vs Fastify
- Prisma vs TypeORM vs raw SQL
- Socket.io vs ws
- JWT strategy (access + refresh tokens)
- Redis vs Memcached

### 2. Database Schema Design
**Your task**: Design complete PostgreSQL schema

Create `database-schema.sql`:

**Core tables**:
- users (authentication)
- user_settings (preferences)
- saved_views (bookmarked locations)
- api_keys (rate limiting)
- activity_logs (audit trail)

**Data tables** (from previous phases):
- aircraft_positions (historical data)
- ships (AIS data)
- satellites (TLE cache)
- earthquakes, wildfires, storms
- news_events, conflict_events
- airports, seaports, power_plants, etc.

**Design considerations**:
- Partitioning strategy (time-series data)
- Indexes (B-tree vs GIST vs GIN)
- Foreign key constraints
- Cascading deletes
- JSONB fields (flexibility vs schema)

### 3. Authentication & Authorization Design
**Your task**: Design security system

Create `docs/AUTH-DESIGN.md`:

**JWT Strategy**:
- Access tokens (15 min expiry)
- Refresh tokens (7 day expiry)
- Token rotation policy
- Blacklist strategy (revoked tokens in Redis)

**Password security**:
- bcrypt with salt rounds (12+)
- Password complexity requirements
- Rate limiting on login attempts
- Account lockout after N failed attempts

**API Key system**:
- Optional API keys for programmatic access
- Rate limits per key
- Permission scopes (read-only, read-write, admin)

**Role-based access control (RBAC)**:
- Roles: admin, moderator, user, guest
- Permissions by role
- Resource-level permissions

### 4. Rate Limiting Strategy
**Your task**: Design rate limiting system

Create `docs/RATE-LIMITING.md`:

**Tiers**:
- Anonymous: 100 req/hour
- Authenticated user: 1000 req/hour
- API key: configurable per key
- Admin: unlimited

**Implementation**:
- Redis-based (fast, distributed)
- Token bucket or sliding window algorithm
- Per-endpoint rate limits (stricter on expensive operations)
- Graceful degradation (429 Too Many Requests)

**Endpoints to rate limit**:
- `/api/auth/login` - 5 req/15min per IP
- `/api/aircraft` - 60 req/min
- `/api/search` - 30 req/min
- WebSocket connections - 10 connections per user

### 5. Caching Strategy
**Your task**: Design Redis caching layer

Create `docs/CACHING-STRATEGY.md`:

**What to cache**:
- API responses (short TTL: 10-60 seconds)
- External API data (OpenSky, USGS, etc.)
- TLE data (satellites - daily update)
- Static infrastructure data (airports, ports - rarely changes)
- User sessions
- Rate limit counters

**Cache invalidation**:
- Time-based (TTL)
- Event-based (data update triggers invalidation)
- Manual purge (admin action)

**Cache keys pattern**:
```
aircraft:all:{timestamp}
ships:bounds:{minLat}:{minLon}:{maxLat}:{maxLon}
satellite:tle:{norad_id}
user:session:{user_id}
ratelimit:{endpoint}:{identifier}
```

### 6. Error Handling & Logging
**Your task**: Design error handling system

Create `docs/ERROR-HANDLING.md`:

**Error categories**:
- Client errors (400-499)
- Server errors (500-599)
- External API failures
- Database errors
- Validation errors

**Logging strategy**:
- Winston logger (structured logging)
- Log levels: error, warn, info, debug
- Log to files + console (development)
- Log aggregation (production - ELK stack or similar)
- Sensitive data masking (passwords, tokens)

**Error response format**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid coordinates provided",
    "details": {
      "field": "latitude",
      "value": 200,
      "constraint": "must be between -90 and 90"
    },
    "timestamp": "2024-03-24T12:00:00Z",
    "requestId": "abc123"
  }
}
```

### 7. WebSocket Architecture
**Your task**: Design WebSocket system

Create `docs/WEBSOCKET-ARCHITECTURE.md`:

**Events to broadcast**:
- `aircraft:update` - batch updates
- `ships:update`
- `satellites:update` (client-calculated, maybe not needed)
- `news:new` - new news events
- `earthquakes:new` - real-time earthquake alerts

**Rooms/Channels**:
- Global: All users
- Layer-specific: Aircraft, ships, etc.
- User-specific: Personal notifications

**Scalability**:
- Redis pub/sub for multi-server WebSocket
- Socket.io with Redis adapter
- Connection limits per user
- Heartbeat/ping-pong for connection health

### 8. Security Considerations
**Your task**: Comprehensive security review

Create `docs/SECURITY.md`:

**OWASP Top 10 mitigation**:
- SQL Injection → Parameterized queries, ORM
- XSS → Input sanitization, CSP headers
- CSRF → CSRF tokens (if using cookies)
- Authentication → JWT, bcrypt, rate limiting
- Sensitive Data → Encryption at rest & transit, HTTPS only
- XXE → Disable XML external entities
- Broken Access Control → RBAC, authorization checks
- Security Misconfiguration → Security headers, CORS
- Insufficient Logging → Comprehensive audit logs

**Security headers**:
```typescript
helmet({
  contentSecurityPolicy: true,
  hsts: true,
  frameguard: true,
  noSniff: true,
  xssFilter: true
})
```

**CORS configuration**:
- Whitelist frontend origins only
- Credentials: true (for cookies if used)
- Methods: GET, POST, PUT, DELETE
- Headers: Authorization, Content-Type

### 9. Monitoring & Health Checks
**Your task**: Design monitoring system

Create `docs/MONITORING.md`:

**Health check endpoint**:
```
GET /health
Response:
{
  "status": "healthy",
  "timestamp": "...",
  "uptime": 12345,
  "services": {
    "database": "connected",
    "redis": "connected",
    "external_apis": "degraded"
  }
}
```

**Metrics to track**:
- Request count (by endpoint)
- Response times (p50, p95, p99)
- Error rates
- Database query times
- Cache hit/miss rates
- WebSocket connections (active)
- Memory usage, CPU usage

**Tools** (recommendation):
- Prometheus + Grafana
- Or: DataDog, New Relic
- Or: Simple logging + manual analysis

---

## Deliverables

1. `docs/BACKEND-ARCHITECTURE.md`
2. `database-schema.sql`
3. `docs/AUTH-DESIGN.md`
4. `docs/RATE-LIMITING.md`
5. `docs/CACHING-STRATEGY.md`
6. `docs/ERROR-HANDLING.md`
7. `docs/WEBSOCKET-ARCHITECTURE.md`
8. `docs/SECURITY.md`
9. `docs/MONITORING.md`

---

## Success Criteria

- [ ] Complete architecture documented
- [ ] Database schema designed with justifications
- [ ] Security strategy comprehensive
- [ ] All design decisions justified
- [ ] Clear hand-off document for Codex

---

## Hand-off to Codex

Create `PHASE8-HANDOFF-TO-CODEX.md`:
- Implementation priorities
- Code structure
- Testing requirements
- Security checklist

---

## Next Step

Hand off to **GPT Codex 5.3** (Phase 8B) for implementation.
