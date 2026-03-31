-- ============================================================================
-- OSINT GLOBE - DATABASE SCHEMA
-- PostgreSQL + PostGIS
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- For fuzzy text search

-- ============================================================================
-- USER & AUTHENTICATION TABLES
-- ============================================================================

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    username VARCHAR(100) UNIQUE,
    
    -- Profile
    display_name VARCHAR(255),
    avatar_url VARCHAR(500),
    
    -- Role & Status
    role VARCHAR(50) DEFAULT 'user' CHECK (role IN ('admin', 'moderator', 'user', 'guest')),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
    email_verified BOOLEAN DEFAULT FALSE,
    
    -- Security
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    last_login_ip INET,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);

-- User settings / preferences
CREATE TABLE user_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Map preferences
    default_latitude DECIMAL(10, 7) DEFAULT 0,
    default_longitude DECIMAL(10, 7) DEFAULT 0,
    default_zoom INTEGER DEFAULT 3,
    default_layers JSONB DEFAULT '["aircraft", "ships"]',
    
    -- Display preferences
    theme VARCHAR(20) DEFAULT 'dark',
    units VARCHAR(20) DEFAULT 'metric',
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'UTC',
    
    -- Notification preferences
    email_notifications BOOLEAN DEFAULT TRUE,
    push_notifications BOOLEAN DEFAULT FALSE,
    notification_types JSONB DEFAULT '["alerts", "updates"]',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id)
);

-- Refresh tokens (for JWT refresh flow)
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    device_info VARCHAR(500),
    ip_address INET,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- API Keys (for programmatic access)
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    key_hash VARCHAR(255) UNIQUE NOT NULL,
    key_prefix VARCHAR(10) NOT NULL,  -- For display: "osg_abc..."
    
    -- Permissions
    scopes JSONB DEFAULT '["read"]',  -- read, write, admin
    
    -- Rate limiting
    rate_limit INTEGER DEFAULT 1000,  -- requests per hour
    
    -- Usage tracking
    last_used_at TIMESTAMP WITH TIME ZONE,
    request_count BIGINT DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_api_keys_user ON api_keys(user_id);
CREATE INDEX idx_api_keys_hash ON api_keys(key_hash);

-- Saved views / bookmarks
CREATE TABLE saved_views (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- View state
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    zoom INTEGER NOT NULL,
    pitch DECIMAL(5, 2) DEFAULT 0,
    heading DECIMAL(5, 2) DEFAULT 0,
    
    -- Layer state
    active_layers JSONB,
    filters JSONB,
    
    -- Sharing
    is_public BOOLEAN DEFAULT FALSE,
    share_token VARCHAR(100) UNIQUE,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_saved_views_user ON saved_views(user_id);
CREATE INDEX idx_saved_views_public ON saved_views(is_public) WHERE is_public = TRUE;

-- Activity / Audit logs
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Action details
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id VARCHAR(255),
    
    -- Context
    ip_address INET,
    user_agent VARCHAR(500),
    request_id VARCHAR(100),
    
    -- Data
    details JSONB,
    
    -- Timestamp (no updated_at, logs are immutable)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_user ON activity_logs(user_id);
CREATE INDEX idx_activity_logs_action ON activity_logs(action);
CREATE INDEX idx_activity_logs_created ON activity_logs(created_at);

-- Partition activity_logs by month for performance
-- (Implementation would create partitions dynamically)

-- ============================================================================
-- AIRCRAFT DATA
-- ============================================================================

-- Aircraft positions (time-series, partitioned)
CREATE TABLE aircraft_positions (
    id BIGSERIAL,
    
    -- Aircraft identity
    icao24 VARCHAR(6) NOT NULL,
    callsign VARCHAR(10),
    
    -- Position
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    altitude_baro DECIMAL(10, 2),      -- Barometric altitude (meters)
    altitude_geo DECIMAL(10, 2),       -- Geometric altitude (meters)
    on_ground BOOLEAN DEFAULT FALSE,
    
    -- Movement
    velocity DECIMAL(8, 2),            -- m/s
    heading DECIMAL(5, 2),             -- degrees
    vertical_rate DECIMAL(8, 2),       -- m/s
    
    -- Source
    origin_country VARCHAR(100),
    squawk VARCHAR(4),
    spi BOOLEAN DEFAULT FALSE,         -- Special Position Indicator
    position_source SMALLINT,          -- 0=ADS-B, 1=ASTERIX, 2=MLAT
    
    -- Spatial (PostGIS)
    geom GEOMETRY(Point, 4326),
    
    -- Timestamps
    last_contact TIMESTAMP WITH TIME ZONE,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

-- Create monthly partitions (example for 2024)
CREATE TABLE aircraft_positions_2024_01 PARTITION OF aircraft_positions
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
CREATE TABLE aircraft_positions_2024_02 PARTITION OF aircraft_positions
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
-- ... continue for other months

CREATE INDEX idx_aircraft_positions_icao ON aircraft_positions(icao24);
CREATE INDEX idx_aircraft_positions_callsign ON aircraft_positions(callsign);
CREATE INDEX idx_aircraft_positions_geom ON aircraft_positions USING GIST(geom);
CREATE INDEX idx_aircraft_positions_recorded ON aircraft_positions(recorded_at);

-- Aircraft metadata (static info)
CREATE TABLE aircraft_metadata (
    icao24 VARCHAR(6) PRIMARY KEY,
    registration VARCHAR(20),
    manufacturer VARCHAR(255),
    model VARCHAR(255),
    type_code VARCHAR(10),
    serial_number VARCHAR(50),
    
    -- Operator
    operator VARCHAR(255),
    operator_callsign VARCHAR(50),
    operator_icao VARCHAR(3),
    operator_iata VARCHAR(2),
    
    -- Aircraft details
    owner VARCHAR(255),
    category VARCHAR(50),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- SHIP DATA
-- ============================================================================

-- Ships / Vessels
CREATE TABLE ships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- AIS Identity
    mmsi VARCHAR(9) UNIQUE NOT NULL,
    imo VARCHAR(7),
    name VARCHAR(255),
    callsign VARCHAR(20),
    
    -- Position (latest)
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    geom GEOMETRY(Point, 4326),
    
    -- Movement
    heading DECIMAL(5, 2),
    course DECIMAL(5, 2),
    speed DECIMAL(6, 2),             -- knots
    nav_status INTEGER,               -- 0-15 navigation status
    
    -- Vessel details
    ship_type INTEGER,
    length INTEGER,
    width INTEGER,
    draught DECIMAL(4, 1),
    
    -- Destination
    destination VARCHAR(255),
    eta TIMESTAMP WITH TIME ZONE,
    
    -- Source
    flag_country VARCHAR(100),
    
    -- Timestamps
    last_position_update TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ships_mmsi ON ships(mmsi);
CREATE INDEX idx_ships_name ON ships(name);
CREATE INDEX idx_ships_geom ON ships USING GIST(geom);
CREATE INDEX idx_ships_type ON ships(ship_type);

-- Ship position history (time-series)
CREATE TABLE ship_positions (
    id BIGSERIAL,
    ship_id UUID REFERENCES ships(id) ON DELETE CASCADE,
    mmsi VARCHAR(9) NOT NULL,
    
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    geom GEOMETRY(Point, 4326),
    
    heading DECIMAL(5, 2),
    course DECIMAL(5, 2),
    speed DECIMAL(6, 2),
    
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

CREATE INDEX idx_ship_positions_ship ON ship_positions(ship_id);
CREATE INDEX idx_ship_positions_geom ON ship_positions USING GIST(geom);

-- ============================================================================
-- SATELLITE DATA
-- ============================================================================

-- Satellites (TLE cache)
CREATE TABLE satellites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- NORAD identity
    norad_id INTEGER UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    intl_designator VARCHAR(20),
    
    -- TLE data
    tle_line1 VARCHAR(70),
    tle_line2 VARCHAR(70),
    tle_epoch TIMESTAMP WITH TIME ZONE,
    
    -- Orbital parameters (derived)
    inclination DECIMAL(7, 4),
    eccentricity DECIMAL(10, 8),
    period_minutes DECIMAL(10, 4),
    apogee_km DECIMAL(10, 2),
    perigee_km DECIMAL(10, 2),
    
    -- Classification
    category VARCHAR(100),           -- communication, navigation, weather, etc.
    operator VARCHAR(255),
    country VARCHAR(100),
    launch_date DATE,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_satellites_norad ON satellites(norad_id);
CREATE INDEX idx_satellites_category ON satellites(category);
CREATE INDEX idx_satellites_name ON satellites USING GIN(name gin_trgm_ops);

-- ============================================================================
-- DISASTER / EVENT DATA
-- ============================================================================

-- Earthquakes
CREATE TABLE earthquakes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- USGS identity
    usgs_id VARCHAR(50) UNIQUE NOT NULL,
    
    -- Location
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    depth_km DECIMAL(8, 2),
    geom GEOMETRY(Point, 4326),
    
    -- Magnitude
    magnitude DECIMAL(4, 2) NOT NULL,
    magnitude_type VARCHAR(10),
    
    -- Details
    place VARCHAR(500),
    tsunami_warning BOOLEAN DEFAULT FALSE,
    felt_reports INTEGER,
    
    -- Source
    source VARCHAR(100),
    url VARCHAR(500),
    
    -- Timestamps
    event_time TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_earthquakes_usgs ON earthquakes(usgs_id);
CREATE INDEX idx_earthquakes_geom ON earthquakes USING GIST(geom);
CREATE INDEX idx_earthquakes_magnitude ON earthquakes(magnitude);
CREATE INDEX idx_earthquakes_time ON earthquakes(event_time);

-- Wildfires
CREATE TABLE wildfires (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- External identity
    external_id VARCHAR(100) UNIQUE,
    source VARCHAR(100) NOT NULL,
    
    -- Location
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    
    -- Fire details
    confidence INTEGER,              -- 0-100
    brightness DECIMAL(8, 2),
    frp DECIMAL(10, 2),              -- Fire Radiative Power
    area_hectares DECIMAL(12, 2),
    
    -- Status
    status VARCHAR(50),              -- active, contained, extinguished
    
    -- Location context
    country VARCHAR(100),
    region VARCHAR(255),
    
    -- Timestamps
    detected_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_wildfires_geom ON wildfires USING GIST(geom);
CREATE INDEX idx_wildfires_detected ON wildfires(detected_at);
CREATE INDEX idx_wildfires_status ON wildfires(status);

-- Storms / Weather events
CREATE TABLE storms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- External identity
    external_id VARCHAR(100) UNIQUE,
    source VARCHAR(100) NOT NULL,
    
    -- Storm details
    name VARCHAR(100),
    storm_type VARCHAR(50),          -- hurricane, typhoon, tropical_storm
    category INTEGER,
    
    -- Current position
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    geom GEOMETRY(Point, 4326),
    
    -- Intensity
    max_wind_speed_kmh DECIMAL(6, 2),
    min_pressure_mb DECIMAL(6, 1),
    
    -- Path (track)
    track GEOMETRY(LineString, 4326),
    forecast_track GEOMETRY(LineString, 4326),
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Timestamps
    position_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_storms_geom ON storms USING GIST(geom);
CREATE INDEX idx_storms_track ON storms USING GIST(track);
CREATE INDEX idx_storms_active ON storms(is_active);

-- ============================================================================
-- NEWS & CONFLICT DATA
-- ============================================================================

-- News events (from GDELT, etc.)
CREATE TABLE news_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- External identity
    external_id VARCHAR(255) UNIQUE,
    source VARCHAR(100) NOT NULL,
    
    -- Location
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    geom GEOMETRY(Point, 4326),
    location_name VARCHAR(500),
    country VARCHAR(100),
    
    -- Content
    title TEXT NOT NULL,
    description TEXT,
    url VARCHAR(1000),
    source_name VARCHAR(255),
    image_url VARCHAR(1000),
    
    -- Classification
    categories JSONB,                 -- ['conflict', 'politics', ...]
    themes JSONB,                     -- GDELT themes
    
    -- Sentiment & Analysis
    sentiment_score DECIMAL(4, 3),    -- -1 to +1
    importance INTEGER DEFAULT 5,     -- 1-10
    
    -- Deduplication
    canonical_id UUID REFERENCES news_events(id),
    duplicate_count INTEGER DEFAULT 0,
    
    -- Timestamps
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_news_events_geom ON news_events USING GIST(geom);
CREATE INDEX idx_news_events_published ON news_events(published_at);
CREATE INDEX idx_news_events_sentiment ON news_events(sentiment_score);
CREATE INDEX idx_news_events_title ON news_events USING GIN(title gin_trgm_ops);
CREATE INDEX idx_news_events_canonical ON news_events(canonical_id);

-- Conflict events (more structured)
CREATE TABLE conflict_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- External identity
    external_id VARCHAR(255) UNIQUE,
    source VARCHAR(100) NOT NULL,     -- ACLED, GDELT, etc.
    
    -- Location
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    location_name VARCHAR(500),
    country VARCHAR(100),
    region VARCHAR(255),
    
    -- Event details
    event_type VARCHAR(100),          -- battle, protest, explosion, etc.
    sub_type VARCHAR(100),
    
    -- Actors
    actor1 VARCHAR(500),
    actor2 VARCHAR(500),
    
    -- Impact
    fatalities INTEGER DEFAULT 0,
    
    -- Description
    notes TEXT,
    
    -- Analysis
    severity INTEGER DEFAULT 5,       -- 1-10
    
    -- Timestamps
    event_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_conflict_events_geom ON conflict_events USING GIST(geom);
CREATE INDEX idx_conflict_events_date ON conflict_events(event_date);
CREATE INDEX idx_conflict_events_type ON conflict_events(event_type);
CREATE INDEX idx_conflict_events_country ON conflict_events(country);

-- ============================================================================
-- INFRASTRUCTURE DATA
-- ============================================================================

-- Airports
CREATE TABLE airports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Codes
    icao_code VARCHAR(4) UNIQUE,
    iata_code VARCHAR(3),
    
    -- Name & Location
    name VARCHAR(500) NOT NULL,
    city VARCHAR(255),
    country VARCHAR(100),
    
    -- Position
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    elevation_m INTEGER,
    geom GEOMETRY(Point, 4326),
    
    -- Classification
    airport_type VARCHAR(50),         -- large, medium, small, heliport
    
    -- Details
    website VARCHAR(500),
    wikipedia VARCHAR(500),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_airports_icao ON airports(icao_code);
CREATE INDEX idx_airports_iata ON airports(iata_code);
CREATE INDEX idx_airports_geom ON airports USING GIST(geom);
CREATE INDEX idx_airports_name ON airports USING GIN(name gin_trgm_ops);

-- Seaports
CREATE TABLE seaports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Codes
    locode VARCHAR(10) UNIQUE,        -- UN/LOCODE
    
    -- Name & Location
    name VARCHAR(500) NOT NULL,
    city VARCHAR(255),
    country VARCHAR(100),
    
    -- Position
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    
    -- Classification
    port_type VARCHAR(50),
    size VARCHAR(20),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_seaports_locode ON seaports(locode);
CREATE INDEX idx_seaports_geom ON seaports USING GIST(geom);
CREATE INDEX idx_seaports_name ON seaports USING GIN(name gin_trgm_ops);

-- Power Plants
CREATE TABLE power_plants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- External identity
    external_id VARCHAR(100) UNIQUE,
    
    -- Name & Location
    name VARCHAR(500) NOT NULL,
    country VARCHAR(100),
    
    -- Position
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    
    -- Details
    fuel_type VARCHAR(100),           -- nuclear, coal, gas, solar, wind, hydro
    capacity_mw DECIMAL(10, 2),
    commission_year INTEGER,
    
    -- Status
    status VARCHAR(50),               -- operational, planned, decommissioned
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_power_plants_geom ON power_plants USING GIST(geom);
CREATE INDEX idx_power_plants_fuel ON power_plants(fuel_type);
CREATE INDEX idx_power_plants_status ON power_plants(status);

-- Military Bases (publicly known)
CREATE TABLE military_bases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Name & Location
    name VARCHAR(500) NOT NULL,
    country VARCHAR(100) NOT NULL,
    
    -- Position
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    
    -- Classification
    branch VARCHAR(50),               -- army, navy, air_force, joint
    base_type VARCHAR(100),           -- airbase, naval_base, army_base
    
    -- Details
    operator VARCHAR(255),
    
    -- Source
    source VARCHAR(255),
    source_url VARCHAR(500),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_military_bases_geom ON military_bases USING GIST(geom);
CREATE INDEX idx_military_bases_country ON military_bases(country);
CREATE INDEX idx_military_bases_branch ON military_bases(branch);

-- ============================================================================
-- GEOCODING CACHE
-- ============================================================================

CREATE TABLE geocode_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Input
    location_raw VARCHAR(500) NOT NULL,
    location_normalized VARCHAR(500) NOT NULL,
    country_hint VARCHAR(100),
    
    -- Output
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    geom GEOMETRY(Point, 4326),
    
    -- Details
    place_type VARCHAR(50),
    display_name VARCHAR(500),
    bounding_box JSONB,
    
    -- Source & Quality
    source VARCHAR(50),               -- nominatim, mapbox, manual
    confidence DECIMAL(3, 2),
    
    -- Usage
    hit_count INTEGER DEFAULT 1,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(location_normalized, country_hint)
);

CREATE INDEX idx_geocode_cache_normalized ON geocode_cache(location_normalized);
CREATE INDEX idx_geocode_cache_geom ON geocode_cache USING GIST(geom);

-- ============================================================================
-- SYSTEM TABLES
-- ============================================================================

-- Data source status (for monitoring ingestion)
CREATE TABLE data_source_status (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    source_name VARCHAR(100) UNIQUE NOT NULL,
    
    -- Status
    is_healthy BOOLEAN DEFAULT TRUE,
    last_success_at TIMESTAMP WITH TIME ZONE,
    last_error_at TIMESTAMP WITH TIME ZONE,
    last_error_message TEXT,
    
    -- Stats
    records_fetched_total BIGINT DEFAULT 0,
    records_fetched_last_run INTEGER,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to all tables with updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_settings_updated_at BEFORE UPDATE ON user_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ships_updated_at BEFORE UPDATE ON ships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_satellites_updated_at BEFORE UPDATE ON satellites
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_news_events_updated_at BEFORE UPDATE ON news_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add more triggers as needed for other tables

-- ============================================================================
-- SPATIAL QUERY HELPER FUNCTIONS
-- ============================================================================

-- Find points within bounding box
CREATE OR REPLACE FUNCTION find_within_bounds(
    table_name TEXT,
    min_lat DECIMAL,
    min_lon DECIMAL,
    max_lat DECIMAL,
    max_lon DECIMAL
)
RETURNS TABLE (id UUID, geom GEOMETRY) AS $$
BEGIN
    RETURN QUERY EXECUTE format(
        'SELECT id, geom FROM %I WHERE geom && ST_MakeEnvelope(%s, %s, %s, %s, 4326)',
        table_name, min_lon, min_lat, max_lon, max_lat
    );
END;
$$ LANGUAGE plpgsql;

-- Find points within radius
CREATE OR REPLACE FUNCTION find_within_radius(
    table_name TEXT,
    center_lat DECIMAL,
    center_lon DECIMAL,
    radius_km DECIMAL
)
RETURNS TABLE (id UUID, distance_km DECIMAL) AS $$
BEGIN
    RETURN QUERY EXECUTE format(
        'SELECT id, ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography) / 1000 as distance_km
         FROM %I
         WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s * 1000)
         ORDER BY distance_km',
        center_lon, center_lat, table_name, center_lon, center_lat, radius_km
    );
END;
$$ LANGUAGE plpgsql;
