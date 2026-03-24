# WorldWatch Feature Implementation Analysis

> **Analysis Date**: March 24, 2026  
> **Comparing**: `features.md` (desired features) vs. current `worldwatch/` codebase

---

## 📊 Executive Summary

| Category | Features Requested | Implemented | Cost |
|----------|-------------------|-------------|------|
| Base Globe | 11 items | 5 ✅ | **FREE** |
| Real-Time Movement | 12 items | 1 ✅ | **FREE** (mostly) |
| OSINT / Intelligence | 9 items | 0 | **FREE** |
| Infrastructure | 17 items | 0 | **FREE** |
| Environmental | 12 items | 0 | **FREE** |
| City-Level | 10 items | 0 | **Partial FREE** |
| Visual Modes | 12 items | 0 | **FREE** |
| Timeline | 6 items | UI only | **FREE** |
| AI Layer | 6 items | 0 | **PAID** (API costs) |
| **TOTAL** | ~95 items | ~6 items | Mostly FREE |

**Overall Progress**: ~6% implemented

---

## 1. Base Globe (Foundation)

### Currently Using: **CesiumJS** ✅ (Correct choice per features.md)

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Satellite imagery | ✅ Done | - | **FREE** | Cesium Ion or ArcGIS fallback |
| Terrain elevation | ✅ Done | - | **FREE** | Cesium terrain when token provided |
| 3D buildings | ❌ Not done | 🟡 Medium | **FREE** | Cesium OSM Buildings (ION asset) |
| Country borders | ✅ Done | - | **FREE** | ArcGIS WMTS overlay |
| Cities | ❌ Not done | 🟢 Easy | **FREE** | Static GeoJSON or Natural Earth |
| Roads | ❌ Not done | 🟡 Medium | **FREE** | OpenStreetMap tiles |
| Rivers | ❌ Not done | 🟢 Easy | **FREE** | Natural Earth data |
| Weather overlay | ❌ Not done | 🟡 Medium | **FREE** | OpenWeatherMap tiles (free tier) |
| Night/day lighting | ⚠️ Partial | 🟢 Easy | **FREE** | Cesium sun/moon built-in |
| Clouds | ❌ Not done | 🔴 Hard | **FREE** | Real-time cloud layer (satellite imagery) |
| Camera controls | ✅ Done | - | **FREE** | Pan, zoom, rotate working |

**Subtotal: 5/11 implemented**

---

## 2. Real-Time Movement Layers

### 2.1 Aircraft ✈️

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Aircraft positions | ✅ Done | - | **FREE** | OpenSky Network API |
| Heading | ✅ Done | - | **FREE** | Icon rotation |
| Altitude | ✅ Done | - | **FREE** | Color-coded by altitude |
| Speed | ✅ Done | - | **FREE** | Shown in info panel |
| Trails | ✅ Done | - | **FREE** | 50-point polylines |
| Military aircraft highlight | ❌ Not done | 🟡 Medium | **FREE** | Requires callsign database |

**Implementation Effort**: Already complete! Just need military detection.

### 2.2 Ships 🚢

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Cargo ships | ❌ Stub only | 🟡 Medium | **FREE/PAID** | See data sources below |
| Tankers | ❌ Stub only | 🟡 Medium | **FREE/PAID** | |
| Military ships | ❌ Stub only | 🔴 Hard | **PAID** | Limited public data |
| Fishing vessels | ❌ Stub only | 🟡 Medium | **FREE** | Global Fishing Watch |
| Ports | ❌ Not done | 🟢 Easy | **FREE** | Static data |

**Ship Data Sources**:
| Source | Cost | Coverage |
|--------|------|----------|
| AISHub | **FREE** | Community-shared AIS |
| MarineTraffic | **PAID** ($) | Global |
| VesselFinder | **PAID** ($) | Global |
| Spire Maritime | **PAID** ($$) | Premium |
| **Recommended**: AISHub | **FREE** | Good for demo |

**Implementation Effort**: 🟡 Medium (8-16 hours)
- API integration: 4h
- Ship icons/rendering: 2h
- Info panel updates: 2h
- Filtering UI: 2-4h

### 2.3 Satellites 🛰️

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Starlink | ❌ Stub only | 🟢 Easy | **FREE** | CelesTrak TLE data |
| ISS | ❌ Stub only | 🟢 Easy | **FREE** | NASA/CelesTrak |
| Weather satellites | ❌ Stub only | 🟢 Easy | **FREE** | CelesTrak |
| Spy satellites (public) | ❌ Stub only | 🟢 Easy | **FREE** | CelesTrak classified.tle |
| Orbit paths | ❌ Not done | 🟡 Medium | **FREE** | satellite.js propagation |
| Coverage area | ❌ Not done | 🔴 Hard | **FREE** | Footprint calculations |

**Implementation Effort**: 🟢 Easy-Medium (8-12 hours)
- satellite.js already in package.json
- Propagator infrastructure exists
- Need: API endpoint, layer component, orbit rendering

---

## 3. OSINT / Intelligence Layers

### 3.1 Global Events

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| News events | ❌ Stub only | 🟡 Medium | **FREE** | GDELT Project |
| Protests | ❌ Not done | 🟡 Medium | **FREE** | ACLED data |
| Conflicts | ❌ Not done | 🟡 Medium | **FREE** | ACLED (free for non-commercial) |
| Terror attacks | ❌ Not done | 🟡 Medium | **FREE** | Global Terrorism Database |
| Elections | ❌ Not done | 🔴 Hard | **FREE** | Various sources, manual curation |
| Cyber attacks | ❌ Not done | 🔴 Hard | **PAID** | Limited free sources |
| Infrastructure incidents | ❌ Not done | 🔴 Hard | **FREE** | News scraping/GDELT |
| Power outages | ❌ Not done | 🔴 Hard | **PAID** | PowerOutage.us (US only free) |

**Data Sources**:
| Source | Cost | Data |
|--------|------|------|
| GDELT Project | **FREE** | Global news, 15-min updates |
| ACLED | **FREE** (academic/personal) | Conflicts, protests |
| UCDP | **FREE** | Armed conflicts |
| NewsAPI | **FREE tier** (100 req/day) | Headlines |

**Implementation Effort**: 🟡 Medium-Hard (16-24 hours total)
- GDELT integration: 4-6h
- ACLED integration: 4-6h
- Event markers/clustering: 4h
- Heatmaps: 4h

---

## 4. Infrastructure Layer

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Airports | ❌ Not done | 🟢 Easy | **FREE** | OurAirports.com dataset |
| Seaports | ❌ Not done | 🟢 Easy | **FREE** | World Port Index |
| Railways | ❌ Not done | 🟡 Medium | **FREE** | OpenStreetMap |
| Highways | ❌ Not done | 🟡 Medium | **FREE** | OpenStreetMap |
| Bridges | ❌ Not done | 🔴 Hard | **FREE** | OSM (incomplete) |
| Dams | ❌ Not done | 🟡 Medium | **FREE** | GRanD database |
| Power plants | ❌ Not done | 🟡 Medium | **FREE** | Global Power Plant DB |
| Nuclear plants | ❌ Not done | 🟢 Easy | **FREE** | IAEA PRIS |
| Oil refineries | ❌ Not done | 🟡 Medium | **FREE** | OSM/manual |
| Pipelines | ❌ Not done | 🟡 Medium | **FREE** | Global Energy Monitor |
| Wind farms | ❌ Not done | 🟡 Medium | **FREE** | The Wind Power DB |
| Solar farms | ❌ Not done | 🟡 Medium | **FREE** | Various |
| Data centers | ❌ Not done | 🔴 Hard | **FREE** | Data Center Map |
| Undersea cables | ❌ Not done | 🟢 Easy | **FREE** | TeleGeography |
| Military bases | ❌ Not done | 🟡 Medium | **FREE** | OSM/Wikipedia |
| Radar stations | ❌ Not done | 🔴 Hard | **FREE** | Various OSINT |
| Space launch sites | ❌ Not done | 🟢 Easy | **FREE** | Wikipedia/static |

**Implementation Effort**: 🟡 Medium (24-40 hours total)
- Most data is static GeoJSON
- One-time data collection/conversion
- Rendering is straightforward with existing marker system

---

## 5. Environmental / Natural Events

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Earthquakes | ❌ Stub only | 🟢 Easy | **FREE** | USGS API |
| Volcanoes | ❌ Not done | 🟢 Easy | **FREE** | Smithsonian GVP |
| Wildfires | ❌ Stub only | 🟢 Easy | **FREE** | NASA FIRMS |
| Hurricanes | ❌ Not done | 🟡 Medium | **FREE** | NOAA NHC |
| Storms | ❌ Not done | 🟡 Medium | **FREE** | NOAA |
| Floods | ❌ Not done | 🟡 Medium | **FREE** | Flood Observatory |
| Temperature | ❌ Stub only | 🟡 Medium | **FREE** | Open-Meteo |
| Wind | ❌ Not done | 🟡 Medium | **FREE** | Open-Meteo |
| Ocean currents | ❌ Not done | 🔴 Hard | **FREE** | NOAA OSCAR |
| Sea ice | ❌ Not done | 🟡 Medium | **FREE** | NSIDC |
| Air pollution | ❌ Not done | 🟡 Medium | **FREE** | OpenAQ / WAQI |
| Lightning strikes | ❌ Not done | 🟡 Medium | **FREE/PAID** | Blitzortung (free) |

**Data Sources Summary**:
| Source | Cost | Data |
|--------|------|------|
| USGS | **FREE** | Earthquakes, real-time |
| NASA FIRMS | **FREE** | Active fires, 3h delay |
| Open-Meteo | **FREE** | Weather, unlimited |
| NOAA | **FREE** | Hurricanes, storms |
| OpenAQ | **FREE** | Air quality |

**Implementation Effort**: 🟢 Easy-Medium (16-24 hours)
- USGS/FIRMS already have stubs ready
- Add layer components + API calls

---

## 6. City-Level Intelligence (Advanced)

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Traffic flow | ❌ Not done | 🔴 Hard | **PAID** | TomTom/HERE APIs (freemium) |
| Public transport | ❌ Not done | 🔴 Hard | **FREE** | GTFS feeds (city-specific) |
| CCTV cameras | ❌ Not done | 🔴 Hard | **FREE** | Insecam + public APIs |
| Parking | ❌ Not done | 🔴 Hard | **PAID** | City APIs (variable) |
| Construction sites | ❌ Not done | 🔴 Hard | **FREE** | Permit APIs (city-specific) |
| Population density | ❌ Not done | 🟡 Medium | **FREE** | WorldPop, night lights |
| Cell towers | ❌ Not done | 🟡 Medium | **FREE** | OpenCellID |
| WiFi networks | ❌ Not done | 🔴 Hard | **FREE** | WiGLE (with attribution) |
| Drones | ❌ Not done | 🔴 Very Hard | **PAID** | No public API |
| Delivery vehicles | ❌ Not done | 🔴 Very Hard | **PAID** | No public API |

**Implementation Effort**: 🔴 Hard (40+ hours)
- Most city data requires per-city integration
- Consider starting with 1-2 demo cities

---

## 7. Visual Modes / Shaders

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Normal satellite | ✅ Done | - | **FREE** | Default |
| Night vision | ❌ Not done | 🟡 Medium | **FREE** | Post-processing shader |
| Thermal / FLIR | ❌ Not done | 🟡 Medium | **FREE** | Color remap shader |
| Radar mode | ❌ Not done | 🟡 Medium | **FREE** | Scanline effect |
| Wireframe | ❌ Not done | 🟢 Easy | **FREE** | Cesium built-in |
| Topographic | ❌ Not done | 🟢 Easy | **FREE** | Alternative imagery |
| Political map | ❌ Not done | 🟢 Easy | **FREE** | Alternative imagery |
| Weather radar | ❌ Not done | 🟡 Medium | **FREE** | RainViewer API |
| Anime / cel shading | ❌ Not done | 🔴 Hard | **FREE** | Custom shader |
| CRT military display | ❌ Not done | 🔴 Hard | **FREE** | Custom shader |
| Heatmap mode | ❌ Not done | 🟡 Medium | **FREE** | Cesium heatmap |
| Dark OSINT mode | ❌ Not done | 🟢 Easy | **FREE** | CSS + dark imagery |

**Implementation Effort**: 🟡 Medium (16-32 hours)
- Many shaders are straightforward post-processing
- Cesium supports custom shaders

---

## 8. Timeline Feature

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Time slider | ⚠️ UI Only | 🟡 Medium | **FREE** | UI exists, no functionality |
| Go back 1 hour | ❌ Not done | 🟡 Medium | **FREE** | Requires data caching |
| Go back 1 day | ❌ Not done | 🟡 Medium | **FREE** | Requires historical data |
| Replay aircraft | ❌ Not done | 🟡 Medium | **FREE** | Store trails locally |
| Replay ship movement | ❌ Not done | 🟡 Medium | **FREE** | " |
| Replay conflicts | ❌ Not done | 🟡 Medium | **FREE** | ACLED has dates |
| Replay storms | ❌ Not done | 🟡 Medium | **FREE** | Archive data |
| Replay satellite passes | ❌ Not done | 🟢 Easy | **FREE** | TLE + time = position |

**Implementation Effort**: 🟡 Medium (16-24 hours)
- Timeline UI component already exists
- Need data storage strategy (IndexedDB or Supabase)
- Satellite replay is easiest (purely mathematical)

---

## 9. AI Layer (Future / Advanced)

| Feature | Status | Difficulty | Cost | Notes |
|---------|--------|------------|------|-------|
| Natural language queries | ❌ Not done | 🔴 Hard | **PAID** | OpenAI/Claude API |
| "Show military aircraft over Europe" | ❌ Not done | 🔴 Hard | **PAID** | NLP + spatial query |
| "Show tankers near China" | ❌ Not done | 🔴 Hard | **PAID** | " |
| "Biggest wildfires right now" | ❌ Not done | 🟡 Medium | **PAID** | Simpler query |
| "Satellites over Norway tonight" | ❌ Not done | 🟡 Medium | **PAID/FREE** | Could be rule-based |
| "Detect unusual movement" | ❌ Not done | 🔴 Very Hard | **PAID** | Anomaly detection |

**Cost Estimation**:
| API | Cost | Notes |
|-----|------|-------|
| OpenAI GPT-4 | ~$0.03/query | Good for NLP |
| Claude | ~$0.015/query | Alternative |
| Local LLM | **FREE** | Ollama (requires GPU) |

**Implementation Effort**: 🔴 Hard (40+ hours)
- Basic query parsing: 8-16h
- Spatial intelligence: 16-24h
- Anomaly detection: 24+ hours

---

## 🆓 Completely FREE Data Sources Summary

| Category | Source | API | Rate Limit |
|----------|--------|-----|------------|
| Aircraft | OpenSky Network | REST | 400 req/day (anon), 4000 (auth) |
| Ships | AISHub | TCP stream | Unlimited (contribute data) |
| Satellites | CelesTrak | HTTP/TLE | Unlimited |
| Earthquakes | USGS | REST | Unlimited |
| Wildfires | NASA FIRMS | REST | Unlimited |
| Weather | Open-Meteo | REST | 10,000 req/day |
| News | GDELT | REST | Unlimited |
| Conflicts | ACLED | REST | Free for non-commercial |
| Air Quality | OpenAQ | REST | Unlimited |
| Infrastructure | Various static | - | One-time download |

---

## 📋 Recommended Implementation Order

### Phase 1: Quick Wins (Low effort, high impact) — 1-2 weeks
1. ✅ **Earthquakes** - USGS API ready, stub exists
2. ✅ **Wildfires** - NASA FIRMS ready, stub exists  
3. ✅ **Satellites** - satellite.js ready, CelesTrak TLE
4. ✅ **Weather overlay** - Open-Meteo, simple tiles

**Estimated Time**: 16-24 hours  
**Cost**: **$0**

### Phase 2: Movement Layers — 2-3 weeks
5. **Ships** - AISHub integration
6. **Military aircraft detection** - Callsign database

**Estimated Time**: 16-24 hours  
**Cost**: **$0**

### Phase 3: OSINT Layers — 2-3 weeks
7. **News events** - GDELT
8. **Conflicts** - ACLED
9. **Heatmaps & clustering**

**Estimated Time**: 24-32 hours  
**Cost**: **$0**

### Phase 4: Infrastructure — 2-4 weeks
10. **Static infrastructure** (airports, ports, power plants, cables)
11. Data collection & GeoJSON conversion

**Estimated Time**: 24-40 hours  
**Cost**: **$0**

### Phase 5: Visual Polish — 1-2 weeks
12. **Visual modes** (dark, night vision, wireframe)
13. **Timeline functionality**

**Estimated Time**: 16-24 hours  
**Cost**: **$0**

### Phase 6: Advanced (Optional) — 4+ weeks
14. **City-level data** (per-city basis)
15. **AI query layer** (requires API budget)
16. **Anomaly detection**

**Estimated Time**: 60+ hours  
**Cost**: **$10-50/month** (AI APIs)

---

## 💰 Total Cost Analysis

### Hosting & Infrastructure
| Service | Cost | Notes |
|---------|------|-------|
| Vercel | **FREE** | 100GB bandwidth |
| Supabase | **FREE** | 500MB, 50K requests |
| Cesium Ion | **FREE** | 5M tiles/month |
| Domain (optional) | ~$12/year | Optional |

### Data Sources
| Source | Cost | Notes |
|---------|------|-------|
| All listed APIs | **FREE** | Within rate limits |

### AI Features (Optional)
| Feature | Cost |
|---------|------|
| OpenAI GPT-4 | ~$10-30/month depending on usage |
| Alternative: Local LLM | **FREE** (needs good hardware) |

### **TOTAL MONTHLY COST**
- **Without AI**: **$0/month** ✅
- **With basic AI**: **$10-30/month**
- **Domain (one-time yearly)**: ~$12/year

---

## 🎯 Final Assessment

| Aspect | Rating | Notes |
|--------|--------|-------|
| **Technical Feasibility** | ⭐⭐⭐⭐⭐ | All features are achievable |
| **Cost** | ⭐⭐⭐⭐⭐ | 95% FREE |
| **Time to Complete** | ⭐⭐⭐ | 200-300 hours total |
| **Complexity** | ⭐⭐⭐ | Moderate, good architecture exists |

### Difficulty Breakdown
- 🟢 **Easy** (1-4 hours): ~30% of features
- 🟡 **Medium** (4-16 hours): ~50% of features  
- 🔴 **Hard** (16+ hours): ~20% of features

### What's Already Done Well
1. ✅ CesiumJS globe with excellent performance
2. ✅ Aircraft tracking fully functional
3. ✅ Clean component architecture
4. ✅ State management (Zustand)
5. ✅ API proxy pattern for security
6. ✅ Stub routes ready for expansion
7. ✅ UI components (sidebar, info panel, search)

### Main Gaps
1. ❌ Most data layers are stubs
2. ❌ Timeline not functional
3. ❌ No visual modes/shaders
4. ❌ No AI integration
5. ❌ No infrastructure data

---

**Conclusion**: This project has an excellent foundation. The architecture supports all planned features, and nearly everything can be implemented for **FREE** using public APIs and open data sources. The main investment is **time**, not money.
