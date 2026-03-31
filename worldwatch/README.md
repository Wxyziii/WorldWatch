# WorldWatch 🌍

Real-time 3D globe visualization of aircraft, ships, satellites, earthquakes, weather, and more.

**100% Free** - Built with Next.js, CesiumJS, and Vercel.

## Features

- ✈️ **Live Aircraft** - Real-time flight tracking via OpenSky
- 🚢 **Ships** - Maritime vessel tracking
- 🛰️ **Satellites** - Orbit visualization with SGP4 propagation
- 🌋 **Earthquakes** - USGS real-time seismic data
- 🔥 **Wildfires** - NASA FIRMS active fire detection
- 🌤️ **Weather** - Open-Meteo weather data
- 📰 **News** - Geolocated global news events
- 🏗️ **Infrastructure** - Airports, ports, power plants

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| 3D Globe | CesiumJS + Resium |
| State | Zustand |
| Styling | Tailwind CSS |
| Hosting | Vercel (free) |
| Database | Supabase (optional, free) |

## Quick Start

```bash
# Clone
git clone https://github.com/YOU/worldwatch.git
cd worldwatch

# Install
npm install

# Configure
cp .env.example .env.local
# Add your Cesium Ion token to .env.local

# Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_CESIUM_TOKEN` | ✅ | Cesium Ion access token |
| `NEXT_PUBLIC_CESIUM_BASE_URL` | ✅ | Cesium static assets base URL (`/cesium`) |
| `NEXT_PUBLIC_SUPABASE_URL` | ❌ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ❌ | Supabase anon key |
| `OPENSKY_CLIENT_ID` | ❌ | OpenSky OAuth2 client id (recommended) |
| `OPENSKY_CLIENT_SECRET` | ❌ | OpenSky OAuth2 client secret |
| `OPENSKY_USERNAME` | ❌ | Legacy OpenSky username (deprecated fallback) |
| `OPENSKY_PASSWORD` | ❌ | Legacy OpenSky password (deprecated fallback) |

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOU/worldwatch)

1. Click the button above
2. Add `NEXT_PUBLIC_CESIUM_TOKEN` environment variable
3. Deploy!

## Architecture

See [ARCHITECTURE-FREE.md](ARCHITECTURE-FREE.md) for detailed documentation.

```
Browser → Vercel API Routes → External APIs
              (proxy)         (OpenSky, USGS, etc.)
                ↓
            Zustand Store → CesiumJS Globe
```

## Data Sources

| Data | Source | Update Rate |
|------|--------|-------------|
| Aircraft | OpenSky Network | 30 sec |
| Earthquakes | USGS | 60 sec |
| Wildfires | NASA FIRMS | 5 min |
| Weather | Open-Meteo | 5 min |
| Satellites | CelesTrak TLE | Client-side 60fps |

## Phase 2 Backend (Aircraft)

Phase 2 adds a dedicated backend service for OpenSky polling + Socket.IO broadcast.

```bash
cd ..                       # from worldwatch to repo root
npm run backend:install
npm run backend:dev
```

Backend default URL: `http://localhost:8080`

Add this to `worldwatch/.env.local` when running frontend against backend:

```bash
NEXT_PUBLIC_BACKEND_WS_URL=http://localhost:8080
```

If you keep OpenSky OAuth credentials in root `credentials.json`, both backend and Next.js API route now auto-read `clientId` and `clientSecret` (or `OPENSKY_CLIENT_ID` / `OPENSKY_CLIENT_SECRET`) from that file.

## License

MIT
