# PHASE 7B — Data Pipeline Implementation (Handoff to Codex)

**🤖 HANDOFF FROM**: Claude Sonnet 4.5 (Phase 7A - Schema Design)  
**🤖 HANDOFF TO**: GPT Codex 5.3 (Phase 7B - Implementation)

---

## What Was Completed in Phase 7A

### 1. Database Schema ✅
**File**: `infrastructure-schema.sql`

Complete PostGIS schema with:
- ✅ 7 infrastructure tables (airports, seaports, power_plants, railways, undersea_cables, data_centers, buildings)
- ✅ GEOGRAPHY types with WGS84 (SRID 4326)
- ✅ GIST spatial indexes on all geographic columns
- ✅ Additional indexes on filter columns (country, type, size)
- ✅ Helper functions (calculate_distance_km, find_nearest_infrastructure)
- ✅ Utility view (major_infrastructure)

### 2. Query Patterns ✅
**File**: `docs/SPATIAL-QUERIES.md`

Documented patterns for:
- ✅ Radius queries (ST_DWithin)
- ✅ Bounding box queries (&&, ST_MakeEnvelope)
- ✅ KNN queries (<-> operator)
- ✅ Line intersection queries
- ✅ Multi-layer union queries
- ✅ Performance optimization tips
- ✅ TypeScript API examples

### 3. LOD Strategy ✅
**File**: `docs/LOD-STRATEGY.md`

Defined zoom-based visibility rules for:
- ✅ Airports (major: zoom 0, regional: zoom 6, small: zoom 9)
- ✅ Seaports (major: zoom 0, medium: zoom 6, small: zoom 10)
- ✅ Power plants (nuclear: zoom 5, large: zoom 7, medium: zoom 9)
- ✅ Railways (high-speed: zoom 5, major: zoom 7, regional: zoom 9)
- ✅ Undersea cables (major: zoom 2, all: zoom 4)
- ✅ Data centers (hyperscale: zoom 6, large: zoom 8, medium: zoom 11)
- ✅ Buildings 3D (landmarks: zoom 10, skyscrapers: zoom 13, all: zoom 16)
- ✅ Client-side filtering logic
- ✅ Server-side query generation

### 4. Data Sources ✅
**File**: `docs/DATA-SOURCES.md`

Complete documentation for:
- ✅ Airports (OurAirports - daily updates, CSV)
- ✅ Seaports (World Port Index, UN/LOCODE - quarterly, CSV)
- ✅ Power plants (WRI GPPD - annually, CSV/GeoJSON)
- ✅ Railways (OpenRailwayMap - weekly, OSM)
- ✅ Undersea cables (TeleGeography - continuous, API)
- ✅ Data centers (Manual curation - quarterly)
- ✅ Buildings (OSM - real-time, OSM/PBF)
- ✅ Download URLs, licenses, update frequencies
- ✅ ETL workflow recommendations

---

## Your Responsibilities (Phase 7B)

### 1. Database Setup
**Create**: `backend/src/config/database.ts`

Set up PostgreSQL connection with PostGIS:

```typescript
import { Pool } from 'pg';

export const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'osint_globe',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test PostGIS availability
export async function testPostGIS() {
  const result = await pool.query('SELECT PostGIS_Version()');
  console.log('PostGIS version:', result.rows[0].postgis_version);
}
```

**Dependencies to add**:
```bash
npm install pg @types/pg
```

### 2. Schema Initialization Script
**Create**: `backend/scripts/init-db.ts`

Script to create database and tables:

```typescript
import { readFileSync } from 'fs';
import { pool } from '../src/config/database';

async function initDatabase() {
  try {
    // Read schema file
    const schema = readFileSync('./infrastructure-schema.sql', 'utf8');
    
    // Execute schema
    await pool.query(schema);
    
    console.log('✅ Database schema initialized');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

initDatabase();
```

**Add to package.json**:
```json
{
  "scripts": {
    "db:init": "ts-node backend/scripts/init-db.ts",
    "db:import": "ts-node backend/scripts/import-data.ts"
  }
}
```

### 3. Data Import Scripts
**Create**: `backend/scripts/import-data.ts`

Import data from sources:

```typescript
import axios from 'axios';
import { parse } from 'csv-parse/sync';
import { pool } from '../src/config/database';

// Import airports
async function importAirports() {
  const response = await axios.get(
    'https://davidmegginson.github.io/ourairports-data/airports.csv'
  );
  
  const airports = parse(response.data, {
    columns: true,
    skip_empty_lines: true
  });
  
  for (const airport of airports) {
    // Filter closed airports
    if (airport.type === 'closed') continue;
    
    // Determine size
    let size = 'small';
    if (airport.type === 'large_airport') size = 'major';
    else if (airport.type === 'medium_airport') size = 'regional';
    
    await pool.query(`
      INSERT INTO airports (
        id, name, iata_code, icao_code, location, 
        elevation, type, size, city, country, timezone
      ) VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, 
        $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        updated_at = NOW()
    `, [
      airport.id,
      airport.name,
      airport.iata_code || null,
      airport.gps_code || null,
      parseFloat(airport.longitude_deg),
      parseFloat(airport.latitude_deg),
      airport.elevation_ft ? parseFloat(airport.elevation_ft) * 0.3048 : null,
      airport.type,
      size,
      airport.municipality,
      airport.iso_country,
      airport.tz
    ]);
  }
  
  console.log(`✅ Imported ${airports.length} airports`);
}

// Import power plants (similar pattern)
async function importPowerPlants() {
  // TODO: Download and parse WRI GPPD CSV
  // TODO: Insert into power_plants table
}

// Import undersea cables (API)
async function importUnderseaCables() {
  const response = await axios.get(
    'https://www.submarinecablemap.com/api/v3/cable'
  );
  
  for (const cable of response.data) {
    // TODO: Parse GeoJSON geometry
    // TODO: Insert into undersea_cables table
  }
}

async function main() {
  console.log('Starting data import...');
  
  await importAirports();
  await importPowerPlants();
  await importUnderseaCables();
  // ... other imports
  
  console.log('✅ All data imported');
  await pool.end();
}

main();
```

**Dependencies to add**:
```bash
npm install csv-parse axios
```

### 4. Infrastructure Service
**Create**: `backend/src/services/infrastructure.service.ts`

Service layer for infrastructure queries:

```typescript
import { pool } from '../config/database';

interface BoundingBox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export class InfrastructureService {
  
  // Get airports in viewport with LOD
  async getAirports(bounds: BoundingBox, zoom: number) {
    let sizeFilter = ['major'];
    if (zoom >= 9) sizeFilter = ['major', 'regional', 'small'];
    else if (zoom >= 6) sizeFilter = ['major', 'regional'];
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        iata_code,
        type,
        size,
        ST_X(location::geometry) as lon,
        ST_Y(location::geometry) as lat
      FROM airports
      WHERE 
        location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY size DESC, name
      LIMIT 1000
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, sizeFilter]);
    
    return result.rows;
  }
  
  // Get seaports in viewport with LOD
  async getSeaports(bounds: BoundingBox, zoom: number) {
    let sizeFilter = ['major'];
    if (zoom >= 10) sizeFilter = ['major', 'medium', 'small'];
    else if (zoom >= 6) sizeFilter = ['major', 'medium'];
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        unlocode,
        type,
        size,
        ST_X(location::geometry) as lon,
        ST_Y(location::geometry) as lat
      FROM seaports
      WHERE 
        location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY size DESC, name
      LIMIT 500
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, sizeFilter]);
    
    return result.rows;
  }
  
  // Get power plants with capacity-based LOD
  async getPowerPlants(bounds: BoundingBox, zoom: number) {
    let capacityFilter = 'capacity >= 0';
    if (zoom < 7) capacityFilter = "(type = 'nuclear' AND zoom >= 5)";
    else if (zoom < 9) capacityFilter = 'capacity > 1000';
    else if (zoom < 12) capacityFilter = 'capacity > 100';
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        type,
        capacity,
        ST_X(location::geometry) as lon,
        ST_Y(location::geometry) as lat
      FROM power_plants
      WHERE 
        location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND (${capacityFilter})
      ORDER BY capacity DESC NULLS LAST
      LIMIT 500
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, zoom]);
    
    return result.rows;
  }
  
  // Get railways with type-based LOD
  async getRailways(bounds: BoundingBox, zoom: number) {
    const typeFilter = zoom >= 11 
      ? ['rail', 'high_speed', 'subway', 'light_rail', 'tram']
      : zoom >= 9
      ? ['rail', 'high_speed', 'subway']
      : zoom >= 7
      ? ['rail', 'high_speed']
      : ['high_speed'];
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        type,
        electrified,
        ST_AsGeoJSON(geometry) as geojson
      FROM railways
      WHERE 
        geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND type = ANY($5)
      LIMIT 500
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, typeFilter]);
    
    return result.rows.map(row => ({
      ...row,
      geometry: JSON.parse(row.geojson)
    }));
  }
  
  // Get undersea cables
  async getUnderseaCables(bounds: BoundingBox, zoom: number) {
    const lengthFilter = zoom < 4 ? 5000 : 0;
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        length,
        activation_year,
        color,
        ST_AsGeoJSON(geometry) as geojson
      FROM undersea_cables
      WHERE 
        is_active = true
        AND geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND length > $5
      LIMIT 200
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, lengthFilter]);
    
    return result.rows.map(row => ({
      ...row,
      geometry: JSON.parse(row.geojson)
    }));
  }
  
  // Get data centers
  async getDataCenters(bounds: BoundingBox, zoom: number) {
    let sizeFilter = ['hyperscale'];
    if (zoom >= 14) sizeFilter = ['hyperscale', 'large', 'medium', 'small'];
    else if (zoom >= 11) sizeFilter = ['hyperscale', 'large', 'medium'];
    else if (zoom >= 8) sizeFilter = ['hyperscale', 'large'];
    
    const result = await pool.query(`
      SELECT 
        id, 
        name, 
        operator,
        tier,
        size,
        ST_X(location::geometry) as lon,
        ST_Y(location::geometry) as lat
      FROM data_centers
      WHERE 
        location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND size = ANY($5)
      ORDER BY size DESC, name
      LIMIT 300
    `, [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, sizeFilter]);
    
    return result.rows;
  }
  
  // Get all infrastructure layers in one request
  async getAllInfrastructure(bounds: BoundingBox, zoom: number) {
    return {
      airports: await this.getAirports(bounds, zoom),
      seaports: await this.getSeaports(bounds, zoom),
      powerPlants: await this.getPowerPlants(bounds, zoom),
      railways: await this.getRailways(bounds, zoom),
      underseaCables: await this.getUnderseaCables(bounds, zoom),
      dataCenters: await this.getDataCenters(bounds, zoom)
    };
  }
}
```

### 5. API Endpoints
**Create**: `backend/src/controllers/infrastructure.controller.ts`

REST API for frontend:

```typescript
import { Request, Response } from 'express';
import { InfrastructureService } from '../services/infrastructure.service';

const service = new InfrastructureService();

export class InfrastructureController {
  
  // GET /api/infrastructure?minLon=-74&minLat=40&maxLon=-73&maxLat=41&zoom=10
  async getInfrastructure(req: Request, res: Response) {
    try {
      const { minLon, minLat, maxLon, maxLat, zoom } = req.query;
      
      // Validate parameters
      if (!minLon || !minLat || !maxLon || !maxLat || !zoom) {
        return res.status(400).json({ error: 'Missing required parameters' });
      }
      
      const bounds = {
        minLon: parseFloat(minLon as string),
        minLat: parseFloat(minLat as string),
        maxLon: parseFloat(maxLon as string),
        maxLat: parseFloat(maxLat as string)
      };
      
      const zoomLevel = parseInt(zoom as string);
      
      const data = await service.getAllInfrastructure(bounds, zoomLevel);
      
      res.json(data);
    } catch (error) {
      console.error('Infrastructure query error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
  
  // GET /api/infrastructure/airports
  async getAirports(req: Request, res: Response) {
    try {
      const { minLon, minLat, maxLon, maxLat, zoom } = req.query;
      
      const bounds = {
        minLon: parseFloat(minLon as string),
        minLat: parseFloat(minLat as string),
        maxLon: parseFloat(maxLon as string),
        maxLat: parseFloat(maxLat as string)
      };
      
      const data = await service.getAirports(bounds, parseInt(zoom as string));
      
      res.json(data);
    } catch (error) {
      console.error('Airports query error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
  
  // Similar endpoints for other layers...
}
```

**Update**: `backend/src/app.ts`

```typescript
import express from 'express';
import { InfrastructureController } from './controllers/infrastructure.controller';

const app = express();
const infraController = new InfrastructureController();

// Infrastructure routes
app.get('/api/infrastructure', infraController.getInfrastructure);
app.get('/api/infrastructure/airports', infraController.getAirports);
app.get('/api/infrastructure/seaports', infraController.getSeaports);
app.get('/api/infrastructure/power-plants', infraController.getPowerPlants);
app.get('/api/infrastructure/railways', infraController.getRailways);
app.get('/api/infrastructure/cables', infraController.getUnderseaCables);
app.get('/api/infrastructure/data-centers', infraController.getDataCenters);

export default app;
```

### 6. Environment Configuration
**Update**: `.env.example`

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=osint_globe
DB_USER=postgres
DB_PASSWORD=your_password_here

# Server
PORT=3000
NODE_ENV=development
```

### 7. Testing
**Create**: `backend/tests/infrastructure.test.ts`

```typescript
import { InfrastructureService } from '../src/services/infrastructure.service';

describe('Infrastructure Service', () => {
  const service = new InfrastructureService();
  
  test('Get airports in NYC area', async () => {
    const bounds = {
      minLon: -74.5,
      minLat: 40.5,
      maxLon: -73.5,
      maxLat: 41.0
    };
    
    const airports = await service.getAirports(bounds, 10);
    
    expect(airports).toContain(
      expect.objectContaining({ iata_code: 'JFK' })
    );
    expect(airports).toContain(
      expect.objectContaining({ iata_code: 'LGA' })
    );
    expect(airports).toContain(
      expect.objectContaining({ iata_code: 'EWR' })
    );
  });
  
  test('LOD filtering - only major airports at zoom 0', async () => {
    const bounds = {
      minLon: -180,
      minLat: -90,
      maxLon: 180,
      maxLat: 90
    };
    
    const airports = await service.getAirports(bounds, 0);
    
    expect(airports.every(a => a.size === 'major')).toBe(true);
    expect(airports.length).toBeLessThan(200);
  });
});
```

---

## Performance Targets

| Metric | Target |
|--------|--------|
| Database initialization | < 5 seconds |
| Airport import (70k rows) | < 2 minutes |
| Power plant import (35k rows) | < 1 minute |
| API response time (bounding box) | < 100ms (p95) |
| API response time (all layers) | < 300ms (p95) |
| Concurrent requests | 50+ req/sec |

---

## Testing Requirements

### Integration Tests
- ✅ Database connection
- ✅ PostGIS extension availability
- ✅ Schema creation
- ✅ Data import for each source
- ✅ Spatial index usage (EXPLAIN ANALYZE)

### API Tests
- ✅ Bounding box queries
- ✅ LOD filtering at different zoom levels
- ✅ Invalid parameter handling
- ✅ Empty result handling
- ✅ Large viewport handling

### Load Tests
- ✅ 100 concurrent requests
- ✅ 1000 requests/minute sustained
- ✅ Memory usage < 500 MB
- ✅ Connection pool handling

---

## Deployment Notes

### PostgreSQL Setup
```bash
# Install PostgreSQL with PostGIS
sudo apt install postgresql-14 postgresql-14-postgis-3

# Create database
createdb osint_globe

# Enable PostGIS
psql -d osint_globe -c "CREATE EXTENSION postgis;"

# Initialize schema
npm run db:init

# Import data
npm run db:import
```

### Docker Alternative
```dockerfile
FROM postgis/postgis:14-3.2

ENV POSTGRES_DB=osint_globe
ENV POSTGRES_USER=postgres
ENV POSTGRES_PASSWORD=postgres

COPY infrastructure-schema.sql /docker-entrypoint-initdb.d/
```

---

## Success Criteria

- ✅ PostgreSQL + PostGIS configured and running
- ✅ All 7 infrastructure tables created
- ✅ Data imported from at least 4 sources (airports, seaports, power plants, cables)
- ✅ Spatial indexes created and functional
- ✅ API endpoints responding with correct data
- ✅ LOD filtering working correctly
- ✅ Performance targets met
- ✅ Tests passing (unit + integration)

---

## Questions for Codex

1. **Database hosting**: Local PostgreSQL or cloud (AWS RDS, Azure Database, Supabase)?
2. **Import schedule**: Manual one-time or automated cron jobs?
3. **Cache layer**: Redis for frequently accessed data?
4. **Data freshness**: Real-time updates or daily batch?

---

## Next Phase

After Phase 7B completion, proceed to **Phase 8A** (Performance Optimization - Opus).
