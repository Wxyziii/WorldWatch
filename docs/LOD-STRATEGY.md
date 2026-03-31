# Level of Detail (LOD) Strategy

## Overview

The LOD (Level of Detail) strategy controls which infrastructure elements are visible at different zoom levels to maintain performance and visual clarity. This prevents overcrowding at global zoom levels while providing rich detail when zoomed in.

---

## Zoom Level Reference

| Zoom | Scale | Description | Viewport Size |
|------|-------|-------------|---------------|
| 0-2  | Global | Entire Earth visible | ~40,000 km |
| 3-4  | Continental | Continents visible | ~10,000 km |
| 5-7  | Country | Countries/regions | ~1,000 km |
| 8-10 | Regional | States/provinces | ~100 km |
| 11-13 | City | Metropolitan areas | ~10 km |
| 14-16 | District | Neighborhoods | ~1 km |
| 17-20 | Street | Individual streets | ~100 m |

---

## LOD Rules by Infrastructure Type

### Airports

```typescript
const AIRPORT_LOD = {
  // Size-based visibility
  MAJOR: {
    minZoom: 0,     // Always visible (JFK, LAX, LHR, NRT, etc.)
    icon: 'airport-major',
    iconSize: [32, 32],
    label: true
  },
  REGIONAL: {
    minZoom: 6,     // Show when zoomed to country level
    icon: 'airport-regional',
    iconSize: [24, 24],
    label: true
  },
  SMALL: {
    minZoom: 9,     // Show when zoomed to state/regional level
    icon: 'airport-small',
    iconSize: [16, 16],
    label: false    // No labels to reduce clutter
  },
  HELIPORT: {
    minZoom: 13,    // Only show when very zoomed in
    icon: 'heliport',
    iconSize: [12, 12],
    label: false
  }
};
```

**Query example**:
```sql
-- Get airports based on zoom level
SELECT * FROM airports
WHERE 
  location && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
  AND (
    -- Always show major airports
    size = 'major'
    -- Show regional if zoom >= 6
    OR (size = 'regional' AND $zoom >= 6)
    -- Show small if zoom >= 9
    OR (size = 'small' AND $zoom >= 9)
  )
LIMIT 500;
```

---

### Seaports

```typescript
const SEAPORT_LOD = {
  MAJOR: {
    minZoom: 0,     // Global ports (Shanghai, Singapore, Rotterdam)
    icon: 'port-major',
    iconSize: [28, 28],
    label: true
  },
  MEDIUM: {
    minZoom: 6,     // Regional ports
    icon: 'port-medium',
    iconSize: [20, 20],
    label: true
  },
  SMALL: {
    minZoom: 10,    // Local harbors
    icon: 'port-small',
    iconSize: [14, 14],
    label: false
  },
  MARINA: {
    minZoom: 14,    // Recreational marinas
    icon: 'marina',
    iconSize: [10, 10],
    label: false
  }
};
```

---

### Power Plants

```typescript
const POWER_PLANT_LOD = {
  NUCLEAR: {
    minZoom: 5,     // Always prioritize nuclear plants
    minCapacity: 0,
    icon: 'nuclear',
    iconSize: [24, 24],
    color: '#FF6B6B'
  },
  LARGE: {
    minZoom: 7,     // > 1000 MW
    minCapacity: 1000,
    icon: 'power-large',
    iconSize: [20, 20],
    color: '#FFB347'
  },
  MEDIUM: {
    minZoom: 9,     // 100-1000 MW
    minCapacity: 100,
    icon: 'power-medium',
    iconSize: [16, 16],
    color: '#77DD77'
  },
  SMALL: {
    minZoom: 12,    // < 100 MW
    minCapacity: 0,
    icon: 'power-small',
    iconSize: [12, 12],
    color: '#AEC6CF'
  }
};
```

**Query example**:
```sql
-- Power plants with capacity-based LOD
SELECT * FROM power_plants
WHERE 
  location && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
  AND (
    -- Nuclear always shown from zoom 5
    (type = 'nuclear' AND $zoom >= 5)
    -- Large plants (>1000 MW) from zoom 7
    OR (capacity > 1000 AND $zoom >= 7)
    -- Medium plants (100-1000 MW) from zoom 9
    OR (capacity BETWEEN 100 AND 1000 AND $zoom >= 9)
    -- Small plants (<100 MW) from zoom 12
    OR (capacity < 100 AND $zoom >= 12)
  )
LIMIT 300;
```

---

### Railways

```typescript
const RAILWAY_LOD = {
  HIGH_SPEED: {
    minZoom: 5,     // High-speed rail (TGV, Shinkansen, ICE)
    icon: null,     // Rendered as line
    lineWidth: 3,
    color: '#FF4444'
  },
  MAJOR_RAIL: {
    minZoom: 7,     // Main rail lines
    lineWidth: 2,
    color: '#666666'
  },
  REGIONAL_RAIL: {
    minZoom: 9,     // Regional lines
    lineWidth: 1.5,
    color: '#888888'
  },
  SUBWAY: {
    minZoom: 11,    // Metro/subway systems
    lineWidth: 2,
    color: '#3366CC'
  },
  LIGHT_RAIL: {
    minZoom: 13,    // Trams, light rail
    lineWidth: 1,
    color: '#AA66CC'
  }
};
```

---

### Undersea Cables

```typescript
const CABLE_LOD = {
  ALL_ACTIVE: {
    minZoom: 4,     // Show all cables from zoom 4
    lineWidth: 2,
    animated: true, // Animated flow effect
    opacity: 0.8
  },
  MAJOR_ONLY: {
    minZoom: 2,     // Only major trans-oceanic cables
    minLength: 5000, // > 5000 km
    lineWidth: 3,
    animated: true,
    opacity: 1.0
  }
};
```

**Query example**:
```sql
-- Cables with length-based LOD
SELECT * FROM undersea_cables
WHERE 
  is_active = true
  AND geometry && ST_MakeEnvelope($minLon, $minLat, $maxLon, $maxLat, 4326)
  AND (
    -- Major cables always shown from zoom 2
    (length > 5000 AND $zoom >= 2)
    -- All cables from zoom 4
    OR $zoom >= 4
  )
LIMIT 200;
```

---

### Data Centers

```typescript
const DATA_CENTER_LOD = {
  HYPERSCALE: {
    minZoom: 6,     // Google, AWS, Microsoft mega-centers
    icon: 'datacenter-hyperscale',
    iconSize: [28, 28],
    label: true
  },
  LARGE: {
    minZoom: 8,     // Tier 3-4 large facilities
    icon: 'datacenter-large',
    iconSize: [20, 20],
    label: true
  },
  MEDIUM: {
    minZoom: 11,    // Regional data centers
    icon: 'datacenter-medium',
    iconSize: [16, 16],
    label: false
  },
  SMALL: {
    minZoom: 14,    // Colocation facilities
    icon: 'datacenter-small',
    iconSize: [12, 12],
    label: false
  }
};
```

---

### Buildings (3D)

```typescript
const BUILDING_LOD = {
  LANDMARKS: {
    minZoom: 10,    // Famous buildings (Burj Khalifa, Empire State)
    minHeight: 300, // > 300m tall
    render3D: true,
    showTextures: true
  },
  SKYSCRAPERS: {
    minZoom: 13,    // Tall buildings (> 150m)
    minHeight: 150,
    render3D: true,
    showTextures: false
  },
  HIGH_RISE: {
    minZoom: 14,    // Mid-rise (> 50m)
    minHeight: 50,
    render3D: true,
    showTextures: false
  },
  ALL_BUILDINGS: {
    minZoom: 16,    // All buildings
    minHeight: 0,
    render3D: true,
    showTextures: false
  }
};
```

---

## Implementation Strategy

### Client-Side Filtering

```typescript
interface LODConfig {
  layer: string;
  minZoom: number;
  maxResults: number;
  filters: Record<string, any>;
}

function getLODConfig(layer: string, zoom: number): LODConfig {
  switch (layer) {
    case 'airports':
      if (zoom >= 9) {
        return { 
          layer: 'airports', 
          minZoom: 9, 
          maxResults: 1000,
          filters: { size: ['major', 'regional', 'small'] }
        };
      } else if (zoom >= 6) {
        return { 
          layer: 'airports', 
          minZoom: 6, 
          maxResults: 500,
          filters: { size: ['major', 'regional'] }
        };
      } else {
        return { 
          layer: 'airports', 
          minZoom: 0, 
          maxResults: 100,
          filters: { size: ['major'] }
        };
      }
    
    case 'power_plants':
      if (zoom >= 12) {
        return {
          layer: 'power_plants',
          minZoom: 12,
          maxResults: 1000,
          filters: { minCapacity: 0 }
        };
      } else if (zoom >= 9) {
        return {
          layer: 'power_plants',
          minZoom: 9,
          maxResults: 500,
          filters: { minCapacity: 100 }
        };
      } else if (zoom >= 7) {
        return {
          layer: 'power_plants',
          minZoom: 7,
          maxResults: 200,
          filters: { minCapacity: 1000 }
        };
      } else {
        return {
          layer: 'power_plants',
          minZoom: 5,
          maxResults: 50,
          filters: { type: 'nuclear' }
        };
      }
    
    // ... other layers
    
    default:
      return { layer, minZoom: 0, maxResults: 100, filters: {} };
  }
}
```

---

### Server-Side Query Generation

```typescript
function buildInfrastructureQuery(
  layer: string,
  bounds: BoundingBox,
  zoom: number
): { query: string; params: any[] } {
  const lodConfig = getLODConfig(layer, zoom);
  
  let whereClause = 'WHERE location && ST_MakeEnvelope($1, $2, $3, $4, 4326)';
  const params = [bounds.minLon, bounds.minLat, bounds.maxLon, bounds.maxLat, zoom];
  
  // Add LOD-specific filters
  if (layer === 'airports') {
    whereClause += ` AND (
      size = 'major'
      ${zoom >= 6 ? "OR size = 'regional'" : ''}
      ${zoom >= 9 ? "OR size = 'small'" : ''}
    )`;
  } else if (layer === 'power_plants') {
    whereClause += ` AND (
      ${zoom >= 5 ? "type = 'nuclear' OR" : ''}
      ${zoom >= 7 ? "capacity > 1000 OR" : ''}
      ${zoom >= 9 ? "capacity > 100 OR" : ''}
      ${zoom >= 12 ? "capacity >= 0" : 'FALSE'}
    )`;
  }
  
  const query = `
    SELECT * FROM ${layer}
    ${whereClause}
    LIMIT ${lodConfig.maxResults}
  `;
  
  return { query, params };
}
```

---

## Performance Optimization

### Result Limiting

Always limit results to prevent overwhelming the client:

| Zoom Level | Max Results |
|------------|-------------|
| 0-4        | 100         |
| 5-7        | 300         |
| 8-10       | 500         |
| 11-13      | 1000        |
| 14+        | 2000        |

### Viewport Culling

Don't query infrastructure outside the viewport:

```typescript
function getViewportBounds(camera: Camera): BoundingBox {
  const canvas = camera.canvas;
  const topLeft = camera.pickEllipsoid(new Cartesian2(0, 0));
  const topRight = camera.pickEllipsoid(new Cartesian2(canvas.width, 0));
  const bottomLeft = camera.pickEllipsoid(new Cartesian2(0, canvas.height));
  const bottomRight = camera.pickEllipsoid(new Cartesian2(canvas.width, canvas.height));
  
  // Convert to lat/lon and calculate bounds
  // ... conversion logic
  
  return { minLon, minLat, maxLon, maxLat };
}
```

---

## Testing LOD Rules

### Test Cases

```typescript
describe('LOD Strategy', () => {
  test('Major airports visible at zoom 0', () => {
    const config = getLODConfig('airports', 0);
    expect(config.filters.size).toContain('major');
    expect(config.filters.size).not.toContain('regional');
  });
  
  test('Regional airports visible at zoom 6', () => {
    const config = getLODConfig('airports', 6);
    expect(config.filters.size).toContain('regional');
  });
  
  test('Nuclear plants visible at zoom 5', () => {
    const config = getLODConfig('power_plants', 5);
    expect(config.filters.type).toBe('nuclear');
  });
  
  test('All power plants visible at zoom 12', () => {
    const config = getLODConfig('power_plants', 12);
    expect(config.filters.minCapacity).toBe(0);
  });
});
```

---

## Visual Reference

```
Zoom 0-2 (Global)
  └─ Major airports (50-100 points)
  └─ Major seaports (30-50 points)
  └─ Trans-oceanic cables (20-30 lines)

Zoom 3-5 (Continental)
  └─ Major + Regional airports (200-300 points)
  └─ Major + Medium seaports (100-150 points)
  └─ Nuclear power plants (50-100 points)
  └─ All undersea cables (100-200 lines)

Zoom 6-8 (Country)
  └─ All airport sizes (500-1000 points)
  └─ All seaport sizes (300-500 points)
  └─ Large power plants (200-400 points)
  └─ Major railways (100-200 lines)
  └─ Hyperscale data centers (20-50 points)

Zoom 9-12 (Regional/City)
  └─ All airports (1000-2000 points)
  └─ Medium power plants (500-1000 points)
  └─ All railways (500-1000 lines)
  └─ All data centers (100-300 points)

Zoom 13+ (District/Street)
  └─ All infrastructure types
  └─ 3D buildings (1000-5000 polygons)
  └─ Heliports, small facilities
```

---

## Summary

**Key Principles**:
1. **Progressive disclosure** - Show more detail as user zooms in
2. **Importance-based** - Always show critical infrastructure (major airports, nuclear plants)
3. **Performance-first** - Limit results to prevent rendering bottlenecks
4. **Context-aware** - Adjust based on viewport size and zoom level
5. **User-focused** - Maintain visual clarity at all zoom levels
