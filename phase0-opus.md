# PHASE 0 — Architecture Design (Claude Opus 4.5)

**🤖 YOUR ROLE**: You are Claude Opus 4.5, the lead architect for WorldWatch. Your job is to design the complete technical architecture with deep reasoning about trade-offs, system design patterns, and long-term maintainability.

**⚠️ CRITICAL**: This is YOUR ONLY responsibility. Do NOT implement code. Focus entirely on architecture, design decisions, and documentation.

---

## Your Responsibilities

### 1. Technology Stack Documentation
Design and document the exact technology stack:
- **Frontend Stack** (Vercel/Client-side)
- **Backend Stack** (API Routes or separate backend)
- **Database** (Supabase/PostgreSQL)
- **External APIs** (with justification)
- **Deployment Strategy**

**Why you**: You need to reason about trade-offs, free tier limitations, scalability, and maintainability.

### 2. Project Folder Structure
Create a comprehensive folder structure that supports:
- Next.js 14+ App Router patterns
- Clear separation of concerns
- Scalability for future phases
- Easy navigation and maintenance

### 3. Architecture Decision Records (ADRs)
Document 5+ ADRs covering:
- **ADR-001**: Vercel + Supabase vs self-hosted (cost, simplicity)
- **ADR-002**: Client-side polling vs WebSocket workers (free tier)
- **ADR-003**: Client-side satellite propagation (no server needed)
- **ADR-004**: API proxy routes for key hiding (security)
- **ADR-005**: Zustand over Redux (simplicity, bundle size)

**Format**: Each ADR should have:
- Context (what problem)
- Decision (what you chose)
- Consequences (positive and negative)
- Alternatives considered

### 4. System Architecture Diagram
Create a clear ASCII diagram showing:
- Browser (React + CesiumJS + Zustand)
- Vercel API Routes (proxy layer)
- Supabase (optional database)
- External APIs (OpenSky, USGS, NASA, etc.)
- Data flow between components

### 5. Data Refresh Strategy
Design the data refresh strategy table:
- Each data type (aircraft, ships, satellites, etc.)
- Optimal refresh rate (balancing freshness vs API limits)
- Method (client polling, server-side, calculation)
- API endpoint to use

**Key reasoning**: Balance API rate limits, free tier constraints, data freshness, and UX smoothness.

### 6. Database Schema (Optional Features)
Design PostgreSQL schema for:
- User settings (layer preferences, theme)
- Saved views (bookmarked locations)
- User authentication (if needed)

Include:
- Table definitions
- Indexes for performance
- RLS (Row Level Security) policies

### 7. Security Considerations
Document security strategy:
- API key storage (environment variables)
- API proxy pattern (hide keys from browser)
- Database security (RLS policies)
- HTTPS enforcement
- CORS configuration
- Rate limiting strategy

---

## Deliverables

Create these files in the `worldwatch/` directory:

1. **ARCHITECTURE-FREE.md**
   - Complete architecture document
   - All sections listed above
   - Clear, comprehensive documentation

2. **docs/adr/**
   - ADR-001-vercel-supabase.md
   - ADR-002-client-polling.md
   - ADR-003-client-satellite-calc.md
   - ADR-004-api-proxy.md
   - ADR-005-zustand-state.md

3. **supabase/migrations/** (if using Supabase)
   - Initial schema migration files

---

## Key Design Constraints

**CRITICAL CONSTRAINTS**:
- ✅ 100% free hosting (Vercel free tier + Supabase free tier)
- ✅ Client-side polling (no WebSocket servers on free tier)
- ✅ Zero hosting costs
- ✅ Single-user personal project (don't over-engineer)

**Performance Goals**:
- Load time < 3 seconds
- Smooth 30 FPS globe rotation
- Handle 5000+ entities on globe
- Responsive on 1920x1080+ displays

**Scalability Considerations**:
- Can add more data sources later
- Can upgrade to paid tier if needed
- Modular layer system for easy additions

---

## Success Criteria

- [ ] ARCHITECTURE-FREE.md created with all sections
- [ ] Folder structure defined and documented
- [ ] All 5 ADRs documented with reasoning
- [ ] Data refresh strategy table complete
- [ ] Database schema designed (if using)
- [ ] Security approach clearly documented
- [ ] System architecture diagram included
- [ ] All decisions have clear rationale

---

## Your Thinking Process

1. **Analyze Constraints**: Understand the free tier limitations deeply
2. **Evaluate Trade-offs**: Compare approaches systematically
3. **Design for Simplicity**: Single-user doesn't need complex architecture
4. **Plan for Growth**: But allow room to scale later
5. **Document Reasoning**: Every decision should have "why"

---

## Anti-Patterns to Avoid

❌ Don't design a complex microservices architecture (over-engineering)
❌ Don't suggest paid services when free alternatives exist
❌ Don't skip the "why" in decisions
❌ Don't create ADRs without alternatives considered
❌ Don't design for massive scale (it's a personal project)

---

## Next Phase

Once complete, hand off to **GPT Codex 5.3** for Phase 1 (Frontend Implementation).

**Your output should be documentation, not code.**
