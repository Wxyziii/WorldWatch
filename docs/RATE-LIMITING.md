# Rate Limiting Strategy

## Overview

Rate limiting protects the API from abuse, ensures fair usage, and maintains system stability. This document defines the rate limiting strategy for all OSINT Globe endpoints.

---

## Rate Limiting Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         RATE LIMITING FLOW                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   REQUEST                                                                    │
│      │                                                                       │
│      ▼                                                                       │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │                    RATE LIMIT MIDDLEWARE                          │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │                                              │
│   ┌───────────────────────────▼──────────────────────────────────────┐      │
│   │  1. IDENTIFY REQUEST                                              │      │
│   │     • API Key → use api_key.id                                   │      │
│   │     • JWT User → use user.id                                      │      │
│   │     • Anonymous → use IP address                                  │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │                                              │
│   ┌───────────────────────────▼──────────────────────────────────────┐      │
│   │  2. DETERMINE TIER                                                │      │
│   │     • Admin → unlimited                                          │      │
│   │     • API Key → key.rateLimit                                    │      │
│   │     • Authenticated → 1000/hour                                  │      │
│   │     • Anonymous → 100/hour                                       │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │                                              │
│   ┌───────────────────────────▼──────────────────────────────────────┐      │
│   │  3. CHECK REDIS                                                   │      │
│   │     Key: ratelimit:{tier}:{identifier}:{endpoint}                │      │
│   │                                                                   │      │
│   │     ┌─────────────────────────────────────────────┐              │      │
│   │     │ INCR key                                     │              │      │
│   │     │ IF first request: EXPIRE key {window}       │              │      │
│   │     │ GET current_count                           │              │      │
│   │     └─────────────────────────────────────────────┘              │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │                                              │
│           ┌───────────────────┴───────────────────┐                         │
│           ▼                                       ▼                         │
│   ┌───────────────┐                      ┌───────────────┐                  │
│   │ count < limit │                      │ count ≥ limit │                  │
│   └───────┬───────┘                      └───────┬───────┘                  │
│           │                                      │                          │
│           ▼                                      ▼                          │
│   ┌───────────────┐                      ┌───────────────┐                  │
│   │   ALLOW       │                      │    DENY       │                  │
│   │ Add headers:  │                      │  429 Error    │                  │
│   │ X-RateLimit-* │                      │ Retry-After   │                  │
│   └───────────────┘                      └───────────────┘                  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Rate Limit Tiers

### Tier Configuration

```typescript
interface RateLimitTier {
    name: string;
    requestsPerHour: number;
    requestsPerMinute: number;
    burstSize: number;           // Max requests in short burst
}

const RATE_LIMIT_TIERS: Record<string, RateLimitTier> = {
    anonymous: {
        name: 'Anonymous',
        requestsPerHour: 100,
        requestsPerMinute: 10,
        burstSize: 5
    },
    
    authenticated: {
        name: 'Authenticated User',
        requestsPerHour: 1000,
        requestsPerMinute: 60,
        burstSize: 20
    },
    
    apiKey: {
        name: 'API Key',
        requestsPerHour: 5000,    // Default, configurable per key
        requestsPerMinute: 120,
        burstSize: 50
    },
    
    premium: {
        name: 'Premium',
        requestsPerHour: 10000,
        requestsPerMinute: 300,
        burstSize: 100
    },
    
    admin: {
        name: 'Admin',
        requestsPerHour: Infinity,
        requestsPerMinute: Infinity,
        burstSize: Infinity
    }
};
```

### Tier Selection Logic

```typescript
function selectRateLimitTier(req: Request): RateLimitTier {
    // Admin - unlimited
    if (req.user?.role === 'admin') {
        return RATE_LIMIT_TIERS.admin;
    }
    
    // API Key with custom limit
    if (req.apiKey) {
        return {
            ...RATE_LIMIT_TIERS.apiKey,
            requestsPerHour: req.apiKey.rateLimit || RATE_LIMIT_TIERS.apiKey.requestsPerHour
        };
    }
    
    // Authenticated user
    if (req.user) {
        return RATE_LIMIT_TIERS.authenticated;
    }
    
    // Anonymous
    return RATE_LIMIT_TIERS.anonymous;
}
```

---

## Endpoint-Specific Limits

### Sensitive Endpoints

Some endpoints have stricter limits:

```typescript
const ENDPOINT_LIMITS: Record<string, { perMinute: number; perHour: number }> = {
    // Authentication - very strict
    '/api/auth/login': { perMinute: 5, perHour: 20 },
    '/api/auth/register': { perMinute: 3, perHour: 10 },
    '/api/auth/forgot-password': { perMinute: 3, perHour: 5 },
    '/api/auth/reset-password': { perMinute: 3, perHour: 5 },
    
    // Search - expensive operations
    '/api/search': { perMinute: 30, perHour: 500 },
    '/api/search/global': { perMinute: 10, perHour: 100 },
    
    // Data endpoints - standard limits (inherit from tier)
    '/api/aircraft': { perMinute: 60, perHour: 1000 },
    '/api/ships': { perMinute: 60, perHour: 1000 },
    '/api/events': { perMinute: 60, perHour: 1000 },
    
    // Admin endpoints
    '/api/admin/*': { perMinute: 30, perHour: 500 }
};
```

### WebSocket Connection Limits

```typescript
const WEBSOCKET_LIMITS = {
    connectionsPerUser: 5,        // Max simultaneous connections
    connectionsPerIP: 10,         // For anonymous
    messagesPerMinute: 60,        // Client-to-server messages
    subscriptionsPerConnection: 20
};
```

---

## Algorithm: Token Bucket

### Token Bucket Implementation

```typescript
class TokenBucket {
    private tokens: number;
    private lastRefill: number;
    private readonly capacity: number;
    private readonly refillRate: number;  // tokens per second
    
    constructor(capacity: number, refillRate: number) {
        this.capacity = capacity;
        this.refillRate = refillRate;
        this.tokens = capacity;
        this.lastRefill = Date.now();
    }
    
    consume(tokens: number = 1): boolean {
        this.refill();
        
        if (this.tokens >= tokens) {
            this.tokens -= tokens;
            return true;
        }
        
        return false;
    }
    
    private refill(): void {
        const now = Date.now();
        const elapsed = (now - this.lastRefill) / 1000;
        const tokensToAdd = elapsed * this.refillRate;
        
        this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
        this.lastRefill = now;
    }
    
    getTokens(): number {
        this.refill();
        return this.tokens;
    }
}
```

### Redis-Based Token Bucket

```typescript
async function checkRateLimit(
    redis: Redis,
    identifier: string,
    limit: number,
    windowSeconds: number
): Promise<RateLimitResult> {
    const key = `ratelimit:${identifier}`;
    const now = Date.now();
    
    // Lua script for atomic operations
    const script = `
        local key = KEYS[1]
        local limit = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local now = tonumber(ARGV[3])
        
        -- Remove old entries
        redis.call('ZREMRANGEBYSCORE', key, 0, now - window * 1000)
        
        -- Count current entries
        local count = redis.call('ZCARD', key)
        
        if count < limit then
            -- Add new entry
            redis.call('ZADD', key, now, now .. ':' .. math.random())
            redis.call('EXPIRE', key, window)
            return {1, count + 1, limit}
        else
            -- Get oldest entry to calculate reset time
            local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
            local resetTime = oldest[2] + window * 1000
            return {0, count, limit, resetTime}
        end
    `;
    
    const result = await redis.eval(script, 1, key, limit, windowSeconds, now);
    
    return {
        allowed: result[0] === 1,
        current: result[1],
        limit: result[2],
        resetAt: result[3] ? new Date(result[3]) : undefined
    };
}
```

---

## Response Headers

### Rate Limit Headers

```typescript
function setRateLimitHeaders(res: Response, info: RateLimitInfo): void {
    // Standard headers
    res.setHeader('X-RateLimit-Limit', info.limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, info.limit - info.current));
    res.setHeader('X-RateLimit-Reset', Math.ceil(info.resetAt.getTime() / 1000));
    
    // Additional context
    res.setHeader('X-RateLimit-Policy', `${info.limit};w=${info.windowSeconds}`);
}
```

### 429 Response

```typescript
function sendRateLimitExceeded(res: Response, info: RateLimitInfo): void {
    const retryAfter = Math.ceil((info.resetAt.getTime() - Date.now()) / 1000);
    
    res.status(429).json({
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please slow down.',
            retryAfter,
            limit: info.limit,
            windowSeconds: info.windowSeconds
        }
    });
    
    res.setHeader('Retry-After', retryAfter);
    setRateLimitHeaders(res, info);
}
```

---

## Rate Limit Middleware

### Express Middleware

```typescript
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';

// Global rate limiter
const globalLimiter = rateLimit({
    store: new RedisStore({
        sendCommand: (...args) => redis.call(...args)
    }),
    windowMs: 60 * 60 * 1000,  // 1 hour
    max: (req) => selectRateLimitTier(req).requestsPerHour,
    keyGenerator: (req) => getIdentifier(req),
    handler: (req, res) => sendRateLimitExceeded(res, req.rateLimit),
    standardHeaders: true,
    legacyHeaders: false
});

// Strict limiter for auth endpoints
const authLimiter = rateLimit({
    store: new RedisStore({
        sendCommand: (...args) => redis.call(...args)
    }),
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max: 5,
    keyGenerator: (req) => req.ip,
    handler: (req, res) => {
        res.status(429).json({
            error: {
                code: 'TOO_MANY_ATTEMPTS',
                message: 'Too many login attempts. Please try again later.',
                retryAfter: 15 * 60
            }
        });
    }
});

// Apply limiters
app.use('/api/', globalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
```

### Identifier Generation

```typescript
function getIdentifier(req: Request): string {
    // API Key
    if (req.apiKey) {
        return `apikey:${req.apiKey.id}`;
    }
    
    // Authenticated user
    if (req.user) {
        return `user:${req.user.id}`;
    }
    
    // Anonymous - use IP
    return `ip:${getClientIP(req)}`;
}

function getClientIP(req: Request): string {
    // Check common proxy headers
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
        const ips = (Array.isArray(forwarded) ? forwarded[0] : forwarded).split(',');
        return ips[0].trim();
    }
    
    return req.ip || req.socket.remoteAddress || 'unknown';
}
```

---

## Distributed Rate Limiting

### Multi-Server Consistency

```
┌──────────────────────────────────────────────────────────────────┐
│                    DISTRIBUTED RATE LIMITING                      │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│    ┌─────────┐    ┌─────────┐    ┌─────────┐                    │
│    │ Server1 │    │ Server2 │    │ Server3 │                    │
│    └────┬────┘    └────┬────┘    └────┬────┘                    │
│         │              │              │                          │
│         └──────────────┼──────────────┘                          │
│                        │                                         │
│              ┌─────────▼─────────┐                              │
│              │   REDIS CLUSTER   │ ◄── Single source of truth    │
│              │                   │                               │
│              │ • Atomic counters │                               │
│              │ • TTL expiration  │                               │
│              │ • Lua scripts     │                               │
│              └───────────────────┘                              │
│                                                                   │
│    Benefits:                                                      │
│    • Consistent limits across all servers                        │
│    • No local state synchronization needed                       │
│    • Atomic increment operations                                 │
│    • Automatic expiration                                        │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Monitoring & Alerts

### Metrics to Track

```typescript
const rateLimitMetrics = {
    // Counters
    requestsTotal: new Counter('ratelimit_requests_total', {
        labels: ['tier', 'endpoint', 'allowed']
    }),
    
    // Gauges
    currentUsage: new Gauge('ratelimit_current_usage', {
        labels: ['identifier']
    }),
    
    // Track abuse
    limitExceeded: new Counter('ratelimit_exceeded_total', {
        labels: ['tier', 'endpoint', 'identifier']
    })
};

function recordRateLimitMetric(req: Request, allowed: boolean): void {
    const tier = selectRateLimitTier(req).name;
    const endpoint = req.route?.path || 'unknown';
    
    rateLimitMetrics.requestsTotal.inc({
        tier,
        endpoint,
        allowed: allowed ? 'true' : 'false'
    });
    
    if (!allowed) {
        rateLimitMetrics.limitExceeded.inc({
            tier,
            endpoint,
            identifier: getIdentifier(req)
        });
    }
}
```

### Alerting Rules

```yaml
# Prometheus alerting rules
groups:
  - name: rate_limiting
    rules:
      - alert: HighRateLimitExceeded
        expr: rate(ratelimit_exceeded_total[5m]) > 100
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High rate of rate limit violations"
          
      - alert: PossibleAbuse
        expr: sum(rate(ratelimit_exceeded_total{tier="anonymous"}[1m])) by (identifier) > 10
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Possible abuse detected from {{ $labels.identifier }}"
```

---

## Configuration Summary

### Default Limits

| Tier | Per Minute | Per Hour | Burst |
|------|------------|----------|-------|
| Anonymous | 10 | 100 | 5 |
| Authenticated | 60 | 1,000 | 20 |
| API Key (default) | 120 | 5,000 | 50 |
| Premium | 300 | 10,000 | 100 |
| Admin | ∞ | ∞ | ∞ |

### Endpoint-Specific Limits

| Endpoint | Per Minute | Per Hour |
|----------|------------|----------|
| `/api/auth/login` | 5 | 20 |
| `/api/auth/register` | 3 | 10 |
| `/api/search` | 30 | 500 |
| `/api/aircraft` | 60 | 1,000 |
| WebSocket connect | 5 | 50 |

### Environment Variables

```bash
# Rate limit configuration
RATE_LIMIT_ANONYMOUS_HOUR=100
RATE_LIMIT_AUTHENTICATED_HOUR=1000
RATE_LIMIT_API_KEY_HOUR=5000
RATE_LIMIT_WINDOW_MS=3600000

# Redis for rate limiting
REDIS_RATE_LIMIT_URL=redis://localhost:6379/1
```
