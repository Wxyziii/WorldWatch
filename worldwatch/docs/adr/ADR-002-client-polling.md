# ADR-002: Client-Side Polling over WebSocket Workers

## Status
Accepted

## Context
Real-time data (aircraft, earthquakes, etc.) needs regular updates. Options:
1. **Server workers**: Background processes polling APIs, pushing via WebSocket
2. **Client-side polling**: Browser fetches data directly at intervals
3. **Server-Sent Events**: Server pushes updates to client

## Decision
Use **client-side polling** with auto-refresh hooks.

## Rationale

### Why NOT Server Workers
- Requires persistent server (not free on Vercel/Supabase)
- Fly.io removed free tier
- Render/Railway free tiers sleep after inactivity
- Adds complexity for single-user app

### Why NOT WebSockets/SSE
- Requires persistent connection server
- Overkill for single user
- Same cost problem as workers

### Why Client-Side Polling
- **Zero server cost**: Browser does the work
- **Simple**: Just `setInterval` + `fetch`
- **Efficient for 1 user**: No wasted server resources
- **Customizable**: User controls refresh rate
- **Works offline**: Can show cached data

### Refresh Rates (Optimized for API Limits)
| Data | Interval | Why |
|------|----------|-----|
| Aircraft | 30 sec | OpenSky 10s cache, stay under rate limit |
| Earthquakes | 60 sec | USGS updates every minute |
| Wildfires | 5 min | NASA FIRMS updates infrequently |
| Weather | 5 min | Weather doesn't change fast |
| Satellites | 60 fps | Calculated client-side, no API call |

## Consequences

### Positive
- Free (no server costs)
- Simple implementation
- User controls refresh rate
- Works even if APIs are slow

### Negative
- Data only updates when app is open
- Multiple tabs = multiple API calls (mitigate with localStorage)
- Browser must stay active

### Mitigations
- Reduce polling when tab is hidden (`document.hidden`)
- Cache responses in localStorage with TTL
- Manual refresh button for immediate updates
