# PHASE 9 — Performance & Scaling (Claude Opus 4.5)

**🤖 YOUR ROLE**: You are Claude Opus 4.5, the performance optimization expert. Your job is to profile, analyze, and optimize WorldWatch for production-level performance.

**⚠️ CRITICAL**: This requires deep analysis of bottlenecks, database query plans, rendering performance, and caching strategies. Your reasoning abilities are essential.

---

## Your Responsibilities

### 1. Performance Profiling & Analysis
**Your task**: Identify all bottlenecks

Create `docs/PERFORMANCE-ANALYSIS.md`:

**Areas to profile**:
1. **Database queries**:
   - Use `EXPLAIN ANALYZE` on all queries
   - Identify slow queries (>100ms)
   - Check index usage
   - Analyze query plans

2. **Frontend rendering**:
   - Cesium FPS monitoring
   - Entity count per frame
   - Memory usage
   - Time to first render

3. **Backend API**:
   - Response times (p50, p95, p99)
   - Slow endpoints
   - External API call times
   - Memory leaks

4. **Network**:
   - Payload sizes
   - Number of requests
   - WebSocket message frequency
   - Cache hit rates

**Profiling tools**:
- Backend: Node.js profiler, `clinic.js`
- Frontend: Chrome DevTools, Cesium Inspector
- Database: PostgreSQL `pg_stat_statements`
- Network: Chrome Network tab, Lighthouse

**Expected findings**:
- Unindexed spatial queries
- Too many entities rendered
- Large payload sizes
- N+1 query problems
- Missing cache layers

### 2. Database Query Optimization
**Your task**: Design optimization strategy

Create `docs/DATABASE-OPTIMIZATION.md`:

**Spatial indexing** (PostGIS):
```sql
-- Ensure all geographic columns have GIST indexes
CREATE INDEX CONCURRENTLY idx_airports_location 
  ON airports USING GIST(location);

-- Clustering for better range query performance
CLUSTER airports USING idx_airports_location;

-- Partitioning time-series data
CREATE TABLE activity_logs_2024_03 PARTITION OF activity_logs
  FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');
```

**Query optimization patterns**:
- Use `ST_DWithin` for radius queries (faster than `ST_Distance`)
- Use `&&` operator for bounding box checks
- Limit results aggressively (1000 max)
- Use `EXPLAIN ANALYZE` to verify index usage
- Materialize complex views

**Connection pooling**:
- Configure pg pool size (10-20 connections)
- Use prepared statements
- Close connections properly

**Example optimizations**:
```sql
-- BAD: Scanning full table
SELECT * FROM airports
WHERE ST_Distance(location, ST_MakePoint($1, $2)) < 50000;

-- GOOD: Using spatial index
SELECT * FROM airports
WHERE ST_DWithin(location, ST_MakePoint($1, $2)::geography, 50000)
LIMIT 1000;
```

### 3. Marker Clustering Algorithm Optimization
**Your task**: Optimize clustering for 10,000+ markers

Create `docs/CLUSTERING-OPTIMIZATION.md`:

**Algorithm choice**:
- Grid-based clustering (fastest, O(n))
- vs. DBSCAN (better quality, O(n log n))
- vs. K-means (expensive, O(n * k * iterations))

**Recommendation**: Grid-based with zoom-dependent cell size

**Implementation strategy**:
```
1. Divide map into grid (zoom-dependent size)
2. Assign each marker to grid cell (O(n))
3. Merge cells with < min markers (O(cells))
4. Render cluster markers (O(clusters))
```

**Performance target**: Cluster 10,000 markers in <50ms

**Optimization techniques**:
- Use Web Worker for clustering (don't block UI)
- Cache clusters (recalculate only on zoom change)
- Use spatial hash for fast lookups
- Limit re-clustering frequency (debounce)

**Zoom-dependent clustering**:
```typescript
const getGridSize = (zoom: number) => {
  if (zoom < 4) return 10;  // 10-degree grid cells
  if (zoom < 8) return 2;   // 2-degree cells
  if (zoom < 12) return 0.5; // 0.5-degree cells
  return 0;  // No clustering when zoomed in
};
```

### 4. Level-of-Detail (LOD) System Design
**Your task**: Design comprehensive LOD system

Create `docs/LOD-SYSTEM.md`:

**LOD rules by layer**:
```typescript
const LOD_CONFIG = {
  // Airports
  major_airports: { minZoom: 0, maxEntities: 500 },
  regional_airports: { minZoom: 6, maxEntities: 1000 },
  small_airports: { minZoom: 9, maxEntities: 2000 },
  
  // Infrastructure
  major_seaports: { minZoom: 0, maxEntities: 200 },
  power_plants: { minZoom: 7, maxEntities: 500 },
  major_railways: { minZoom: 5, maxEntities: 1000 },
  
  // Buildings
  landmark_buildings: { minZoom: 10, maxEntities: 100 },
  all_buildings: { minZoom: 14, maxEntities: 5000 },
  
  // Real-time data
  aircraft: { minZoom: 0, maxEntities: 2000 },
  ships: { minZoom: 0, maxEntities: 1000 },
  satellites: { minZoom: 0, maxEntities: 500 }
};
```

**Viewport culling**:
- Only render entities within camera frustum
- Check visibility before rendering
- Remove entities outside viewport
- Expand culling radius by 20% (smoother transitions)

**Distance-based LOD**:
- Calculate distance from camera to entity
- Reduce detail for distant entities
- Simplify orbital paths when zoomed out
- Hide labels when too small to read

### 5. Cesium 3D Tiles Optimization
**Your task**: Design 3D building tile strategy

Create `docs/3D-TILES-STRATEGY.md`:

**Tile generation**:
- Convert building footprints to 3D Tiles
- Use tool: `pg2b3dm` (PostgreSQL to b3dm)
- Tile hierarchy (quadtree)
- LOD levels (3-5 levels recommended)

**Tile server**:
- Serve tiles statically (Nginx)
- Or: Generate on-demand
- Cache aggressively (tiles rarely change)
- Use CDN for distribution

**Rendering optimization**:
- Load tiles progressively
- Unload tiles outside viewport
- Use Cesium's built-in tile scheduler
- Limit concurrent tile requests (5-10)

**Performance targets**:
- 60 FPS with 1000 buildings visible
- <2s load time for dense urban areas
- <500MB memory usage

### 6. Caching Strategy Refinement
**Your task**: Design multi-layer caching

Create `docs/CACHING-REFINEMENT.md`:

**Cache layers**:
1. **Browser cache** (Service Worker):
   - Static assets (JS, CSS, images)
   - Tile data
   - API responses (short TTL)

2. **Redis cache** (Server):
   - API responses (10-60s TTL)
   - External API data (varies)
   - Computed results (clustering, hotspots)
   - Rate limit counters

3. **CDN cache** (if using):
   - Static assets
   - 3D Tiles
   - Common API responses

**Cache invalidation strategy**:
- Time-based: Expire after TTL
- Event-based: Invalidate on data update
- Manual: Admin purge capability

**Cache warming**:
- Pre-populate common queries
- Background refresh before expiry
- Stale-while-revalidate pattern

**Example TTLs**:
```
aircraft positions: 5-10 seconds
ship positions: 10-30 seconds
satellite TLEs: 24 hours
earthquakes: 5 minutes
news events: 30 minutes
infrastructure: 1 week
```

### 7. Frontend Bundle Optimization
**Your task**: Reduce bundle size

Create `docs/BUNDLE-OPTIMIZATION.md`:

**Code splitting**:
- Split by route
- Lazy load heavy components
- Dynamic imports for Cesium

**Tree shaking**:
- Remove unused code
- Import only needed functions
- Use ES modules

**Compression**:
- Gzip or Brotli
- Minification
- Source map optimization

**Asset optimization**:
- Image compression (WebP format)
- Icon sprites or inline SVGs
- Font subsetting

**Target bundle sizes**:
- Main bundle: <500KB (gzipped)
- Cesium bundle: <3MB
- Total initial load: <5MB

### 8. Monitoring & Alerting Setup
**Your task**: Design monitoring system

Create `docs/MONITORING-SETUP.md`:

**Metrics to track**:
- Request rate (per endpoint)
- Response time (p50, p95, p99)
- Error rate (by status code)
- Database query time
- Cache hit rate
- Active WebSocket connections
- Memory usage, CPU usage
- External API response times

**Tools recommendation**:
- **Prometheus** + **Grafana** (open-source)
- Or: DataDog, New Relic (commercial)
- Or: Simple logging + analysis

**Alerts to configure**:
- Error rate >5% (5 min)
- Response time p95 >1s (5 min)
- Database connections >80% (immediate)
- Memory usage >85% (5 min)
- External API failures (immediate)

**Dashboards**:
- System overview (all services health)
- API performance (endpoint breakdown)
- Database performance (query times, connections)
- Real-time data (aircraft, ships, satellites counts)
- User activity (active users, requests/min)

### 9. Load Testing Strategy
**Your task**: Design load testing plan

Create `docs/LOAD-TESTING.md`:

**Test scenarios**:
1. **Normal load**: 100 concurrent users
2. **Peak load**: 500 concurrent users
3. **Stress test**: 1000+ concurrent users (find breaking point)
4. **Spike test**: Sudden traffic increase
5. **Endurance test**: Sustained load (24 hours)

**Tools**:
- Artillery, k6, or JMeter
- Simulate realistic user behavior
- Mix of endpoints (80% read, 20% write)

**Performance targets**:
- Response time p95 < 500ms (normal load)
- Response time p95 < 1s (peak load)
- Error rate < 1%
- Support 500 concurrent users
- Handle 10,000 requests/minute

**Load test script example** (k6):
```javascript
import http from 'k6/http';

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp-up
    { duration: '5m', target: 100 }, // Stay at 100
    { duration: '2m', target: 500 }, // Spike to 500
    { duration: '5m', target: 500 }, // Stay at 500
    { duration: '2m', target: 0 },   // Ramp-down
  ],
};

export default function () {
  http.get('http://api.worldwatch.com/api/aircraft');
}
```

### 10. Production Deployment Optimization
**Your task**: Design production deployment

Create `docs/PRODUCTION-DEPLOYMENT.md`:

**Infrastructure**:
- Load balancer (Nginx or AWS ALB)
- Multiple backend instances (PM2 cluster or K8s)
- Database: Primary + replica (read scaling)
- Redis: Cluster mode (high availability)
- CDN for static assets

**Scaling strategy**:
- Horizontal scaling (add more instances)
- Auto-scaling based on CPU/memory
- Database connection pooling
- Redis pub/sub for WebSocket scaling

**Deployment process**:
- Blue-green deployment (zero downtime)
- Health checks before routing traffic
- Rollback plan
- Database migration strategy

---

## Deliverables

1. `docs/PERFORMANCE-ANALYSIS.md`
2. `docs/DATABASE-OPTIMIZATION.md`
3. `docs/CLUSTERING-OPTIMIZATION.md`
4. `docs/LOD-SYSTEM.md`
5. `docs/3D-TILES-STRATEGY.md`
6. `docs/CACHING-REFINEMENT.md`
7. `docs/BUNDLE-OPTIMIZATION.md`
8. `docs/MONITORING-SETUP.md`
9. `docs/LOAD-TESTING.md`
10. `docs/PRODUCTION-DEPLOYMENT.md`

---

## Success Criteria

- [ ] All bottlenecks identified
- [ ] Optimization strategies designed
- [ ] Performance targets defined
- [ ] Monitoring system designed
- [ ] Load testing plan created
- [ ] Production deployment planned

---

## Performance Targets (Summary)

- **Frontend**: 60 FPS, <3s load time
- **Backend API**: p95 <500ms, support 500 concurrent users
- **Database**: Queries <100ms, spatial queries optimized
- **Clustering**: 10,000 markers in <50ms
- **Memory**: <1GB frontend, <2GB backend per instance
- **Network**: <5MB initial load

---

## Final Note

Performance optimization is iterative. Profile first, optimize bottlenecks, measure improvement, repeat.

**Your output should be comprehensive performance optimization documentation.**
