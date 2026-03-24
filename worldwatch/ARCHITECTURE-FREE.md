# WorldWatch - 100% Free Architecture

> **Vercel + Supabase + Client-Side Polling = $0/month**  
> Personal project - optimized for single user

---

## 🎯 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        YOUR BROWSER                             │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Next.js App                           │   │
│  │  ┌─────────┐  ┌──────────┐  ┌─────────────────────────┐ │   │
│  │  │ CesiumJS│  │  Zustand │  │   Data Fetching Hooks   │ │   │
│  │  │  Globe  │  │  Stores  │  │   (Auto-refresh 30s)    │ │   │
│  │  └─────────┘  └──────────┘  └───────────┬─────────────┘ │   │
│  └─────────────────────────────────────────┼───────────────┘   │
└────────────────────────────────────────────┼───────────────────┘
                                             │
              ┌──────────────────────────────┼──────────────────────────┐
              │                              │                          │
              ▼                              ▼                          ▼
┌──────────────────────┐    ┌──────────────────────┐    ┌──────────────────────┐
│   VERCEL (Free)      │    │   SUPABASE (Free)    │    │   EXTERNAL APIs      │
│   Hosting + API      │    │   User Data Only     │    │   (Direct Fetch)     │
├──────────────────────┤    ├──────────────────────┤    ├──────────────────────┤
│ • Static hosting     │    │ • User settings      │    │ • OpenSky (Aircraft) │
│ • API proxy routes   │    │ • Saved views        │    │ • USGS (Earthquakes) │
│   (hide API keys)    │    │ • Auth (optional)    │    │ • NASA FIRMS (Fires) │
│ • Edge caching       │    │ • Bookmarks          │    │ • CelesTrak (Sats)   │
└──────────────────────┘    └──────────────────────┘    │ • GDELT (News)       │
                                                        └──────────────────────┘
```

---

## 🆓 Services Used

| Service | Free Tier | Used For |
|---------|-----------|----------|
| **Vercel** | 100GB bandwidth | Frontend hosting, API proxy |
| **Supabase** | 500MB DB, Auth | User settings, saved views |

That's it! No workers, no cron, no Redis. **Pure simplicity.**

---

## 📊 Data Update Strategy

| Data | Method | Refresh Rate | API |
|------|--------|--------------|-----|
| **Aircraft** | Client polling | 30 sec | OpenSky |
| **Ships** | Client polling | 60 sec | AIS (free tier) |
| **Earthquakes** | Client polling | 60 sec | USGS |
| **Wildfires** | Client polling | 5 min | NASA FIRMS |
| **Weather** | Client polling | 5 min | Open-Meteo |
| **News** | Client polling | 5 min | GDELT |
| **Satellites** | Client-side calc | 60 fps | TLE (load once) |
| **Conflicts** | Client polling | 15 min | ACLED |
| **Infrastructure** | Load once | On mount | Static/OSM |

### How It Works

1. **Page Load**: Fetch all data layers
2. **Auto-Refresh**: `setInterval` refreshes each layer at its rate
3. **Manual Refresh**: Button to force-refresh any layer
4. **Satellites**: TLE data loaded once, positions calculated in browser at 60fps

---

## 📁 Project Structure (Simplified)

```
worldwatch/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Main globe page
│   │   ├── layout.tsx               # Root layout
│   │   └── api/                     # API proxy routes (hide keys)
│   │       ├── aircraft/route.ts
│   │       ├── weather/route.ts
│   │       └── news/route.ts
│   │
│   ├── components/
│   │   ├── Globe/
│   │   │   ├── Globe.tsx            # CesiumJS wrapper
│   │   │   ├── GlobeControls.tsx    # Camera controls
│   │   │   └── GlobeProvider.tsx    # Cesium context
│   │   │
│   │   ├── Layers/
│   │   │   ├── AircraftLayer.tsx
│   │   │   ├── ShipLayer.tsx
│   │   │   ├── SatelliteLayer.tsx
│   │   │   ├── EarthquakeLayer.tsx
│   │   │   ├── WildfireLayer.tsx
│   │   │   ├── WeatherLayer.tsx
│   │   │   └── NewsLayer.tsx
│   │   │
│   │   └── UI/
│   │       ├── Sidebar.tsx
│   │       ├── LayerPanel.tsx
│   │       ├── SearchBar.tsx
│   │       ├── InfoPanel.tsx
│   │       └── RefreshButton.tsx
│   │
│   ├── hooks/
│   │   ├── useAircraft.ts           # Fetch + auto-refresh
│   │   ├── useShips.ts
│   │   ├── useEarthquakes.ts
│   │   ├── useSatellites.ts
│   │   ├── useWildfires.ts
│   │   ├── useWeather.ts
│   │   └── useDataRefresh.ts        # Central refresh manager
│   │
│   ├── stores/
│   │   ├── useGlobeStore.ts         # Globe state (camera, selection)
│   │   ├── useLayerStore.ts         # Layer visibility
│   │   └── useDataStore.ts          # All fetched data
│   │
│   ├── lib/
│   │   ├── api/
│   │   │   ├── opensky.ts           # Aircraft API
│   │   │   ├── usgs.ts              # Earthquake API
│   │   │   ├── firms.ts             # Wildfire API
│   │   │   ├── celestrak.ts         # Satellite TLE
│   │   │   ├── openmeteo.ts         # Weather API
│   │   │   └── gdelt.ts             # News API
│   │   │
│   │   ├── satellite/
│   │   │   └── propagator.ts        # SGP4 orbit calculation
│   │   │
│   │   ├── supabase/
│   │   │   └── client.ts            # Supabase client
│   │   │
│   │   └── utils/
│   │       ├── coordinates.ts
│   │       └── formatting.ts
│   │
│   └── types/
│       ├── aircraft.ts
│       ├── earthquake.ts
│       ├── satellite.ts
│       └── index.ts
│
├── public/
│   └── assets/                      # Icons, markers
│
├── supabase/
│   └── migrations/
│       └── 00001_user_settings.sql  # Only user data
│
├── package.json
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── vercel.json
```

---

## 🔄 Data Fetching Pattern

### Custom Hook with Auto-Refresh

```typescript
// src/hooks/useAircraft.ts

import { useState, useEffect, useCallback } from 'react';
import { useDataStore } from '@/stores/useDataStore';

const REFRESH_INTERVAL = 30_000; // 30 seconds

export function useAircraft() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  
  const aircraft = useDataStore((s) => s.aircraft);
  const setAircraft = useDataStore((s) => s.setAircraft);

  const fetchAircraft = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Use API route to hide credentials
      const res = await fetch('/api/aircraft');
      if (!res.ok) throw new Error('Failed to fetch aircraft');
      
      const data = await res.json();
      setAircraft(data.states || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [setAircraft]);

  // Initial fetch
  useEffect(() => {
    fetchAircraft();
  }, [fetchAircraft]);

  // Auto-refresh
  useEffect(() => {
    const interval = setInterval(fetchAircraft, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchAircraft]);

  return {
    aircraft,
    loading,
    error,
    lastUpdated,
    refresh: fetchAircraft, // Manual refresh
  };
}
```

### API Proxy Route (Hide API Keys)

```typescript
// src/app/api/aircraft/route.ts

import { NextResponse } from 'next/server';

const OPENSKY_API = 'https://opensky-network.org/api/states/all';

export async function GET(request: Request) {
  try {
    // Get bounding box from query params (optional)
    const { searchParams } = new URL(request.url);
    const bounds = searchParams.get('bounds');
    
    let url = OPENSKY_API;
    if (bounds) {
      const [lamin, lomin, lamax, lomax] = bounds.split(',');
      url += `?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`;
    }
    
    // Add auth if you have OpenSky account (increases rate limit)
    const headers: HeadersInit = {};
    if (process.env.OPENSKY_USERNAME && process.env.OPENSKY_PASSWORD) {
      const auth = Buffer.from(
        `${process.env.OPENSKY_USERNAME}:${process.env.OPENSKY_PASSWORD}`
      ).toString('base64');
      headers['Authorization'] = `Basic ${auth}`;
    }
    
    const response = await fetch(url, { 
      headers,
      next: { revalidate: 10 } // Cache for 10 seconds
    });
    
    if (!response.ok) {
      if (response.status === 429) {
        return NextResponse.json(
          { error: 'Rate limit exceeded, try again later' },
          { status: 429 }
        );
      }
      throw new Error(`OpenSky error: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Transform to cleaner format
    const states = (data.states || []).map((s: any[]) => ({
      icao24: s[0],
      callsign: s[1]?.trim() || null,
      country: s[2],
      longitude: s[5],
      latitude: s[6],
      altitude: s[7] || s[13], // baro or geo altitude
      onGround: s[8],
      velocity: s[9],
      heading: s[10],
      verticalRate: s[11],
    })).filter((a: any) => a.longitude && a.latitude);
    
    return NextResponse.json({ 
      states,
      timestamp: data.time,
      count: states.length
    });
    
  } catch (error) {
    console.error('Aircraft API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch aircraft data' },
      { status: 500 }
    );
  }
}
```

---

## 🛰️ Satellite Position Calculation (Client-Side)

Satellites are special - we load TLE data once, then calculate positions in the browser at 60fps.

```typescript
// src/lib/satellite/propagator.ts

import * as satellite from 'satellite.js';

export interface SatellitePosition {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  altitude: number; // km
}

export interface TLEData {
  id: string;
  name: string;
  line1: string;
  line2: string;
}

export function propagateSatellites(
  tleData: TLEData[],
  date: Date = new Date()
): SatellitePosition[] {
  return tleData.map((tle) => {
    try {
      const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
      const positionAndVelocity = satellite.propagate(satrec, date);
      
      if (typeof positionAndVelocity.position === 'boolean') {
        return null;
      }
      
      const gmst = satellite.gstime(date);
      const position = satellite.eciToGeodetic(positionAndVelocity.position, gmst);
      
      return {
        id: tle.id,
        name: tle.name,
        latitude: satellite.degreesLat(position.latitude),
        longitude: satellite.degreesLong(position.longitude),
        altitude: position.height, // km
      };
    } catch {
      return null;
    }
  }).filter((s): s is SatellitePosition => s !== null);
}
```

```typescript
// src/hooks/useSatellites.ts

import { useState, useEffect, useRef } from 'react';
import { propagateSatellites, TLEData, SatellitePosition } from '@/lib/satellite/propagator';

export function useSatellites() {
  const [tleData, setTleData] = useState<TLEData[]>([]);
  const [positions, setPositions] = useState<SatellitePosition[]>([]);
  const [loading, setLoading] = useState(true);
  const animationRef = useRef<number>();

  // Load TLE data once
  useEffect(() => {
    async function loadTLE() {
      setLoading(true);
      try {
        const res = await fetch('/api/satellites/tle');
        const data = await res.json();
        setTleData(data);
      } catch (error) {
        console.error('Failed to load TLE:', error);
      } finally {
        setLoading(false);
      }
    }
    loadTLE();
  }, []);

  // Update positions at 60fps
  useEffect(() => {
    if (tleData.length === 0) return;

    function updatePositions() {
      const newPositions = propagateSatellites(tleData, new Date());
      setPositions(newPositions);
      animationRef.current = requestAnimationFrame(updatePositions);
    }

    updatePositions();
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [tleData]);

  return { positions, loading, count: tleData.length };
}
```

---

## 🗄️ Zustand Store

```typescript
// src/stores/useDataStore.ts

import { create } from 'zustand';

interface Aircraft {
  icao24: string;
  callsign: string | null;
  country: string;
  longitude: number;
  latitude: number;
  altitude: number;
  onGround: boolean;
  velocity: number;
  heading: number;
  verticalRate: number;
}

interface Earthquake {
  id: string;
  magnitude: number;
  place: string;
  latitude: number;
  longitude: number;
  depth: number;
  time: number;
}

interface DataState {
  // Data
  aircraft: Aircraft[];
  earthquakes: Earthquake[];
  wildfires: any[];
  news: any[];
  
  // Setters
  setAircraft: (data: Aircraft[]) => void;
  setEarthquakes: (data: Earthquake[]) => void;
  setWildfires: (data: any[]) => void;
  setNews: (data: any[]) => void;
  
  // Clear all
  clearAll: () => void;
}

export const useDataStore = create<DataState>((set) => ({
  aircraft: [],
  earthquakes: [],
  wildfires: [],
  news: [],
  
  setAircraft: (data) => set({ aircraft: data }),
  setEarthquakes: (data) => set({ earthquakes: data }),
  setWildfires: (data) => set({ wildfires: data }),
  setNews: (data) => set({ news: data }),
  
  clearAll: () => set({
    aircraft: [],
    earthquakes: [],
    wildfires: [],
    news: [],
  }),
}));
```

```typescript
// src/stores/useLayerStore.ts

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface LayerState {
  layers: {
    aircraft: boolean;
    ships: boolean;
    satellites: boolean;
    earthquakes: boolean;
    wildfires: boolean;
    weather: boolean;
    news: boolean;
    infrastructure: boolean;
  };
  toggleLayer: (layer: keyof LayerState['layers']) => void;
  setLayer: (layer: keyof LayerState['layers'], visible: boolean) => void;
}

export const useLayerStore = create<LayerState>()(
  persist(
    (set) => ({
      layers: {
        aircraft: true,
        ships: false,
        satellites: false,
        earthquakes: true,
        wildfires: false,
        weather: false,
        news: false,
        infrastructure: false,
      },
      toggleLayer: (layer) =>
        set((state) => ({
          layers: { ...state.layers, [layer]: !state.layers[layer] },
        })),
      setLayer: (layer, visible) =>
        set((state) => ({
          layers: { ...state.layers, [layer]: visible },
        })),
    }),
    { name: 'worldwatch-layers' }
  )
);
```

---

## 🌍 Main Globe Component

```typescript
// src/components/Globe/Globe.tsx

'use client';

import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { useGlobeStore } from '@/stores/useGlobeStore';
import { useLayerStore } from '@/stores/useLayerStore';
import { useAircraft } from '@/hooks/useAircraft';
import { useEarthquakes } from '@/hooks/useEarthquakes';
import { useSatellites } from '@/hooks/useSatellites';

// Import Cesium CSS
import 'cesium/Build/Cesium/Widgets/widgets.css';

// Set Cesium Ion token
Cesium.Ion.defaultAccessToken = process.env.NEXT_PUBLIC_CESIUM_TOKEN!;

export function Globe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  
  const layers = useLayerStore((s) => s.layers);
  const { aircraft } = useAircraft();
  const { earthquakes } = useEarthquakes();
  const { positions: satellites } = useSatellites();

  // Initialize Cesium viewer
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    const viewer = new Cesium.Viewer(containerRef.current, {
      terrain: Cesium.Terrain.fromWorldTerrain(),
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: true,
      sceneModePicker: false,
      selectionIndicator: true,
      timeline: false,
      navigationHelpButton: false,
    });

    // Set default view
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(0, 20, 20_000_000),
    });

    viewerRef.current = viewer;

    return () => {
      viewer.destroy();
      viewerRef.current = null;
    };
  }, []);

  // Update aircraft entities
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !layers.aircraft) return;

    // Clear existing aircraft
    viewer.entities.removeAll();

    // Add aircraft as billboards
    aircraft.forEach((a) => {
      if (!a.longitude || !a.latitude) return;
      
      viewer.entities.add({
        id: `aircraft-${a.icao24}`,
        position: Cesium.Cartesian3.fromDegrees(
          a.longitude,
          a.latitude,
          a.altitude || 10000
        ),
        billboard: {
          image: '/assets/aircraft.png',
          scale: 0.5,
          rotation: Cesium.Math.toRadians(a.heading || 0),
        },
        label: {
          text: a.callsign || a.icao24,
          font: '12px sans-serif',
          pixelOffset: new Cesium.Cartesian2(0, -20),
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 2,
          showBackground: true,
        },
        description: `
          <p><strong>Callsign:</strong> ${a.callsign || 'N/A'}</p>
          <p><strong>Country:</strong> ${a.country}</p>
          <p><strong>Altitude:</strong> ${Math.round(a.altitude)} m</p>
          <p><strong>Speed:</strong> ${Math.round(a.velocity)} m/s</p>
        `,
      });
    });
  }, [aircraft, layers.aircraft]);

  return (
    <div 
      ref={containerRef} 
      className="w-full h-full"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    />
  );
}
```

---

## 📊 Free API Sources (No Keys Required)

| Data | API | Rate Limit | Notes |
|------|-----|------------|-------|
| **Aircraft** | OpenSky | 400/day (anon) | Register for 4000/day |
| **Earthquakes** | USGS | Unlimited | Official US Geological Survey |
| **Wildfires** | NASA FIRMS | Unlimited | Official NASA fire data |
| **Weather** | Open-Meteo | Unlimited | Free, no key needed |
| **Satellites** | CelesTrak | Unlimited | TLE data, public domain |
| **News** | GDELT | Unlimited | Global news database |

---

## 🚀 Deployment

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOU/worldwatch.git
git push -u origin main
```

### 2. Deploy to Vercel

1. Go to [vercel.com](https://vercel.com)
2. Import your GitHub repo
3. Add environment variables:
   - `NEXT_PUBLIC_CESIUM_TOKEN` - Get from [Cesium Ion](https://cesium.com/ion/)
   - `OPENSKY_USERNAME` (optional) - For higher rate limits
   - `OPENSKY_PASSWORD` (optional)

### 3. Supabase Setup (Optional - only for user data)

```bash
# Only if you want user settings/auth
npx supabase init
npx supabase db push
```

---

## 📈 Performance Tips

1. **Reduce aircraft polling in background**: When tab is not visible, reduce refresh to 5 min
2. **Viewport culling**: Only render entities in current view
3. **Level of detail**: Show fewer details when zoomed out
4. **Batch updates**: Don't update Cesium on every state change

```typescript
// Reduce polling when tab is hidden
useEffect(() => {
  const handleVisibility = () => {
    if (document.hidden) {
      // Slow down to 5 min when hidden
      setRefreshInterval(5 * 60 * 1000);
    } else {
      // Back to 30 sec when visible
      setRefreshInterval(30 * 1000);
    }
  };
  
  document.addEventListener('visibilitychange', handleVisibility);
  return () => document.removeEventListener('visibilitychange', handleVisibility);
}, []);
```

---

## ✅ Summary

| What | How | Cost |
|------|-----|------|
| **Hosting** | Vercel | Free |
| **Database** | Supabase (optional) | Free |
| **Aircraft** | OpenSky → Client polling 30s | Free |
| **Earthquakes** | USGS → Client polling 60s | Free |
| **Wildfires** | NASA FIRMS → Client polling 5m | Free |
| **Satellites** | CelesTrak TLE → Client calc 60fps | Free |
| **Weather** | Open-Meteo → Client polling 5m | Free |
| **News** | GDELT → Client polling 5m | Free |

**Total: $0/month** 🎉

This is the simplest possible architecture. You open the app, data loads, and auto-refreshes every 30-60 seconds. Perfect for personal use!
