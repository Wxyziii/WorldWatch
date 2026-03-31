# Spatial Query Patterns for Infrastructure Layers

## Overview

This document outlines efficient PostGIS query patterns for retrieving infrastructure data based on geographic location, bounding boxes, and proximity. All queries leverage spatial indexes (GIST) for optimal performance.

---

## Coordinate System

- **SRID**: 4326 (WGS84)
- **Longitude**: -180 to +180 (West to East)
- **Latitude**: -90 to +90 (South to North)
- **Geography Type**: Spherical calculations in meters

---

## Query Patterns

### 1. Radius Queries (Point-Based)

**Use case**: Find all infrastructure within X kilometers of a location

```sql
-- Get airports within 50km of a location
SELECT 
  id, 
  name, 
  iata_code,
  ST_Distance(location, ST_MakePoint($lon, $lat)::geography) / 1000 as distance_km
FROM airports
WHERE ST_DWithin(
  location,
  ST_MakePoint($lon, $lat)::geography,
  50000  -- 50km in meters
)
ORDER BY location <-> ST_MakePoint($lon, $lat)::geography
LIMIT 20;
```

**Performance tip**: The `ST_DWithin` function uses the spatial index automatically. The `<->` operator provides KNN (k-nearest neighbors) ordering.

---

### 2. Bounding Box Queries (Viewport-Based)

**Use case**: Get all infrastructure visible in current map viewport

```sql
-- Get all seaports in viewport bounding box
SELECT 
  id, 
  name, 
  type, 
  size,
  ST_X(location::geometry) as lon,
  ST_Y(location::geometry) as lat
FROM seaports
WHERE location && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
AND size IN ('major', 'medium')  -- Filter by size for LOD
ORDER BY size DESC, name;
```

**Operator explanation**:
- `&&` - Bounding box overlap operator (uses spatial index)
- Fast preliminary filtering before expensive calculations

---

### 3. Bounding Box with Distance Filter

**Use case**: Precise filtering within viewport (two-stage query)

```sql
-- Railways in bounding box, with precise distance filtering
SELECT 
  id, 
  name, 
  type,
  electrified,
  ST_AsGeoJSON(geometry) as geojson
FROM railways
WHERE 
  -- Stage 1: Fast bounding box check (uses index)
  geometry && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
  -- Stage 2: Precise intersection test
  AND ST_Intersects(
    geometry, 
    ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)::geography
  )
  AND type IN ('rail', 'high_speed')  -- Filter by type
LIMIT 500;
```

---

### 4. Nearest Neighbor Queries (KNN)

**Use case**: Find the N closest infrastructure items to a point

```sql
-- Find 5 nearest airports to current location
SELECT 
  id, 
  name, 
  iata_code,
  type,
  ST_Distance(location, ST_MakePoint($lon, $lat)::geography) / 1000 as distance_km
FROM airports
WHERE size IN ('major', 'regional')  -- Pre-filter by importance
ORDER BY location <-> ST_MakePoint($lon, $lat)::geography
LIMIT 5;
```

**Performance**: The `<->` operator uses the spatial index for efficient KNN lookups.

---

### 5. Line Intersection Queries

**Use case**: Find cables/railways intersecting with a region

```sql
-- Undersea cables crossing a region
SELECT 
  id, 
  name, 
  length,
  activation_year,
  ST_AsGeoJSON(geometry) as geojson
FROM undersea_cables
WHERE 
  is_active = true
  AND ST_Intersects(
    geometry,
    ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)::geography
  );
```

---

### 6. Aggregation Queries

**Use case**: Count infrastructure by region or type

```sql
-- Count airports by country in viewport
SELECT 
  country,
  size,
  COUNT(*) as count
FROM airports
WHERE location && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
GROUP BY country, size
ORDER BY count DESC;
```

---

### 7. Multi-Layer Queries

**Use case**: Get all infrastructure types in one query

```sql
-- All infrastructure within 100km (union query)
SELECT 'airport' as layer, id, name, 
       ST_X(location::geometry) as lon,
       ST_Y(location::geometry) as lat,
       size as importance
FROM airports
WHERE ST_DWithin(location, ST_MakePoint($lon, $lat)::geography, 100000)
  AND size = 'major'

UNION ALL

SELECT 'seaport' as layer, id, name,
       ST_X(location::geometry) as lon,
       ST_Y(location::geometry) as lat,
       size as importance
FROM seaports
WHERE ST_DWithin(location, ST_MakePoint($lon, $lat)::geography, 100000)
  AND size = 'major'

UNION ALL

SELECT 'data_center' as layer, id, name,
       ST_X(location::geometry) as lon,
       ST_Y(location::geometry) as lat,
       size as importance
FROM data_centers
WHERE ST_DWithin(location, ST_MakePoint($lon, $lat)::geography, 100000)
  AND size IN ('large', 'hyperscale')

ORDER BY importance DESC, name;
```

---

### 8. Complex Spatial Relationships

**Use case**: Buildings within distance of infrastructure

```sql
-- Find buildings within 5km of major airports
SELECT 
  b.id,
  b.name,
  b.height,
  b.levels,
  a.name as nearest_airport,
  ST_Distance(b.location, a.location) / 1000 as distance_km
FROM buildings b
CROSS JOIN LATERAL (
  SELECT id, name, location
  FROM airports
  WHERE size = 'major'
  ORDER BY location <-> b.location
  LIMIT 1
) a
WHERE ST_DWithin(b.location, a.location, 5000)
  AND b.height > 50  -- Tall buildings only
ORDER BY distance_km
LIMIT 100;
```

---

## Performance Optimization

### Index Usage

All spatial queries should use GIST indexes:

```sql
-- Verify index is being used
EXPLAIN ANALYZE
SELECT * FROM airports
WHERE ST_DWithin(location, ST_MakePoint(-74.0, 40.7)::geography, 50000);
```

Look for: `Index Scan using idx_airports_location on airports`

---

### Query Optimization Checklist

1. **Always use spatial indexes**: Ensure `WHERE` clause can use GIST index
2. **Bounding box first**: Use `&&` operator for preliminary filtering
3. **Limit results**: Add `LIMIT` clause to prevent excessive data transfer
4. **Filter by attributes**: Add non-spatial filters (type, size, country)
5. **Use KNN operator**: `<->` for nearest neighbor queries
6. **Avoid ST_AsGeoJSON in counts**: Only convert geometry when needed
7. **Pre-filter by importance**: Filter by size/tier before spatial operations

---

### Common Pitfalls

❌ **Don't do this**:
```sql
-- Converts all rows to geography before filtering (slow!)
SELECT * FROM airports
WHERE ST_Distance(location, ST_MakePoint($lon, $lat)::geography) < 50000;
```

✅ **Do this instead**:
```sql
-- Uses spatial index
SELECT * FROM airports
WHERE ST_DWithin(location, ST_MakePoint($lon, $lat)::geography, 50000);
```

---

## API Query Examples

### TypeScript/Node.js with `pg` driver

```typescript
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function getAirportsInRadius(
  lon: number, 
  lat: number, 
  radiusKm: number
) {
  const query = `
    SELECT 
      id, 
      name, 
      iata_code,
      ST_X(location::geometry) as lon,
      ST_Y(location::geometry) as lat,
      ST_Distance(location, ST_MakePoint($1, $2)::geography) / 1000 as distance_km
    FROM airports
    WHERE ST_DWithin(
      location,
      ST_MakePoint($1, $2)::geography,
      $3
    )
    ORDER BY distance_km
    LIMIT 50
  `;
  
  const result = await pool.query(query, [lon, lat, radiusKm * 1000]);
  return result.rows;
}

async function getInfrastructureInViewport(
  minLon: number, 
  minLat: number, 
  maxLon: number, 
  maxLat: number,
  zoom: number
) {
  // Determine size filter based on zoom level
  const sizeFilter = zoom >= 8 ? ['major', 'regional', 'small'] : ['major'];
  
  const query = `
    SELECT 
      id, 
      name, 
      type,
      size,
      ST_X(location::geometry) as lon,
      ST_Y(location::geometry) as lat
    FROM airports
    WHERE 
      location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
      AND size = ANY($5)
    LIMIT 1000
  `;
  
  const result = await pool.query(query, [
    minLon, minLat, maxLon, maxLat, sizeFilter
  ]);
  
  return result.rows;
}
```

---

## Testing Queries

### Sample Test Locations

```sql
-- New York City
-- lon: -74.0060, lat: 40.7128

-- London
-- lon: -0.1276, lat: 51.5074

-- Tokyo
-- lon: 139.6917, lat: 35.6895

-- Sydney
-- lon: 151.2093, lat: -33.8688
```

### Performance Benchmarks

Target query times (on indexed 1M+ row tables):

- **Point radius queries**: < 50ms
- **Bounding box queries**: < 100ms
- **KNN queries (LIMIT 10)**: < 30ms
- **Complex joins**: < 200ms

---

## Additional Resources

- [PostGIS Documentation](https://postgis.net/docs/)
- [ST_DWithin Function](https://postgis.net/docs/ST_DWithin.html)
- [GIST Indexes](https://www.postgresql.org/docs/current/gist.html)
- [KNN Queries](https://postgis.net/docs/geometry_distance_knn.html)
