# ADR-004: API Proxy Routes for Key Hiding

## Status
Accepted

## Context
Some external APIs require API keys (OpenSky, potentially others). Options:
1. **Direct client calls**: Expose keys in browser (insecure)
2. **Proxy through backend**: Server holds keys, client calls proxy
3. **Serverless functions**: Same as proxy but on Vercel

## Decision
Use **Vercel API routes** as a proxy to hide API keys.

## Rationale

### Security Problem
```
❌ BAD: Browser → External API (key exposed in network tab)
```

API keys in client-side code can be:
- Seen in browser dev tools
- Extracted from bundle
- Abused by malicious users

### Solution
```
✅ GOOD: Browser → /api/aircraft → External API
                    (key on server)
```

Vercel API routes run server-side, so environment variables are never exposed to the client.

### Implementation

```typescript
// src/app/api/aircraft/route.ts
export async function GET() {
  const response = await fetch('https://opensky-network.org/api/states/all', {
    headers: {
      // Key only exists on server
      'Authorization': `Basic ${Buffer.from(
        `${process.env.OPENSKY_USERNAME}:${process.env.OPENSKY_PASSWORD}`
      ).toString('base64')}`
    }
  });
  
  const data = await response.json();
  return Response.json(data);
}
```

### Which APIs Need Proxy

| API | Needs Proxy? | Why |
|-----|--------------|-----|
| OpenSky | Yes (optional) | Auth increases rate limit |
| USGS | No | Fully public, no key |
| NASA FIRMS | No | Public API |
| Open-Meteo | No | Public API |
| CelesTrak | No | Public TLE data |
| GDELT | No | Public API |

## Consequences

### Positive
- API keys never exposed to client
- Can add rate limiting per user
- Can transform/filter data before returning
- Can add caching headers

### Negative
- Extra network hop (client → Vercel → API)
- Vercel serverless function limits (but generous)
- Slightly more code to maintain

### Mitigations
- Use Vercel's edge caching: `next: { revalidate: 30 }`
- Keep proxy routes simple (just fetch + return)
- Only proxy APIs that need keys (skip for public APIs)
