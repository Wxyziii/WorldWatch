# Satellite Categories and Filtering Design

## Overview

With thousands of satellites in orbit, organizing and filtering them is essential for usability. This document defines satellite categories, data sources, and filtering strategies.

---

## Satellite Categories

### Primary Categories

```
┌─────────────────────────────────────────────────────────────────┐
│                     SATELLITE CATEGORIES                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🛰️ SPACE STATIONS                                              │
│     └── ISS, Tiangong, Mir (historical)                        │
│                                                                  │
│  🌐 COMMUNICATION                                                │
│     ├── Starlink (SpaceX)                                       │
│     ├── OneWeb                                                   │
│     ├── Iridium                                                  │
│     └── Geostationary (SES, Intelsat)                          │
│                                                                  │
│  📍 NAVIGATION                                                   │
│     ├── GPS (USA)                                               │
│     ├── GLONASS (Russia)                                        │
│     ├── Galileo (EU)                                            │
│     └── BeiDou (China)                                          │
│                                                                  │
│  🌤️ WEATHER                                                      │
│     ├── NOAA (USA)                                              │
│     ├── GOES (USA geostationary)                                │
│     ├── Meteosat (EU)                                           │
│     └── Himawari (Japan)                                        │
│                                                                  │
│  🔬 SCIENCE                                                      │
│     ├── Hubble Space Telescope                                  │
│     ├── James Webb (L2, special handling)                       │
│     ├── Earth observation                                       │
│     └── Research missions                                       │
│                                                                  │
│  🛡️ MILITARY/GOVERNMENT                                         │
│     ├── Reconnaissance                                          │
│     └── Early warning                                           │
│                                                                  │
│  🚀 DEBRIS & INACTIVE                                            │
│     ├── Rocket bodies                                           │
│     └── Defunct satellites                                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## CelesTrak Data Sources

### Available TLE Groups

CelesTrak provides TLE data in organized groups:

| Group Name | URL Endpoint | Count | Description |
|------------|--------------|-------|-------------|
| `stations` | `GROUP=stations` | ~15 | ISS, Tiangong, crewed stations |
| `visual` | `GROUP=visual` | ~200 | Brightest satellites |
| `active` | `GROUP=active` | ~6000 | All active satellites |
| `starlink` | `GROUP=starlink` | ~5000+ | Starlink constellation |
| `oneweb` | `GROUP=oneweb` | ~600+ | OneWeb constellation |
| `gps-ops` | `GROUP=gps-ops` | ~31 | Operational GPS |
| `glo-ops` | `GROUP=glo-ops` | ~24 | Operational GLONASS |
| `galileo` | `GROUP=galileo` | ~28 | Galileo constellation |
| `beidou` | `GROUP=beidou` | ~50 | BeiDou constellation |
| `weather` | `GROUP=weather` | ~50 | Weather satellites |
| `noaa` | `GROUP=noaa` | ~20 | NOAA satellites |
| `goes` | `GROUP=goes` | ~5 | GOES geostationary |
| `resource` | `GROUP=resource` | ~50 | Earth resources |
| `science` | `GROUP=science` | ~100 | Science missions |
| `geo` | `GROUP=geo` | ~500 | Geostationary objects |
| `iridium` | `GROUP=iridium` | ~75 | Iridium constellation |

### Fetch URL Pattern

```
https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=tle
```

Example:
```
https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle
```

---

## Data Loading Strategy

### Tiered Loading

```
TIER 1 (Immediate - Application Start):
  ├── stations (ISS, Tiangong)
  ├── visual (bright satellites)
  └── ~200 satellites total
  
TIER 2 (After 2 seconds - Background):
  ├── gps-ops
  ├── glo-ops
  ├── galileo
  ├── weather
  └── ~150 satellites total

TIER 3 (On Demand - User Selection):
  ├── starlink (sampled)
  ├── science
  ├── geo
  └── Variable count

TIER 4 (Never Auto-Load):
  ├── Full starlink (too many)
  ├── Debris
  └── Full active catalog
```

### Implementation

```javascript
async function loadSatelliteData() {
    // Tier 1 - Must load immediately
    const tier1 = await Promise.all([
        fetchTLE('stations'),
        fetchTLE('visual')
    ]);
    processTLEs(tier1.flat());
    displaySatellites();
    
    // Tier 2 - Background load
    setTimeout(async () => {
        const tier2 = await Promise.all([
            fetchTLE('gps-ops'),
            fetchTLE('glo-ops'),
            fetchTLE('galileo'),
            fetchTLE('weather')
        ]);
        processTLEs(tier2.flat());
    }, 2000);
}

// Tier 3 - On-demand loading
async function loadCategory(category) {
    if (loadedCategories.has(category)) return;
    
    const tles = await fetchTLE(category);
    processTLEs(tles);
    loadedCategories.add(category);
}
```

---

## Satellite Metadata

### Data Structure

```javascript
const satellite = {
    // From TLE
    noradId: 25544,
    name: 'ISS (ZARYA)',
    line1: '1 25544U 98067A...',
    line2: '2 25544 51.6416...',
    
    // Derived from TLE
    epochDate: new Date('2023-01-01T12:00:00Z'),
    inclination: 51.6416,
    period: 92.68,  // minutes
    altitude: 420,  // km (approx)
    
    // Metadata (from mapping or database)
    category: 'space-station',
    operator: 'NASA/Roscosmos',
    country: 'International',
    launchDate: '1998-11-20',
    mass: 420000,  // kg
    
    // Display
    icon: 'iss.png',
    color: '#00ff00',
    featured: true,
    
    // Runtime
    satrec: null,  // SGP4 initialized record
    entity: null,  // Cesium entity
    visible: true
};
```

### Notable Satellites Database

```javascript
const notableSatellites = {
    25544: {
        nickname: 'ISS',
        fullName: 'International Space Station',
        description: 'Largest crewed space station',
        wikiUrl: 'https://en.wikipedia.org/wiki/International_Space_Station',
        icon: 'icons/iss.png',
        featured: true
    },
    20580: {
        nickname: 'Hubble',
        fullName: 'Hubble Space Telescope',
        description: 'Iconic space telescope launched in 1990',
        wikiUrl: 'https://en.wikipedia.org/wiki/Hubble_Space_Telescope',
        icon: 'icons/hubble.png',
        featured: true
    },
    // ... more notable satellites
};
```

---

## Filtering System

### Filter Types

```
┌─────────────────────────────────────────────────────────┐
│                    FILTER PANEL                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  BY CATEGORY:                                           │
│  ☑ Space Stations                                       │
│  ☑ Communication                                        │
│  ☑ Navigation                                           │
│  ☑ Weather                                              │
│  ☐ Science                                              │
│  ☐ Military                                             │
│  ☐ Debris                                               │
│                                                         │
│  BY OPERATOR:                                           │
│  ☑ NASA                                                 │
│  ☑ SpaceX                                               │
│  ☑ ESA                                                  │
│  ☐ Roscosmos                                            │
│  ☐ CNSA                                                 │
│                                                         │
│  BY ORBIT:                                              │
│  ☑ LEO (Low Earth Orbit)                               │
│  ☑ MEO (Medium Earth Orbit)                            │
│  ☐ GEO (Geostationary)                                 │
│  ☐ HEO (Highly Elliptical)                             │
│                                                         │
│  BY STATUS:                                             │
│  ☑ Active Only                                          │
│  ☐ Include Debris                                       │
│                                                         │
│  SEARCH: [_____________________] 🔍                     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Filter Implementation

```javascript
const filterState = {
    categories: new Set(['space-station', 'communication', 'navigation', 'weather']),
    operators: new Set(['NASA', 'SpaceX', 'ESA']),
    orbitTypes: new Set(['LEO', 'MEO']),
    activeOnly: true,
    searchQuery: ''
};

function filterSatellites(satellites, filters) {
    return satellites.filter(sat => {
        // Category filter
        if (!filters.categories.has(sat.category)) return false;
        
        // Operator filter
        if (filters.operators.size > 0 && !filters.operators.has(sat.operator)) return false;
        
        // Orbit type filter
        const orbitType = getOrbitType(sat);
        if (!filters.orbitTypes.has(orbitType)) return false;
        
        // Active only filter
        if (filters.activeOnly && !sat.active) return false;
        
        // Search query
        if (filters.searchQuery) {
            const query = filters.searchQuery.toLowerCase();
            const matchName = sat.name.toLowerCase().includes(query);
            const matchId = sat.noradId.toString().includes(query);
            if (!matchName && !matchId) return false;
        }
        
        return true;
    });
}

function getOrbitType(satellite) {
    const period = satellite.period;  // minutes
    
    if (period < 128) return 'LEO';        // < ~2000 km
    if (period < 720) return 'MEO';        // < ~20000 km
    if (period > 1400 && period < 1500) return 'GEO';  // ~35786 km
    if (satellite.eccentricity > 0.5) return 'HEO';
    return 'OTHER';
}
```

---

## Constellation Management

### Starlink Handling

With 5000+ satellites, special handling is required:

```javascript
const starlinkConfig = {
    enabled: false,          // Off by default
    maxDisplayed: 200,       // Maximum to show
    samplingMethod: 'random' // 'random', 'orbital-plane', 'altitude'
};

function loadStarlink() {
    const allStarlink = await fetchTLE('starlink');
    
    // Sample to manageable number
    const sampled = sampleSatellites(allStarlink, starlinkConfig.maxDisplayed);
    
    processTLEs(sampled);
}

function sampleSatellites(satellites, count) {
    if (satellites.length <= count) return satellites;
    
    // Random sampling
    const shuffled = [...satellites].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
}

// Alternative: Sample by orbital plane
function sampleByOrbitalPlane(satellites, count) {
    // Group by inclination/RAAN
    const planes = groupByOrbitalPlane(satellites);
    
    // Take equal samples from each plane
    const perPlane = Math.ceil(count / planes.length);
    
    return planes.flatMap(plane => 
        plane.slice(0, perPlane)
    ).slice(0, count);
}
```

### GPS Constellation

GPS is a well-defined constellation:

```javascript
const gpsConfig = {
    displayAll: true,  // Only ~31 satellites
    showOrbitalPlanes: true,
    highlightOperational: true
};

// GPS orbital planes visualization
const gpsPlanes = [
    { name: 'Plane A', raan: 0 },
    { name: 'Plane B', raan: 60 },
    { name: 'Plane C', raan: 120 },
    { name: 'Plane D', raan: 180 },
    { name: 'Plane E', raan: 240 },
    { name: 'Plane F', raan: 300 }
];
```

---

## Featured Satellites

### Always Visible

Some satellites should always be visible regardless of filters:

```javascript
const featuredSatellites = [
    25544,  // ISS
    20580,  // Hubble
    48274,  // Tiangong
    43013,  // Starman/Tesla Roadster
    // ... add more
];

function applyFilters(satellites, filters) {
    const filtered = filterSatellites(satellites, filters);
    
    // Always include featured satellites
    const featured = satellites.filter(sat => 
        featuredSatellites.includes(sat.noradId)
    );
    
    // Merge without duplicates
    const noradIds = new Set(filtered.map(s => s.noradId));
    featured.forEach(sat => {
        if (!noradIds.has(sat.noradId)) {
            filtered.push(sat);
        }
    });
    
    return filtered;
}
```

### Quick Access Panel

```
┌─────────────────────────────────────────────────────────┐
│                  FEATURED SATELLITES                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  🛰️ ISS        [Track] [Info]     Alt: 420 km          │
│  🔭 Hubble     [Track] [Info]     Alt: 540 km          │
│  🚀 Tiangong   [Track] [Info]     Alt: 390 km          │
│  📡 GPS III-01 [Track] [Info]     Alt: 20,200 km       │
│                                                         │
│  + Add Custom Satellite (NORAD ID)                      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Performance Guidelines

### Maximum Satellite Counts

| Scenario | Max Satellites | Notes |
|----------|----------------|-------|
| Mobile | 100-200 | Battery/CPU constraints |
| Desktop | 500-1000 | Smooth 60 FPS |
| High-end | 1000-2000 | With LOD |
| Unlimited | N/A | Use Web Worker |

### Category Limits

```javascript
const categoryLimits = {
    'space-station': Infinity,  // Always show all (~15)
    'visual': 200,
    'gps-ops': Infinity,        // Always show all (~31)
    'glo-ops': Infinity,        // Always show all (~24)
    'galileo': Infinity,        // Always show all (~28)
    'weather': 50,
    'starlink': 200,            // Sample from 5000+
    'geo': 100,
    'science': 50
};

function enforceLimit(satellites, category) {
    const limit = categoryLimits[category] || 100;
    if (satellites.length > limit) {
        return sampleSatellites(satellites, limit);
    }
    return satellites;
}
```

---

## User Interface Categories

### Simplified User-Facing Categories

```javascript
const userCategories = [
    {
        id: 'stations',
        label: 'Space Stations',
        icon: '🛰️',
        sources: ['stations'],
        defaultEnabled: true
    },
    {
        id: 'internet',
        label: 'Internet Satellites',
        icon: '🌐',
        sources: ['starlink', 'oneweb'],
        defaultEnabled: false,
        warning: 'Large dataset - may impact performance'
    },
    {
        id: 'navigation',
        label: 'Navigation (GPS, etc.)',
        icon: '📍',
        sources: ['gps-ops', 'glo-ops', 'galileo', 'beidou'],
        defaultEnabled: true
    },
    {
        id: 'weather',
        label: 'Weather Satellites',
        icon: '🌤️',
        sources: ['weather', 'noaa', 'goes'],
        defaultEnabled: true
    },
    {
        id: 'science',
        label: 'Science Missions',
        icon: '🔬',
        sources: ['science'],
        defaultEnabled: false
    }
];
```

---

## Search Functionality

### Search Implementation

```javascript
function searchSatellites(query, satellites) {
    if (!query || query.length < 2) return [];
    
    const normalizedQuery = query.toLowerCase().trim();
    
    return satellites.filter(sat => {
        // Search by name
        if (sat.name.toLowerCase().includes(normalizedQuery)) return true;
        
        // Search by NORAD ID
        if (sat.noradId.toString().includes(normalizedQuery)) return true;
        
        // Search by international designator
        if (sat.intlDes && sat.intlDes.toLowerCase().includes(normalizedQuery)) return true;
        
        return false;
    }).slice(0, 50);  // Limit results
}
```

### Fuzzy Search (Optional)

```javascript
function fuzzySearch(query, satellites) {
    // Use Fuse.js or similar library for fuzzy matching
    const fuse = new Fuse(satellites, {
        keys: ['name', 'noradId', 'operator'],
        threshold: 0.3
    });
    
    return fuse.search(query).map(result => result.item);
}
```

---

## Summary

### Default Configuration

```javascript
const defaultCategoryConfig = {
    enabled: {
        'stations': true,
        'visual': true,
        'gps-ops': true,
        'glo-ops': false,
        'galileo': false,
        'weather': true,
        'starlink': false,  // Too many
        'science': false
    },
    limits: {
        'starlink': 200,
        'geo': 100,
        default: 500
    },
    featured: [25544, 20580, 48274]
};
```

### Implementation Checklist

- [ ] Category-based data loading
- [ ] Tiered loading strategy
- [ ] Starlink sampling (not all 5000+)
- [ ] Filter UI panel
- [ ] Search functionality
- [ ] Featured satellites always visible
- [ ] Performance limits enforced
- [ ] User preferences saved
