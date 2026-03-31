# Caching Strategy

## Overview

A multi-tier caching strategy using Redis to minimize database load, reduce latency, and handle external API rate limits. This document defines what to cache, cache invalidation strategies, and key patterns.

---

## Caching Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CACHING LAYERS                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   REQUEST                                                                    │
│      │                                                                       │
│      ▼                                                                       │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │  LAYER 1: CDN / Browser Cache (Static assets only)               │      │
│   │  • Cesium assets, images, fonts                                  │      │
│   │  • TTL: 1 year (versioned filenames)                            │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │                                              │
│                               ▼                                              │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │  LAYER 2: API Response Cache (Redis)                             │      │
│   │  • Full API responses                                            │      │
│   │  • TTL: 10 seconds - 5 minutes                                  │      │
│   │  • Key: api:response:{endpoint}:{params_hash}                   │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │ MISS                                        │
│                               ▼                                              │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │  LAYER 3: Data Cache (Redis)                                     │      │
│   │  • Processed data ready for use                                  │      │
│   │  • TTL: 1 minute - 24 hours                                     │      │
│   │  • Key: data:{type}:{identifier}                                │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │ MISS                                        │
│                               ▼                                              │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │  LAYER 4: External API Cache (Redis)                             │      │
│   │  • Raw responses from OpenSky, GDELT, etc.                       │      │
│   │  • TTL: Based on API update frequency                           │      │
│   │  • Key: external:{api}:{endpoint}:{params_hash}                 │      │
│   └───────────────────────────┬──────────────────────────────────────┘      │
│                               │ MISS                                        │
│                               ▼                                              │
│   ┌──────────────────────────────────────────────────────────────────┐      │
│   │  LAYER 5: Database (PostgreSQL)                                   │      │
│   │  • Persistent storage                                            │      │
│   │  • Source of truth                                               │      │
│   └──────────────────────────────────────────────────────────────────┘      │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## What to Cache

### High-Priority Caching

| Data Type | TTL | Update Frequency | Reason |
|-----------|-----|------------------|--------|
| Aircraft positions | 10s | Every 5-10s | High volume, frequent access |
| Ship positions | 30s | Every 1-5 min | Medium volume |
| Active satellites | 1h | Daily TLE update | Rarely changes |
| Infrastructure (airports, etc.) | 24h | Monthly | Static data |
| Geocode results | 7d | Rarely | External API rate limits |

### Medium-Priority Caching

| Data Type | TTL | Update Frequency | Reason |
|-----------|-----|------------------|--------|
| News events | 5min | Every 15 min | Semi-real-time |
| Earthquake data | 1min | Every 1 min | Near real-time |
| Search results | 2min | On search | Expensive queries |
| User sessions | 15min | On activity | Auth performance |

### Low-Priority / No Cache

| Data Type | Reason |
|-----------|--------|
| User profile updates | Must be fresh |
| Auth tokens | Security sensitive |
| Write operations | Must hit database |

---

## Cache Key Patterns

### Naming Convention

```
{namespace}:{type}:{identifier}:{version/params}

Examples:
  aircraft:all:1709856000                     # All aircraft at timestamp
  aircraft:icao:abc123:position               # Single aircraft position
  ships:bounds:45.0:-10.0:60.0:20.0           # Ships in bounding box
  satellite:tle:25544                          # TLE for NORAD ID
  user:session:550e8400-e29b-41d4-a716-446655440000
  external:opensky:states:1709856000
  geocode:normalized:kyiv-ukraine
  api:response:aircraft:GET:abc123def          # Response cache
```

### Key Pattern Reference

```typescript
const CACHE_KEYS = {
    // Aircraft
    AIRCRAFT_ALL: (timestamp: number) => `aircraft:all:${timestamp}`,
    AIRCRAFT_BOUNDS: (bounds: BoundingBox) => 
        `aircraft:bounds:${bounds.minLat}:${bounds.minLon}:${bounds.maxLat}:${bounds.maxLon}`,
    AIRCRAFT_SINGLE: (icao: string) => `aircraft:icao:${icao}`,
    
    // Ships
    SHIPS_ALL: (timestamp: number) => `ships:all:${timestamp}`,
    SHIPS_BOUNDS: (bounds: BoundingBox) => 
        `ships:bounds:${bounds.minLat}:${bounds.minLon}:${bounds.maxLat}:${bounds.maxLon}`,
    SHIPS_SINGLE: (mmsi: string) => `ships:mmsi:${mmsi}`,
    
    // Satellites
    SATELLITE_TLE: (noradId: number) => `satellite:tle:${noradId}`,
    SATELLITE_ALL: () => 'satellite:all',
    SATELLITE_CATEGORY: (category: string) => `satellite:category:${category}`,
    
    // Infrastructure
    AIRPORTS_ALL: () => 'infrastructure:airports:all',
    AIRPORTS_BOUNDS: (bounds: BoundingBox) => 
        `infrastructure:airports:bounds:${bounds.minLat}:${bounds.minLon}:${bounds.maxLat}:${bounds.maxLon}`,
    SEAPORTS_ALL: () => 'infrastructure:seaports:all',
    
    // Events
    EVENTS_RECENT: (hours: number) => `events:recent:${hours}h`,
    EARTHQUAKES_RECENT: (hours: number) => `earthquakes:recent:${hours}h`,
    
    // External APIs
    EXTERNAL_OPENSKY: (timestamp: number) => `external:opensky:${timestamp}`,
    EXTERNAL_GDELT: (date: string) => `external:gdelt:${date}`,
    
    // User
    USER_SESSION: (userId: string) => `user:session:${userId}`,
    
    // API Response
    API_RESPONSE: (method: string, path: string, paramsHash: string) => 
        `api:response:${method}:${path}:${paramsHash}`,
    
    // Rate Limiting
    RATE_LIMIT: (identifier: string) => `ratelimit:${identifier}`,
    
    // Geocoding
    GEOCODE: (normalizedLocation: string) => `geocode:${normalizedLocation}`
};
```

---

## Cache Service Implementation

### Cache Service Class

```typescript
import Redis from 'ioredis';

class CacheService {
    private redis: Redis;
    private defaultTTL: number = 60;  // 1 minute
    
    constructor(redisUrl: string) {
        this.redis = new Redis(redisUrl);
    }
    
    async get<T>(key: string): Promise<T | null> {
        const data = await this.redis.get(key);
        if (!data) return null;
        
        try {
            return JSON.parse(data) as T;
        } catch {
            return data as unknown as T;
        }
    }
    
    async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
        const ttl = ttlSeconds || this.defaultTTL;
        const serialized = typeof value === 'string' ? value : JSON.stringify(value);
        
        await this.redis.setex(key, ttl, serialized);
    }
    
    async getOrSet<T>(
        key: string, 
        fetchFn: () => Promise<T>, 
        ttlSeconds?: number
    ): Promise<T> {
        const cached = await this.get<T>(key);
        if (cached !== null) {
            return cached;
        }
        
        const fresh = await fetchFn();
        await this.set(key, fresh, ttlSeconds);
        return fresh;
    }
    
    async delete(key: string): Promise<void> {
        await this.redis.del(key);
    }
    
    async deletePattern(pattern: string): Promise<void> {
        const keys = await this.redis.keys(pattern);
        if (keys.length > 0) {
            await this.redis.del(...keys);
        }
    }
    
    async invalidateByTags(tags: string[]): Promise<void> {
        for (const tag of tags) {
            await this.deletePattern(`*:${tag}:*`);
        }
    }
}
```

### Usage Examples

```typescript
// Aircraft data
async function getAircraft(bounds: BoundingBox): Promise<Aircraft[]> {
    const key = CACHE_KEYS.AIRCRAFT_BOUNDS(bounds);
    
    return cache.getOrSet(key, async () => {
        return db.aircraft.findMany({
            where: {
                latitude: { gte: bounds.minLat, lte: bounds.maxLat },
                longitude: { gte: bounds.minLon, lte: bounds.maxLon }
            }
        });
    }, 10);  // 10 second TTL
}

// Satellite TLE
async function getSatelliteTLE(noradId: number): Promise<TLE> {
    const key = CACHE_KEYS.SATELLITE_TLE(noradId);
    
    return cache.getOrSet(key, async () => {
        return db.satellite.findUnique({
            where: { noradId },
            select: { tleLine1: true, tleLine2: true }
        });
    }, 3600);  // 1 hour TTL (TLE updates daily)
}

// Geocoding with long TTL
async function geocode(location: string): Promise<GeoResult> {
    const normalized = normalizeLocation(location);
    const key = CACHE_KEYS.GEOCODE(normalized);
    
    return cache.getOrSet(key, async () => {
        // Check database first
        const cached = await db.geocodeCache.findUnique({
            where: { locationNormalized: normalized }
        });
        if (cached) return cached;
        
        // Call Nominatim
        const result = await nominatim.geocode(location);
        
        // Save to database
        await db.geocodeCache.create({ data: { ...result, locationNormalized: normalized } });
        
        return result;
    }, 7 * 24 * 3600);  // 7 days TTL
}
```

---

## Cache Invalidation

### Invalidation Strategies

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       CACHE INVALIDATION STRATEGIES                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  1. TIME-BASED (TTL)                                                        │
│     ┌─────────────────────────────────────────────────────────────────┐     │
│     │ • Cache entry expires automatically after TTL                    │     │
│     │ • Simple, predictable                                            │     │
│     │ • May serve stale data until expiration                         │     │
│     │                                                                  │     │
│     │ Use for: Aircraft (10s), ships (30s), events (5min)            │     │
│     └─────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  2. EVENT-BASED (Pub/Sub)                                                   │
│     ┌─────────────────────────────────────────────────────────────────┐     │
│     │ • Data update triggers cache invalidation                        │     │
│     │ • Immediately consistent                                         │     │
│     │ • Requires event infrastructure                                  │     │
│     │                                                                  │     │
│     │ Use for: User settings, configuration changes                   │     │
│     └─────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  3. WRITE-THROUGH                                                           │
│     ┌─────────────────────────────────────────────────────────────────┐     │
│     │ • Update cache and database together                             │     │
│     │ • Always consistent                                              │     │
│     │ • Slower writes                                                  │     │
│     │                                                                  │     │
│     │ Use for: Critical data (user profiles)                          │     │
│     └─────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  4. MANUAL PURGE                                                            │
│     ┌─────────────────────────────────────────────────────────────────┐     │
│     │ • Admin-triggered cache clear                                    │     │
│     │ • For emergency updates                                          │     │
│     │ • Pattern-based deletion                                         │     │
│     │                                                                  │     │
│     │ Use for: Emergency fixes, major data corrections                │     │
│     └─────────────────────────────────────────────────────────────────┘     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Event-Based Invalidation

```typescript
// Redis Pub/Sub for cache invalidation
const publisher = new Redis(REDIS_URL);
const subscriber = new Redis(REDIS_URL);

// Publish invalidation event
async function invalidateCache(type: string, identifier?: string): Promise<void> {
    const event = { type, identifier, timestamp: Date.now() };
    await publisher.publish('cache:invalidate', JSON.stringify(event));
}

// Subscribe to invalidation events
subscriber.subscribe('cache:invalidate');
subscriber.on('message', async (channel, message) => {
    const event = JSON.parse(message);
    
    switch (event.type) {
        case 'aircraft':
            await cache.deletePattern('aircraft:*');
            break;
        case 'user':
            await cache.delete(CACHE_KEYS.USER_SESSION(event.identifier));
            break;
        case 'all':
            await cache.deletePattern('*');
            break;
    }
});

// Usage
await db.user.update({ where: { id: userId }, data: { name: newName } });
await invalidateCache('user', userId);
```

---

## External API Caching

### OpenSky Network

```typescript
const OPENSKY_CACHE_CONFIG = {
    ttl: 10,              // 10 seconds (API updates every 5-10s)
    staleWhileRevalidate: 30,  // Serve stale for 30s while fetching fresh
};

async function getOpenSkyData(): Promise<OpenSkyResponse> {
    const key = CACHE_KEYS.EXTERNAL_OPENSKY(Math.floor(Date.now() / 10000));
    
    // Try cache first
    const cached = await cache.get<OpenSkyResponse>(key);
    if (cached) return cached;
    
    // Fetch fresh (with lock to prevent stampede)
    const lockKey = `lock:${key}`;
    const acquired = await cache.redis.set(lockKey, '1', 'EX', 5, 'NX');
    
    if (!acquired) {
        // Another process is fetching, wait and return cached
        await sleep(100);
        return cache.get<OpenSkyResponse>(key) || await getOpenSkyData();
    }
    
    try {
        const response = await openSkyApi.getStates();
        await cache.set(key, response, OPENSKY_CACHE_CONFIG.ttl);
        return response;
    } finally {
        await cache.delete(lockKey);
    }
}
```

### GDELT News

```typescript
const GDELT_CACHE_CONFIG = {
    ttl: 15 * 60,         // 15 minutes (GDELT updates every 15 min)
};

async function getGDELTEvents(date: string): Promise<GDELTEvent[]> {
    const key = CACHE_KEYS.EXTERNAL_GDELT(date);
    
    return cache.getOrSet(key, async () => {
        return gdeltApi.getEvents(date);
    }, GDELT_CACHE_CONFIG.ttl);
}
```

---

## Cache Monitoring

### Metrics

```typescript
const cacheMetrics = {
    hits: new Counter('cache_hits_total', { labels: ['cache_name'] }),
    misses: new Counter('cache_misses_total', { labels: ['cache_name'] }),
    latency: new Histogram('cache_latency_seconds', { labels: ['cache_name', 'operation'] }),
    size: new Gauge('cache_size_bytes', { labels: ['cache_name'] })
};

// Instrumented cache operations
async function getCached<T>(key: string): Promise<T | null> {
    const start = Date.now();
    const result = await cache.get<T>(key);
    
    cacheMetrics.latency.observe({ cache_name: 'redis', operation: 'get' }, (Date.now() - start) / 1000);
    
    if (result !== null) {
        cacheMetrics.hits.inc({ cache_name: 'redis' });
    } else {
        cacheMetrics.misses.inc({ cache_name: 'redis' });
    }
    
    return result;
}
```

### Cache Hit Rate Targets

| Cache Type | Target Hit Rate |
|------------|-----------------|
| Aircraft positions | > 90% |
| Ship positions | > 90% |
| Satellite TLE | > 99% |
| Infrastructure | > 99% |
| Geocoding | > 95% |
| API responses | > 80% |

---

## Configuration

### TTL Configuration

```typescript
const CACHE_TTL = {
    // Real-time data (seconds)
    AIRCRAFT: 10,
    SHIPS: 30,
    EARTHQUAKES: 60,
    
    // Semi-static data (seconds)
    EVENTS: 5 * 60,
    SATELLITES: 60 * 60,
    
    // Static data (seconds)
    INFRASTRUCTURE: 24 * 60 * 60,
    GEOCODE: 7 * 24 * 60 * 60,
    
    // User data (seconds)
    SESSION: 15 * 60,
    
    // API responses (seconds)
    API_RESPONSE_SHORT: 10,
    API_RESPONSE_MEDIUM: 60,
    API_RESPONSE_LONG: 5 * 60
};
```

### Redis Configuration

```typescript
const redisConfig = {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0'),
    
    // Connection pool
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    
    // Memory management
    maxMemory: '512mb',
    maxMemoryPolicy: 'allkeys-lru'  // Evict least recently used
};
```

---

## Summary

### Caching Layers

| Layer | Storage | TTL Range | Use Case |
|-------|---------|-----------|----------|
| CDN | Edge servers | 1 year | Static assets |
| Response | Redis | 10s - 5min | API responses |
| Data | Redis | 1min - 24h | Processed data |
| External | Redis | API-dependent | External API responses |
| Database | PostgreSQL | Persistent | Source of truth |

### Key Design Decisions

1. **Redis as primary cache**: Fast, versatile, supports pub/sub
2. **Short TTL for real-time data**: 10-30 seconds for aircraft/ships
3. **Long TTL for static data**: 24+ hours for infrastructure
4. **Event-based invalidation**: For user-critical data
5. **Cache stampede prevention**: Locking for expensive fetches
6. **Graceful degradation**: Serve stale while revalidating
