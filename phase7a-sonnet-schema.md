# PHASE 7A — Infrastructure Database Schema (Claude Sonnet 4.5)

**🤖 YOUR ROLE**: You are Claude Sonnet 4.5, designing the PostGIS database schema for infrastructure layers.

**⚠️ CRITICAL**: Focus on database schema design with spatial indexing. Hand off implementation to Codex.

---

## Your Responsibilities

### 1. PostGIS Schema Design
**Your task**: Design comprehensive schema for all infrastructure

Create `infrastructure-schema.sql`:

```sql
-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Airports table
CREATE TABLE airports (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  iata_code VARCHAR(3),
  icao_code VARCHAR(4),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  elevation FLOAT,
  type VARCHAR(50),  -- large_airport, medium_airport, etc.
  size VARCHAR(20),  -- major, regional, small
  city VARCHAR(100),
  country VARCHAR(100),
  timezone VARCHAR(50),
  runways JSONB,     -- Array of runway objects
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_airports_location ON airports USING GIST(location);
CREATE INDEX idx_airports_size ON airports(size);
CREATE INDEX idx_airports_country ON airports(country);

-- Seaports table
CREATE TABLE seaports (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  unlocode VARCHAR(10),  -- UN/LOCODE
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  type VARCHAR(50),      -- seaport, container_terminal, etc.
  size VARCHAR(20),      -- major, medium, small
  country VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_seaports_location ON seaports USING GIST(location);
CREATE INDEX idx_seaports_size ON seaports(size);

-- Power plants table
CREATE TABLE power_plants (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  type VARCHAR(50),      -- nuclear, coal, gas, hydro, wind, solar
  capacity FLOAT,        -- MW (megawatts)
  fuel VARCHAR(100),
  country VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_power_plants_location ON power_plants USING GIST(location);
CREATE INDEX idx_power_plants_type ON power_plants(type);

-- Railways table
CREATE TABLE railways (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  geometry GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  type VARCHAR(50),      -- rail, subway, light_rail, high_speed
  gauge FLOAT,           -- mm (track gauge)
  electrified BOOLEAN,
  max_speed FLOAT,       -- km/h
  country VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_railways_geometry ON railways USING GIST(geometry);
CREATE INDEX idx_railways_type ON railways(type);

-- Undersea cables table
CREATE TABLE undersea_cables (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  geometry GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  length FLOAT,          -- km
  owners TEXT[],         -- Array of owner names
  activation_year INT,
  capacity VARCHAR(50),  -- e.g., "100 Tbps"
  color VARCHAR(20),     -- For visualization
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cables_geometry ON undersea_cables USING GIST(geometry);

-- Data centers table
CREATE TABLE data_centers (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  operator VARCHAR(255),
  tier INT,              -- Tier 1-4
  country VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_data_centers_location ON data_centers USING GIST(location);

-- Buildings 3D table (simplified for major buildings)
CREATE TABLE buildings (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  footprint GEOGRAPHY(POLYGON, 4326),
  height FLOAT,          -- meters
  levels INT,            -- Number of floors
  type VARCHAR(50),      -- residential, commercial, industrial
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_buildings_location ON buildings USING GIST(location);
CREATE INDEX idx_buildings_footprint ON buildings USING GIST(footprint);
```

### 2. Spatial Query Optimization
**Your task**: Design efficient spatial queries

Create `docs/SPATIAL-QUERIES.md`:

**Bounding box queries**:
```sql
-- Get airports in view
SELECT * FROM airports
WHERE ST_DWithin(
  location,
  ST_MakePoint($lon, $lat)::geography,
  $radius_meters
);

-- Get railways in bounding box
SELECT * FROM railways
WHERE geometry && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326);
```

**Performance tips**:
- Always use spatial indexes (GIST)
- Use `ST_DWithin` for radius queries
- Use `&&` operator for bounding box checks
- Add additional indexes on filter columns (country, type, size)

### 3. Level of Detail (LOD) Strategy
**Your task**: Design zoom-based visibility rules

Create `docs/LOD-STRATEGY.md`:

```typescript
const LOD_RULES = {
  // Always visible
  MAJOR_AIRPORTS: 0,       // Show at any zoom
  MAJOR_SEAPORTS: 0,
  
  // Zoom level thresholds
  REGIONAL_AIRPORTS: 6,    // Show when zoom >= 6
  SMALL_AIRPORTS: 9,
  MAJOR_RAILWAYS: 5,
  MINOR_RAILWAYS: 8,
  POWER_PLANTS: 7,
  UNDERSEA_CABLES: 4,
  DATA_CENTERS: 8,
  BUILDINGS_3D: 14         // Only when very zoomed in
};
```

**Query optimization**:
- Filter by size/type based on zoom level
- Use SQL `CASE` statements for dynamic filtering
- Limit result count based on zoom

### 4. Data Sources Documentation
**Your task**: Document all data sources

Create `docs/DATA-SOURCES.md`:

- **Airports**: OurAirports (https://ourairports.com/data/)
- **Seaports**: World Port Index, UN/LOCODE
- **Power Plants**: Global Power Plant Database (WRI)
- **Railways**: OpenRailwayMap, OSM
- **Undersea Cables**: TeleGeography Submarine Cable Map
- **Data Centers**: Manual curation
- **Buildings**: OSM Buildings

For each source:
- Download URL
- Update frequency
- License
- Data format (CSV, GeoJSON, Shapefile)

---

## Deliverables

1. `infrastructure-schema.sql` - Complete PostgreSQL schema
2. `docs/SPATIAL-QUERIES.md` - Query patterns
3. `docs/LOD-STRATEGY.md` - Zoom-based visibility
4. `docs/DATA-SOURCES.md` - Data source documentation

---

## Success Criteria

- [ ] Complete schema with all infrastructure types
- [ ] Spatial indexes on all geographic columns
- [ ] Query patterns documented
- [ ] LOD rules defined
- [ ] Data sources documented

---

## Hand-off to Codex

Create `PHASE7-HANDOFF-TO-CODEX.md`:
- Schema overview
- Import script requirements
- API endpoint specifications
- Performance targets
- Testing requirements

---

## Next Step

Hand off to **GPT Codex 5.3** (Phase 7B) for data pipeline implementation.
