# AI Model Selection Guide for OSINT_Globe

Quick reference for which AI model to use for each phase and task type.

---

## 🎯 Quick Reference Card

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    OSINT_GLOBE AI MODEL GUIDE                          │
├─────────────────────────────────────────────────────────────────────────┤
│  PHASE 0 (Architecture)      → Claude Opus 4.5       [PLANNING]        │
│  PHASE 1 (Frontend Globe)    → GPT Codex 5.3         [CODE]            │
│  PHASE 2 (Aircraft)          → GPT Codex 5.3         [API+CODE]        │
│  PHASE 3 (Ships)             → GPT Codex 5.3         [API+CODE]        │
│  PHASE 4 (Satellites)        → Opus 4.5 + Codex 5.3  [MATH+CODE]       │
│  PHASE 5 (Natural Events)    → Claude Sonnet 4.5     [SIMPLE API]      │
│  PHASE 6 (News & Conflicts)  → Opus 4.5 + Codex 5.3  [ALGO+API]        │
│  PHASE 7 (Infrastructure)    → Sonnet 4.5 + Codex    [DATA+CODE]       │
│  PHASE 8 (Backend & DB)      → Opus 4.5 + Codex 5.3  [CRITICAL]        │
│  PHASE 9 (Performance)       → Claude Opus 4.5       [OPTIMIZATION]    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 📋 By Phase (Detailed)

| Phase | Primary Model | Why | Substitution |
|-------|---------------|-----|--------------|
| **Phase 0: Architecture** | Claude Opus 4.5 | Best at system design, architectural decisions, complex reasoning | Gemini 3 Pro |
| **Phase 1: Frontend Globe** | GPT Codex 5.3 | Specialized for code, excellent with React/TypeScript/Cesium | Claude Sonnet 4.5 |
| **Phase 2: Aircraft** | GPT Codex 5.3 | Best for API integrations and WebSocket implementation | Claude Sonnet 4.5 |
| **Phase 3: Ships** | GPT Codex 5.3 | Excellent API integration (AISStream), similar to Phase 2 | Claude Sonnet 4.5 |
| **Phase 4: Satellites** | Claude Opus 4.5 + Codex 5.3 | Complex orbital mechanics (Opus) + implementation (Codex) | Gemini 3 Pro |
| **Phase 5: Natural Events** | Claude Sonnet 4.5 | Multiple simple API integrations, cost-effective | GPT Codex 5.3 |
| **Phase 6: News & Conflicts** | Claude Opus 4.5 + Codex 5.3 | Complex clustering algorithms + API work | Sonnet 4.5 + Codex 5.3 |
| **Phase 7: Infrastructure** | Claude Sonnet 4.5 + Codex 5.3 | Database schema (Sonnet) + import scripts (Codex) | Codex 5.3 only |
| **Phase 8: Backend & Database** | Claude Opus 4.5 + Codex 5.3 | Critical foundation: architecture (Opus) + implementation (Codex) | Sonnet 4.5 + Codex 5.3 |
| **Phase 9: Performance** | Claude Opus 4.5 | Deep optimization, performance analysis, complex debugging | Gemini 3 Pro |

---

## 📊 Phase-by-Phase Breakdown

### Phase 0: Architecture Design
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Opus 4.5                    │
│  ─────────────────────────────────────────── │
│  • System architecture design                │
│  • Technology stack decisions                │
│  • ADR (Architecture Decision Records)       │
│  • Database schema design                    │
│  • Security considerations                   │
└──────────────────────────────────────────────┘
```

### Phase 1: Frontend 3D Globe
```
┌──────────────────────────────────────────────┐
│  PRIMARY: GPT Codex 5.3                      │
│  SECONDARY: Claude Sonnet 4.5 (UI)           │
│  ─────────────────────────────────────────── │
│  • Project setup (Vite, Next.js)  → Codex    │
│  • CesiumJS globe component       → Codex    │
│  • Zustand state management       → Codex    │
│  • UI panels (Sidebar, Info)      → Sonnet   │
│  • Tailwind styling               → Sonnet   │
└──────────────────────────────────────────────┘
```

### Phase 2: Aircraft Tracking
```
┌──────────────────────────────────────────────┐
│  PRIMARY: GPT Codex 5.3                      │
│  ─────────────────────────────────────────── │
│  • OpenSky API integration        → Codex    │
│  • WebSocket server (Socket.io)   → Codex    │
│  • Aircraft rendering             → Codex    │
│  • Position interpolation         → Codex    │
│  • Filters & info panel           → Sonnet   │
└──────────────────────────────────────────────┘
```

### Phase 3: Ship Tracking (AIS)
```
┌──────────────────────────────────────────────┐
│  PRIMARY: GPT Codex 5.3                      │
│  ─────────────────────────────────────────── │
│  • AISStream WebSocket client     → Codex    │
│  • AIS message parsing            → Codex    │
│  • Ship rendering with icons      → Codex    │
│  • Port markers (static)          → Sonnet   │
│  • Ship info panel                → Sonnet   │
└──────────────────────────────────────────────┘
```

### Phase 4: Satellite Tracking ⚠️ COMPLEX
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Opus 4.5 (math/design)      │
│  SECONDARY: GPT Codex 5.3 (implementation)   │
│  ─────────────────────────────────────────── │
│  • TLE format understanding       → Opus     │
│  • SGP4/SDP4 algorithm design     → Opus     │
│  • Orbital calculations code      → Codex    │
│  • Coverage cone math             → Opus     │
│  • Satellite rendering            → Codex    │
│  • UI components                  → Sonnet   │
└──────────────────────────────────────────────┘
```

### Phase 5: Natural Events & Weather
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Sonnet 4.5                  │
│  ─────────────────────────────────────────── │
│  • USGS Earthquake API            → Sonnet   │
│  • NASA FIRMS (wildfires)         → Sonnet   │
│  • OpenWeatherMap API             → Sonnet   │
│  • NOAA storm tracking            → Sonnet   │
│  • Heatmap visualization          → Codex    │
│  • Event clustering               → Codex    │
└──────────────────────────────────────────────┘
```

### Phase 6: News & Conflicts ⚠️ COMPLEX
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Opus 4.5 (algorithms)       │
│  SECONDARY: GPT Codex 5.3 (API work)         │
│  ─────────────────────────────────────────── │
│  • GDELT API integration          → Codex    │
│  • ACLED API integration          → Codex    │
│  • NewsAPI integration            → Sonnet   │
│  • Geocoding service              → Codex    │
│  • Clustering algorithm           → Opus     │
│  • Timeline feature               → Codex    │
│  • Hotspot heatmap                → Codex    │
└──────────────────────────────────────────────┘
```

### Phase 7: Infrastructure Layers
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Sonnet 4.5 (schema)         │
│  SECONDARY: GPT Codex 5.3 (scripts)          │
│  ─────────────────────────────────────────── │
│  • PostGIS database schema        → Sonnet   │
│  • OSM Overpass API queries       → Codex    │
│  • Data import scripts            → Codex    │
│  • 3D building tiles              → Opus     │
│  • LOD system design              → Opus     │
│  • Layer rendering                → Codex    │
└──────────────────────────────────────────────┘
```

### Phase 8: Backend & Database ⚠️ CRITICAL
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Opus 4.5 (architecture)     │
│  SECONDARY: GPT Codex 5.3 (implementation)   │
│  ─────────────────────────────────────────── │
│  • Backend architecture           → Opus     │
│  • Database schema design         → Opus     │
│  • Express/Fastify setup          → Codex    │
│  • JWT authentication             → Opus+Codex│
│  • WebSocket (Socket.io)          → Codex    │
│  • Redis caching                  → Codex    │
│  • Docker setup                   → Codex    │
│  • Security review                → Opus     │
└──────────────────────────────────────────────┘
```

### Phase 9: Performance & Scaling ⚠️ COMPLEX
```
┌──────────────────────────────────────────────┐
│  PRIMARY: Claude Opus 4.5                    │
│  ─────────────────────────────────────────── │
│  • Performance profiling          → Opus     │
│  • Query optimization             → Opus     │
│  • Caching strategy               → Opus     │
│  • Clustering optimization        → Opus     │
│  • 3D Tiles generation            → Opus     │
│  • Load balancer config           → Sonnet   │
│  • Prometheus/Grafana             → Sonnet   │
│  • Load testing                   → Codex    │
└──────────────────────────────────────────────┘
```

---

## 🎯 By Task Type

### Architecture & System Design
- **Primary**: Claude Opus 4.5 (best reasoning, design thinking)
- **Substitute**: Gemini 3 Pro
- **Budget**: Claude Sonnet 4.5

### Code Implementation (Frontend)
- **Primary**: GPT Codex 5.3 (specialized for code generation)
- **Substitute**: Claude Sonnet 4.5 (fast, capable)
- **Budget**: GPT-5.3-Codex-Mini

### Code Implementation (Backend/API)
- **Primary**: GPT Codex 5.3 (best for API integrations)
- **Substitute**: Claude Sonnet 4.5
- **Budget**: GPT-5.1-Codex

### Complex Math & Algorithms
- **Primary**: Claude Opus 4.5 (best reasoning)
- **Substitute**: Gemini 3 Pro (good at complex problems)
- **Budget**: GPT-5.3

### Data Processing Scripts
- **Primary**: GPT Codex 5.3 (best for scripts)
- **Substitute**: Claude Sonnet 4.5
- **Budget**: GPT-5.1-Codex

### Database Design & SQL
- **Primary**: Claude Opus 4.5 (schema design)
- **Substitute**: GPT Codex 5.3 (query writing)
- **Budget**: Claude Sonnet 4.5

### Testing & Debugging
- **Primary**: Claude Sonnet 4.5 (fast iteration)
- **Substitute**: GPT Codex 5.3
- **Budget**: GPT-5.1-Codex-Mini

### Documentation
- **Primary**: Claude Sonnet 4.5 (clear writing)
- **Substitute**: Claude Opus 4.5 (detailed)
- **Budget**: GPT-5.3-Mini

---

## 💡 Model Strengths Summary

### Claude Opus 4.5
**Best for**: Architecture, complex reasoning, system design, optimization
**Strengths**: 
- Best overall reasoning ability
- Excellent at making architectural decisions
- Great for complex algorithms
- Strong at performance optimization

**Use when**: Cost is secondary to quality, critical decisions, complex problems

### GPT Codex 5.3
**Best for**: Code implementation, API integrations, scripts
**Strengths**:
- Specialized for code generation
- Excellent with multiple languages
- Fast at implementing features
- Great API integration knowledge

**Use when**: Writing code, implementing features, API work

### Claude Sonnet 4.5
**Best for**: Fast iteration, standard features, cost-effectiveness
**Strengths**:
- Fast response times
- Cost-effective
- Very capable for most tasks
- Good at code and architecture

**Use when**: Budget matters, standard implementation, quick iterations

### Gemini 3 Pro
**Best for**: Alternative perspective, complex problems, large context
**Strengths**:
- Multi-modal capabilities
- Good at complex reasoning
- Large context window
- Different approach than Claude

**Use when**: Need alternative solution, complex math, experimental features

---

## 💰 Cost-Effective Strategy

### Premium Tasks (Use Opus 4.5)
- Phase 0: Complete architecture design
- Phase 4: Orbital mechanics calculations
- Phase 8: Backend architecture design
- Phase 9: Performance optimization strategy
- Critical architectural decisions
- Complex debugging that Sonnet can't solve

### Standard Tasks (Use Codex 5.3)
- All API integrations (Phases 2, 3, 5, 6)
- Backend endpoint implementation
- Data import scripts
- WebSocket server code
- Database migrations
- Most feature implementation

### Budget Tasks (Use Sonnet 4.5)
- Frontend components (after initial design)
- UI refinements and styling
- Simple CRUD operations
- Testing and iteration
- Documentation updates
- Bug fixes

### Experimental (Use Gemini 3 Pro)
- When stuck on a problem
- Alternative architectural approaches
- Complex mathematical problems
- Large context needs (100k+ tokens)

---

## 🚀 Recommended Workflow Per Phase

### 1. Planning Session (15-30 min)
**Model**: Claude Opus 4.5
- Review phase requirements
- Design overall approach
- Identify potential issues
- Plan component structure

### 2. Implementation (Most time)
**Model**: GPT Codex 5.3 or Claude Sonnet 4.5
- Write all code
- Create components
- Implement features
- Build functionality

### 3. Testing & Debugging (As needed)
**Model**: Claude Sonnet 4.5
- Run tests
- Fix bugs
- Iterate quickly
- Verify functionality

### 4. Optimization (If needed)
**Model**: Claude Opus 4.5
- Performance tuning
- Code review
- Architecture refinement
- Production readiness

---

## 📊 Budget Allocation Recommendation

| Model | % of Budget | Primary Use Cases |
|-------|-------------|-------------------|
| GPT Codex 5.3 | 40% | Most implementation work |
| Claude Sonnet 4.5 | 30% | Frontend, iteration, testing |
| Claude Opus 4.5 | 20% | Architecture, complex problems |
| Gemini 3 Pro | 10% | Experimental, alternatives |

---

## 🎯 Quick Decision Tree

```
Is this a NEW major feature or architectural decision?
├─ YES → Claude Opus 4.5
└─ NO → Is this code implementation?
    ├─ YES → Is it API/Backend work?
    │   ├─ YES → GPT Codex 5.3
    │   └─ NO → Is it complex frontend?
    │       ├─ YES → GPT Codex 5.3
    │       └─ NO → Claude Sonnet 4.5
    └─ NO → Is this debugging/testing?
        ├─ YES → Claude Sonnet 4.5
        └─ NO → Is this optimization?
            ├─ YES → Claude Opus 4.5
            └─ NO → Claude Sonnet 4.5
```

---

## ⚡ When to Switch Models

### Switch FROM Sonnet TO Opus when:
- Stuck on a complex problem for >30 minutes
- Need architectural redesign
- Performance optimization is critical
- Security decisions required

### Switch FROM Codex TO Opus when:
- Need to design a complex algorithm
- Architectural decisions needed
- System-level thinking required
- Optimization strategy needed

### Switch FROM Opus TO Sonnet when:
- Just implementing a decided approach
- Quick iterations needed
- Cost is becoming a concern
- Simple bug fixes

---

## 📝 Notes

- **Start each phase with planning** (Opus) before implementation
- **Use Codex for the bulk** of code writing
- **Use Sonnet for iteration** and debugging
- **Return to Opus** for optimization and complex issues
- **Try Gemini** if stuck or need fresh perspective

**Remember**: The best model is the one that solves your problem efficiently. Don't be afraid to experiment!
