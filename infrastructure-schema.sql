-- ============================================================================
-- OSINT Globe - Infrastructure Database Schema
-- ============================================================================
-- Purpose: PostGIS-enabled schema for storing global infrastructure data
-- Author: Phase 7A - Claude Sonnet 4.5
-- ============================================================================

-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- ============================================================================
-- AIRPORTS
-- ============================================================================
-- Stores global airport data with spatial indexing
-- Data source: OurAirports (https://ourairports.com/data/)

CREATE TABLE airports (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  iata_code VARCHAR(3),
  icao_code VARCHAR(4),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  elevation FLOAT,
  type VARCHAR(50),  -- large_airport, medium_airport, small_airport, heliport, seaplane_base, closed
  size VARCHAR(20),  -- major, regional, small (derived from type/traffic)
  city VARCHAR(100),
  country VARCHAR(100),
  timezone VARCHAR(50),
  runways JSONB,     -- Array of runway objects: [{length: 3000, width: 45, surface: 'asphalt'}]
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for location-based queries
CREATE INDEX idx_airports_location ON airports USING GIST(location);
-- Indexes for filtering
CREATE INDEX idx_airports_size ON airports(size);
CREATE INDEX idx_airports_country ON airports(country);
CREATE INDEX idx_airports_type ON airports(type);
CREATE INDEX idx_airports_iata ON airports(iata_code) WHERE iata_code IS NOT NULL;
CREATE INDEX idx_airports_icao ON airports(icao_code) WHERE icao_code IS NOT NULL;

-- ============================================================================
-- SEAPORTS
-- ============================================================================
-- Stores global seaport and harbor data
-- Data source: World Port Index, UN/LOCODE

CREATE TABLE seaports (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  unlocode VARCHAR(10),  -- UN/LOCODE (e.g., 'USNYC' for New York)
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  type VARCHAR(50),      -- seaport, container_terminal, oil_terminal, fishing_port, marina
  size VARCHAR(20),      -- major, medium, small (based on tonnage/traffic)
  country VARCHAR(100),
  harbor_size VARCHAR(20),  -- small, medium, large, very_large
  harbor_type VARCHAR(50),  -- coastal, river, canal, offshore
  cargo_wharf BOOLEAN,   -- Has cargo handling facilities
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for location-based queries
CREATE INDEX idx_seaports_location ON seaports USING GIST(location);
-- Indexes for filtering
CREATE INDEX idx_seaports_size ON seaports(size);
CREATE INDEX idx_seaports_country ON seaports(country);
CREATE INDEX idx_seaports_type ON seaports(type);
CREATE INDEX idx_seaports_unlocode ON seaports(unlocode) WHERE unlocode IS NOT NULL;

-- ============================================================================
-- POWER PLANTS
-- ============================================================================
-- Stores global power generation facilities
-- Data source: Global Power Plant Database (World Resources Institute)

CREATE TABLE power_plants (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  type VARCHAR(50),      -- nuclear, coal, gas, hydro, wind, solar, geothermal, biomass, oil
  capacity FLOAT,        -- MW (megawatts)
  fuel VARCHAR(100),     -- Primary fuel type
  secondary_fuel VARCHAR(100),  -- Secondary fuel if applicable
  commissioning_year INT,
  country VARCHAR(100),
  owner VARCHAR(255),
  source VARCHAR(100),   -- Data source attribution
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for location-based queries
CREATE INDEX idx_power_plants_location ON power_plants USING GIST(location);
-- Indexes for filtering
CREATE INDEX idx_power_plants_type ON power_plants(type);
CREATE INDEX idx_power_plants_country ON power_plants(country);
CREATE INDEX idx_power_plants_capacity ON power_plants(capacity DESC);

-- ============================================================================
-- RAILWAYS
-- ============================================================================
-- Stores railway lines and tracks globally
-- Data source: OpenRailwayMap, OpenStreetMap

CREATE TABLE railways (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  geometry GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  type VARCHAR(50),      -- rail, subway, light_rail, high_speed, tram, monorail, funicular
  gauge FLOAT,           -- mm (track gauge, e.g., 1435 for standard gauge)
  electrified BOOLEAN,
  voltage VARCHAR(50),   -- e.g., "25 kV AC", "1.5 kV DC"
  max_speed FLOAT,       -- km/h
  operator VARCHAR(255),
  country VARCHAR(100),
  length_km FLOAT,       -- Calculated line length
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for geometry-based queries
CREATE INDEX idx_railways_geometry ON railways USING GIST(geometry);
-- Indexes for filtering
CREATE INDEX idx_railways_type ON railways(type);
CREATE INDEX idx_railways_country ON railways(country);
CREATE INDEX idx_railways_electrified ON railways(electrified);

-- ============================================================================
-- UNDERSEA CABLES
-- ============================================================================
-- Stores undersea telecommunications cables
-- Data source: TeleGeography Submarine Cable Map

CREATE TABLE undersea_cables (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  geometry GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  length FLOAT,          -- km
  owners TEXT[],         -- Array of owner/consortium names
  activation_year INT,
  ready_for_service INT, -- Year RFS (Ready For Service)
  capacity VARCHAR(50),  -- e.g., "100 Tbps"
  is_active BOOLEAN DEFAULT true,
  color VARCHAR(20),     -- Hex color for visualization (e.g., '#FF6B6B')
  cable_id VARCHAR(50),  -- Original cable ID from source
  landing_points JSONB,  -- Array of landing point objects
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for geometry-based queries
CREATE INDEX idx_cables_geometry ON undersea_cables USING GIST(geometry);
-- Indexes for filtering
CREATE INDEX idx_cables_active ON undersea_cables(is_active);
CREATE INDEX idx_cables_activation_year ON undersea_cables(activation_year);

-- ============================================================================
-- DATA CENTERS
-- ============================================================================
-- Stores major data center facilities globally
-- Data source: Manual curation, public data center databases

CREATE TABLE data_centers (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  operator VARCHAR(255),
  tier INT,              -- Tier 1-4 (uptime/redundancy rating)
  size VARCHAR(20),      -- small, medium, large, hyperscale
  total_capacity FLOAT,  -- MW (power capacity)
  country VARCHAR(100),
  city VARCHAR(100),
  opened_year INT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial index for location-based queries
CREATE INDEX idx_data_centers_location ON data_centers USING GIST(location);
-- Indexes for filtering
CREATE INDEX idx_data_centers_tier ON data_centers(tier);
CREATE INDEX idx_data_centers_country ON data_centers(country);
CREATE INDEX idx_data_centers_operator ON data_centers(operator);

-- ============================================================================
-- BUILDINGS (3D)
-- ============================================================================
-- Stores building footprints and heights for 3D visualization
-- Data source: OpenStreetMap Buildings

CREATE TABLE buildings (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255),
  location GEOGRAPHY(POINT, 4326) NOT NULL,  -- Building centroid
  footprint GEOGRAPHY(POLYGON, 4326),        -- Building outline
  height FLOAT,          -- meters (building height)
  min_height FLOAT,      -- meters (for buildings on stilts/elevated)
  levels INT,            -- Number of floors/stories
  type VARCHAR(50),      -- residential, commercial, industrial, public, military
  building_material VARCHAR(50),  -- concrete, steel, brick, wood, glass
  roof_shape VARCHAR(50),         -- flat, gabled, hipped, pyramidal
  country VARCHAR(100),
  city VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Spatial indexes for location and footprint queries
CREATE INDEX idx_buildings_location ON buildings USING GIST(location);
CREATE INDEX idx_buildings_footprint ON buildings USING GIST(footprint);
-- Indexes for filtering
CREATE INDEX idx_buildings_type ON buildings(type);
CREATE INDEX idx_buildings_height ON buildings(height DESC);
CREATE INDEX idx_buildings_country ON buildings(country);

-- ============================================================================
-- UTILITY VIEWS
-- ============================================================================

-- View for major infrastructure only (performance optimization)
CREATE VIEW major_infrastructure AS
  SELECT 'airport' as type, id, name, location, country FROM airports WHERE size = 'major'
  UNION ALL
  SELECT 'seaport' as type, id, name, location, country FROM seaports WHERE size = 'major'
  UNION ALL
  SELECT 'power_plant' as type, id, name, location, country FROM power_plants WHERE capacity > 1000
  UNION ALL
  SELECT 'data_center' as type, id, name, location, country FROM data_centers WHERE size IN ('large', 'hyperscale');

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to calculate distance between two geography points (in km)
CREATE OR REPLACE FUNCTION calculate_distance_km(
  point1 GEOGRAPHY,
  point2 GEOGRAPHY
) RETURNS FLOAT AS $$
BEGIN
  RETURN ST_Distance(point1, point2) / 1000.0;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to find nearest infrastructure of a specific type
CREATE OR REPLACE FUNCTION find_nearest_infrastructure(
  infrastructure_type VARCHAR,
  from_location GEOGRAPHY,
  max_distance_km FLOAT DEFAULT 100
) RETURNS TABLE (
  id VARCHAR,
  name VARCHAR,
  distance_km FLOAT
) AS $$
BEGIN
  RETURN QUERY
  CASE infrastructure_type
    WHEN 'airport' THEN
      SELECT a.id, a.name, ST_Distance(a.location, from_location) / 1000.0 as distance_km
      FROM airports a
      WHERE ST_DWithin(a.location, from_location, max_distance_km * 1000)
      ORDER BY a.location <-> from_location
      LIMIT 10
    WHEN 'seaport' THEN
      SELECT s.id, s.name, ST_Distance(s.location, from_location) / 1000.0 as distance_km
      FROM seaports s
      WHERE ST_DWithin(s.location, from_location, max_distance_km * 1000)
      ORDER BY s.location <-> from_location
      LIMIT 10
    WHEN 'data_center' THEN
      SELECT d.id, d.name, ST_Distance(d.location, from_location) / 1000.0 as distance_km
      FROM data_centers d
      WHERE ST_DWithin(d.location, from_location, max_distance_km * 1000)
      ORDER BY d.location <-> from_location
      LIMIT 10
    ELSE
      SELECT NULL::VARCHAR, NULL::VARCHAR, NULL::FLOAT
      WHERE FALSE
  END CASE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- NOTES
-- ============================================================================
-- 
-- Coordinate System: WGS84 (EPSG:4326)
-- - Standard GPS coordinate system
-- - Latitude: -90 to +90 (South to North)
-- - Longitude: -180 to +180 (West to East)
--
-- Geography vs Geometry:
-- - GEOGRAPHY: Sphere-based calculations, meters, global scale (used here)
-- - GEOMETRY: Plane-based calculations, degrees, regional scale
--
-- GIST Indexes:
-- - R-tree spatial indexing for fast geographic queries
-- - Essential for ST_DWithin, ST_Intersects, && operator performance
--
-- Performance Tips:
-- - Always filter by bounding box first (&&) then precise distance (ST_DWithin)
-- - Use KNN operator (<->) for nearest neighbor queries
-- - Index foreign keys and frequently filtered columns
--
-- ============================================================================
