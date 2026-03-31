# Infrastructure Data Sources

## Overview

This document catalogs all data sources used for infrastructure layers in OSINT Globe. Each source includes download information, update frequency, licensing, and data format specifications.

---

## 1. Airports

### OurAirports
**Website**: https://ourairports.com/data/

**Description**: Comprehensive global airport database with ~70,000 airports, heliports, and airstrips.

**Data Files**:
- `airports.csv` - All airports (required)
- `runways.csv` - Runway data (optional, for detail)
- `airport-frequencies.csv` - Radio frequencies (optional)
- `countries.csv` - Country reference (optional)

**Update Frequency**: Daily

**License**: Public Domain / CC0

**Data Format**: CSV

**Key Fields**:
- `id` - Unique identifier
- `ident` - Airport code (ICAO or local)
- `type` - Airport type (large_airport, medium_airport, small_airport, heliport, seaplane_base, closed)
- `name` - Airport name
- `latitude_deg` - Latitude (WGS84)
- `longitude_deg` - Longitude (WGS84)
- `elevation_ft` - Elevation in feet
- `iso_country` - ISO country code
- `municipality` - City/town
- `iata_code` - IATA code (3 letters, if assigned)
- `gps_code` - GPS/ICAO code

**Download URL**: https://davidmegginson.github.io/ourairports-data/airports.csv

**Size Classification**:
- `large_airport` → major
- `medium_airport` → regional
- `small_airport` → small
- Other types → small

**Import Notes**:
- Filter out `closed` airports
- Elevation is in feet (convert to meters: multiply by 0.3048)
- Not all airports have IATA codes
- Use `gps_code` as fallback for ICAO

---

## 2. Seaports

### World Port Index
**Website**: https://msi.nga.mil/Publications/WPI

**Description**: Official US National Geospatial-Intelligence Agency database of ~3,700 major ports worldwide.

**Update Frequency**: Quarterly

**License**: Public Domain (US Government)

**Data Format**: CSV, Shapefile, GeoJSON

**Key Fields**:
- `World Port Index Number` - Unique ID
- `Port Name` - Official port name
- `Country` - Country name
- `Latitude` - Decimal degrees
- `Longitude` - Decimal degrees
- `Harbor Size` - Small, Medium, Large, Very Large
- `Harbor Type` - Coastal Natural, Coastal Breakwater, River Natural, etc.
- `Max Vessel Size` - Maximum vessel size category
- `Cargo Wharf` - Has cargo facilities (Yes/No)

**Download URL**: https://msi.nga.mil/api/publications/download?key=16920959/SFH00000/WPI.zip

**Import Notes**:
- Harbor Size maps directly to our `size` field
- Some ports have multiple terminals (may need aggregation)
- Coordinates are in decimal degrees (WGS84)

### UN/LOCODE
**Website**: https://unece.org/trade/cefact/unlocode-code-list-country-and-territory

**Description**: UN Code for Trade and Transport Locations - covers 103,034 locations in 249 countries.

**Update Frequency**: 2x yearly (spring, fall)

**License**: Open Data

**Data Format**: CSV

**Key Fields**:
- `LOCODE` - UN location code (e.g., 'USNYC')
- `Name` - Location name
- `Country` - ISO country code
- `Coordinates` - Lat/Lon in DDDMM format

**Download URL**: https://service.unece.org/trade/locode/Service/LocodeColumn.htm

**Import Notes**:
- Function field '1' indicates port function
- Coordinates need conversion from DDDMM to decimal degrees
- Combine with World Port Index for comprehensive coverage

---

## 3. Power Plants

### Global Power Plant Database (GPPD)
**Website**: https://datasets.wri.org/dataset/globalpowerplantdatabase

**Description**: World Resources Institute database of 35,000+ power plants worldwide (1 MW+).

**Update Frequency**: Annually

**License**: Creative Commons Attribution 4.0 (CC BY 4.0)

**Data Format**: CSV, GeoJSON

**Key Fields**:
- `gppd_idnr` - Unique ID
- `name` - Power plant name
- `country` - ISO country code
- `latitude` - Decimal degrees
- `longitude` - Decimal degrees
- `primary_fuel` - Primary fuel type
- `other_fuel1`, `other_fuel2`, `other_fuel3` - Additional fuels
- `capacity_mw` - Nameplate capacity in MW
- `commissioning_year` - Year commissioned
- `owner` - Owner/operator
- `source` - Data source attribution

**Fuel Types**:
- Nuclear, Coal, Gas, Oil, Hydro, Wind, Solar, Geothermal, Biomass, Wave and Tidal, Storage, Petcoke, Cogeneration, Waste, Other

**Download URL**: https://wri-dataportal-prod.s3.amazonaws.com/manual/global_power_plant_database_v_1_3.zip

**Import Notes**:
- Filter plants < 10 MW for performance (optional)
- Commissioning year may be null for old plants
- Some plants have multiple fuel types (store as array)
- Capacity in MW is standardized

---

## 4. Railways

### OpenRailwayMap
**Website**: https://www.openrailwaymap.org/

**Description**: Worldwide railway infrastructure extracted from OpenStreetMap.

**Update Frequency**: Weekly (OSM data)

**License**: Open Database License (ODbL)

**Data Format**: OSM XML, PBF (binary)

**Data Extraction**: 
Use Overpass API or download regional extracts from Geofabrik.

**Overpass Query Example**:
```overpass
[out:json];
(
  way["railway"="rail"];
  way["railway"="light_rail"];
  way["railway"="subway"];
  way["railway"="tram"];
);
out geom;
```

**Key OSM Tags**:
- `railway` - Rail type (rail, light_rail, subway, tram, monorail, funicular)
- `name` - Railway line name
- `electrified` - yes/no/contact_line/rail
- `voltage` - Operating voltage
- `frequency` - AC frequency
- `gauge` - Track gauge in mm
- `maxspeed` - Maximum speed in km/h
- `usage` - main, branch, industrial, military, test, tourism
- `operator` - Operating company

**Download URL**: 
- Full planet: https://planet.openstreetmap.org/
- Regional: https://download.geofabrik.de/

**Import Notes**:
- Railways are stored as ways (linestrings)
- Multi-track lines may have multiple parallel ways
- Some lines span multiple way segments (need joining)
- Gauge defaults to 1435mm (standard gauge) if not specified

---

## 5. Undersea Cables

### TeleGeography Submarine Cable Map
**Website**: https://www.submarinecablemap.com/

**Description**: Comprehensive database of 500+ submarine telecommunications cables.

**Update Frequency**: Continuously updated

**License**: Proprietary (API available)

**Data Format**: GeoJSON (via API)

**API Endpoint**: https://www.submarinecablemap.com/api/v3/

**API Routes**:
- `/cable` - All cables
- `/cable/{id}` - Specific cable
- `/landing-point` - Cable landing stations
- `/ready-for-service` - RFS dates

**Key Fields**:
- `cable_id` - Unique identifier
- `name` - Cable name
- `feature_id` - Feature identifier
- `length` - Length in km
- `ready_for_service` - RFS year
- `owners` - Array of owner names
- `url` - Reference URL
- `color` - Hex color code
- `geom` - GeoJSON LineString

**Example API Call**:
```bash
curl https://www.submarinecablemap.com/api/v3/cable
```

**Import Notes**:
- Some cables have multiple segments (store as MultiLineString)
- Landing points stored separately (optional import)
- Color codes useful for visualization
- Free for non-commercial use (check current terms)

**Alternative Source**: 
- **Infrapedia** (https://www.infrapedia.com/) - Similar data with open API

---

## 6. Data Centers

### Manual Curation Required

**Primary Sources**:
1. **Data Center Map** (https://www.datacentermap.com/)
   - Global data center directory
   - Free listings (paid for details)
   - Export via scraping (check ToS)

2. **CloudScene** (https://cloudscene.com/datacenters)
   - 6,000+ data centers
   - API available (paid)
   - Free tier: 100 requests/month

3. **Operator Websites**:
   - Amazon AWS: https://aws.amazon.com/about-aws/global-infrastructure/
   - Microsoft Azure: https://azure.microsoft.com/en-us/explore/global-infrastructure/
   - Google Cloud: https://cloud.google.com/about/locations
   - Equinix: https://www.equinix.com/data-centers

**Update Frequency**: Quarterly (manual updates)

**License**: Varies by source

**Data Format**: Manual entry / Web scraping

**Key Information**:
- Name
- Operator/owner
- Address (geocode to coordinates)
- Tier rating (1-4)
- Total capacity (MW)
- Size classification (small, medium, large, hyperscale)

**Import Notes**:
- No single authoritative source
- Combine multiple sources
- Geocode addresses to get coordinates
- Hyperscale: AWS, Azure, Google facilities
- Large: Equinix, Digital Realty, etc.

---

## 7. Buildings (3D)

### OpenStreetMap Buildings
**Website**: https://www.openstreetmap.org/

**Description**: Crowd-sourced building footprints with height data.

**Update Frequency**: Real-time (OSM updates)

**License**: Open Database License (ODbL)

**Data Format**: OSM XML, PBF

**Overpass Query Example**:
```overpass
[out:json];
(
  way["building"];
  way["building:levels"];
  relation["building"];
);
out geom;
```

**Key OSM Tags**:
- `building` - Building type (yes, residential, commercial, industrial, etc.)
- `building:levels` - Number of floors
- `height` - Building height in meters
- `min_height` - Minimum height (for elevated buildings)
- `roof:shape` - Roof geometry (flat, gabled, hipped, etc.)
- `building:material` - Construction material
- `name` - Building name

**Download URL**: 
- Geofabrik extracts: https://download.geofabrik.de/
- BBBike extracts: https://extract.bbbike.org/
- Overpass API: https://overpass-api.de/

**Import Notes**:
- Buildings are ways (polygons) or relations (multipolygons)
- Height may be missing (estimate from levels: ~3m per floor)
- Large buildings may be split into multiple parts
- Focus on buildings > 50m height for performance
- Convert OSM ways to PostGIS polygons

---

## Data Processing Pipeline

### Recommended Workflow

1. **Download** - Fetch data from sources (weekly/monthly cron job)
2. **Extract** - Unzip/parse data files
3. **Transform** - Convert to standardized format
4. **Geocode** - Convert addresses to coordinates (if needed)
5. **Validate** - Check coordinate validity, remove duplicates
6. **Load** - Insert into PostGIS database
7. **Index** - Create spatial indexes
8. **Verify** - Run test queries

### Example ETL Script Structure

```bash
#!/bin/bash

# Download latest data
curl -o airports.csv https://davidmegginson.github.io/ourairports-data/airports.csv
curl -o power_plants.zip https://wri-dataportal-prod.s3.amazonaws.com/manual/global_power_plant_database_v_1_3.zip

# Extract
unzip power_plants.zip

# Transform and load (Python/Node.js script)
node scripts/import-airports.js
node scripts/import-power-plants.js

# Create indexes
psql -f infrastructure-schema.sql

# Verify
psql -c "SELECT COUNT(*) FROM airports;"
psql -c "SELECT COUNT(*) FROM power_plants;"
```

---

## Update Schedule

| Source | Frequency | Automation |
|--------|-----------|------------|
| Airports | Daily | Automated |
| Seaports | Quarterly | Semi-automated |
| Power Plants | Annually | Automated |
| Railways | Weekly | Automated (OSM) |
| Undersea Cables | Monthly | API automated |
| Data Centers | Quarterly | Manual |
| Buildings | Weekly | Automated (OSM) |

---

## Storage Requirements

Estimated database sizes (uncompressed):

| Table | Rows | Size |
|-------|------|------|
| airports | 70,000 | 50 MB |
| seaports | 4,000 | 3 MB |
| power_plants | 35,000 | 25 MB |
| railways | 500,000 | 400 MB |
| undersea_cables | 500 | 5 MB |
| data_centers | 6,000 | 4 MB |
| buildings | 10M+ | 5+ GB |

**Total (without buildings)**: ~500 MB  
**Total (with buildings)**: ~5.5 GB

**With indexes**: Add 50-100% to size

---

## Data Quality Considerations

### Coordinate Validation

```sql
-- Check for invalid coordinates
SELECT COUNT(*) FROM airports 
WHERE 
  ST_Y(location::geometry) < -90 
  OR ST_Y(location::geometry) > 90
  OR ST_X(location::geometry) < -180 
  OR ST_X(location::geometry) > 180;
```

### Duplicate Detection

```sql
-- Find duplicate airports (within 100m of each other)
SELECT a1.id, a1.name, a2.id, a2.name
FROM airports a1
JOIN airports a2 ON a1.id < a2.id
WHERE ST_DWithin(a1.location, a2.location, 100)
  AND a1.name = a2.name;
```

### Missing Data

```sql
-- Check for missing required fields
SELECT COUNT(*) FROM airports WHERE name IS NULL;
SELECT COUNT(*) FROM seaports WHERE unlocode IS NULL;
SELECT COUNT(*) FROM power_plants WHERE capacity IS NULL;
```

---

## License Compliance

### Attribution Requirements

**Creative Commons (CC BY 4.0)** - Power Plants:
- Attribute WRI in UI footer or about page
- Link to original dataset

**ODbL** - Railways, Buildings:
- Attribute OpenStreetMap contributors
- Share derivative databases under ODbL
- Link to www.openstreetmap.org/copyright

**Public Domain** - Airports, Seaports:
- No attribution required
- Recommended: Credit OurAirports and NGA

---

## Additional Resources

- **Natural Earth Data** (https://www.naturalearthdata.com/) - Background map data
- **Geofabrik** (https://download.geofabrik.de/) - OSM regional extracts
- **Overpass Turbo** (https://overpass-turbo.eu/) - OSM query builder
- **GDAL/OGR** (https://gdal.org/) - Geospatial data conversion tools
