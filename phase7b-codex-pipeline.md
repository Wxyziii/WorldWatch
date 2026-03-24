# PHASE 7B — Infrastructure Data Pipeline (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing data import scripts and infrastructure layers.

**⚠️ CRITICAL**: Read Phase 7A schema before starting. Build data pipeline to populate the database.

---

## Prerequisites

**MUST READ**:
1. `infrastructure-schema.sql`
2. `docs/SPATIAL-QUERIES.md`
3. `docs/LOD-STRATEGY.md`
4. `docs/DATA-SOURCES.md`
5. `PHASE7-HANDOFF-TO-CODEX.md`

---

## Your Responsibilities

### PART A: Data Import Scripts

#### 1. Airport Import Script (`scripts/importAirports.ts`)
**Your task**: Import from OurAirports dataset

```typescript
import { parse } from 'csv-parse';
import fs from 'fs';

async function importAirports() {
  // 1. Download CSV from OurAirports
  const csvPath = 'data/airports.csv';
  
  // 2. Parse CSV
  const airports = await parseAirportCSV(csvPath);
  
  // 3. Transform to database format
  const transformed = airports.map(transformAirport);
  
  // 4. Bulk insert to PostgreSQL
  await bulkInsertAirports(transformed);
  
  console.log(`Imported ${transformed.length} airports`);
}

function transformAirport(row: any): Airport {
  return {
    id: row.id,
    name: row.name,
    iata_code: row.iata_code,
    icao_code: row.icao_code,
    latitude: parseFloat(row.latitude_deg),
    longitude: parseFloat(row.longitude_deg),
    elevation: parseFloat(row.elevation_ft) * 0.3048, // Convert to meters
    type: row.type,
    size: categorizeAirportSize(row.type),
    city: row.municipality,
    country: row.iso_country,
    timezone: row.timezone,
    runways: [] // Parse from runways.csv
  };
}
```

**Download**:
```bash
curl -O https://davidmegginson.github.io/ourairports-data/airports.csv
curl -O https://davidmegginson.github.io/ourairports-data/runways.csv
```

#### 2. Seaport Import Script (`scripts/importSeaports.ts`)
**Your task**: Import from World Port Index

```typescript
async function importSeaports() {
  // World Port Index data
  // Convert shapefile or CSV to PostgreSQL
}
```

#### 3. Power Plant Import (`scripts/importPowerPlants.ts`)
**Your task**: Import from Global Power Plant Database

```typescript
async function importPowerPlants() {
  // Global Power Plant Database (WRI)
  // CSV format with lat/lon
}
```

**Download**:
```bash
curl -O https://datasets.wri.org/dataset/.../global_power_plant_database.csv
```

#### 4. Railway Import (`scripts/importRailways.ts`)
**Your task**: Import from OpenRailwayMap / OSM

```typescript
async function importRailways() {
  // Option A: Download OSM extract
  // Option B: Use Overpass API
  // Option C: OpenRailwayMap tiles
  
  // Parse GeoJSON linestrings
  // Insert to railways table
}
```

#### 5. Undersea Cable Import (`scripts/importCables.ts`)
**Your task**: Import from TeleGeography

```typescript
async function importUnderseaCables() {
  // Download from GitHub
  // https://github.com/telegeography/www.submarinecablemap.com
  
  // Parse GeoJSON
  // Extract cable properties
  // Insert to undersea_cables table
}
```

#### 6. OSM Data Fetcher (`src/services/osm.service.ts`)
**Your task**: Overpass API client

```typescript
class OSMService {
  async fetchByTag(tag: string, bounds: BoundingBox): Promise<OSMElement[]> {
    const query = `
      [out:json];
      (
        node["${tag}"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
        way["${tag}"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
      );
      out geom;
    `;
    
    const response = await axios.post(
      'https://overpass-api.de/api/interpreter',
      query
    );
    
    return this.parseOSMData(response.data);
  }
  
  async fetchAirports(bounds: BoundingBox): Promise<Airport[]> {
    return this.fetchByTag('aeroway=aerodrome', bounds);
  }
  
  async fetchPowerPlants(bounds: BoundingBox): Promise<PowerPlant[]> {
    return this.fetchByTag('power=plant', bounds);
  }
  
  parseOSMData(data: any): OSMElement[]
}
```

---

### PART B: Backend API Endpoints

#### 1. Infrastructure Service (`src/services/infrastructure.service.ts`)
**Your task**: Query infrastructure from database

```typescript
class InfrastructureService {
  async getAirports(bounds: BoundingBox, zoom: number): Promise<Airport[]> {
    // Apply LOD filtering based on zoom
    const sizeFilter = this.getAirportSizeFilter(zoom);
    
    return db.query(`
      SELECT * FROM airports
      WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
      AND size = ANY($5)
      LIMIT 1000
    `, [bounds.west, bounds.south, bounds.east, bounds.north, sizeFilter]);
  }
  
  private getAirportSizeFilter(zoom: number): string[] {
    if (zoom < 6) return ['major'];
    if (zoom < 9) return ['major', 'regional'];
    return ['major', 'regional', 'small'];
  }
  
  async getSeaports(bounds: BoundingBox, zoom: number): Promise<Seaport[]>
  async getPowerPlants(bounds: BoundingBox): Promise<PowerPlant[]>
  async getRailways(bounds: BoundingBox): Promise<Railway[]>
  async getUnderseaCables(bounds: BoundingBox): Promise<UnderseaCable[]>
}
```

#### 2. REST Endpoints
```
GET /api/infrastructure/airports?bounds=...&zoom=...
GET /api/infrastructure/seaports?bounds=...
GET /api/infrastructure/power-plants?bounds=...
GET /api/infrastructure/railways?bounds=...
GET /api/infrastructure/cables?bounds=...
GET /api/infrastructure/data-centers?bounds=...
```

---

### PART C: Frontend Layers

#### 1. Airport Layer (`src/components/Layers/AirportLayer.tsx`)
**Your task**: Render airports

- ✈️ icon
- Size by airport size
- Color by type (major: blue, regional: green, small: gray)
- Label: IATA code
- Click → info panel

#### 2. Seaport Layer (`src/components/Layers/SeaportLayer.tsx`)
**Your task**: Render seaports

- ⚓ icon
- Size by port size
- Label: Port name
- Click → port info

#### 3. Power Plant Layer (`src/components/Layers/PowerPlantLayer.tsx`)
**Your task**: Render power plants

- Icons by type:
  - Nuclear: ☢️
  - Coal: 🏭
  - Solar: ☀️
  - Wind: 🌀
  - Hydro: 💧
- Color: Green (renewable), Red (fossil), Yellow (nuclear)
- Size by capacity (MW)

#### 4. Railway Layer (`src/components/Layers/RailwayLayer.tsx`)
**Your task**: Render railways

- Polylines on globe
- Color by type:
  - High-speed: Red
  - Standard: Gray
  - Subway: Blue
  - Light rail: Green
- Width by importance

#### 5. Undersea Cable Layer (`src/components/Layers/UnderseaCableLayer.tsx`)
**Your task**: Render cables

- Bright polylines (cyan, magenta, yellow)
- Under ocean surface
- Click → cable info (capacity, owners, year)

#### 6. LOD Implementation
**Your task**: Show/hide based on zoom

```typescript
const useInfrastructureLOD = (zoom: number) => {
  return {
    showMajorAirports: zoom >= 0,
    showRegionalAirports: zoom >= 6,
    showSmallAirports: zoom >= 9,
    showPowerPlants: zoom >= 7,
    showRailways: zoom >= 5,
    showCables: zoom >= 4,
    showBuildings: zoom >= 14
  };
};
```

#### 7. Search Feature
**Your task**: Search infrastructure

- Search bar integration
- Search by name (e.g., "JFK Airport", "Port of Singapore")
- Fly to selected infrastructure
- Highlight selected

---

## Performance Optimizations

- Viewport culling (only load visible)
- LOD system (zoom-based filtering)
- Spatial indexes (PostGIS GIST)
- Lazy loading (load on demand)
- Cache static data
- Limit results (1000 max per query)

---

## Testing Checklist

- [ ] Major airports display globally
- [ ] Regional airports appear at zoom 6+
- [ ] Seaports display correctly
- [ ] Power plants with correct icons
- [ ] Railway lines render
- [ ] Undersea cables visible
- [ ] LOD system works
- [ ] Click shows info panel
- [ ] Search finds infrastructure
- [ ] Performance OK (all layers)
- [ ] No console errors

---

## Testing Locations

- **Airports**: JFK (New York), LHR (London), DXB (Dubai)
- **Seaports**: Singapore, Rotterdam, Shanghai
- **Power Plants**: Three Gorges Dam, nuclear plants in France
- **Railways**: Japan Shinkansen, European rail network
- **Cables**: Transatlantic cables, Pacific routes

---

## Success Criteria

- [ ] All data imported
- [ ] APIs functional
- [ ] Layers render correctly
- [ ] LOD system working
- [ ] Search functional
- [ ] Performance acceptable
- [ ] Clean, typed code

---

## Next Phase

Hand off to **Claude Opus 4.5 + GPT Codex 5.3** for Phase 8 (Backend & Database Foundation) — critical architecture phase.
