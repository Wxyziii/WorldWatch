# ADR-001: Vercel + Supabase over Self-Hosted

## Status
Accepted

## Context
WorldWatch needs hosting infrastructure. Options considered:
1. **Self-hosted**: Docker + VPS (DigitalOcean, AWS)
2. **Serverless**: Vercel + Supabase
3. **Hybrid**: Mix of managed and self-hosted

## Decision
Use **Vercel + Supabase** for 100% free hosting.

## Rationale

### Why NOT Self-Hosted
- Costs $5-20+/month minimum for VPS
- Requires DevOps maintenance (updates, security, backups)
- Overkill for single-user personal project
- Docker/Kubernetes complexity not needed

### Why Vercel
- **Free tier**: 100GB bandwidth, serverless functions
- **Zero config**: Push to GitHub, auto-deploys
- **Edge caching**: Built-in CDN
- **API routes**: Serverless backend included
- **Next.js optimized**: First-class support

### Why Supabase
- **Free tier**: 500MB database, auth, realtime
- **PostgreSQL**: Full SQL support
- **Optional**: Only needed for user settings (can skip entirely)
- **Auth built-in**: If we want user accounts later

## Consequences

### Positive
- $0/month hosting cost
- No infrastructure maintenance
- Fast deployment (git push)
- Scales automatically

### Negative
- No persistent workers (use client-side polling instead)
- Vercel Hobby cron limited to daily (use client polling)
- 500MB database limit (only store user settings, not data)

### Mitigations
- Client-side polling replaces server workers
- External APIs fetched directly (no local storage needed)
- Satellite positions calculated client-side (no server needed)
