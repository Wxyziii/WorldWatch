# Model-Specific Task Files - Summary

This document lists all model-specific task files created for each phase of the OSINT_Globe project.

## Overview

Each phase has been split into model-specific files based on the AI_MODEL_GUIDE.md recommendations. Models have clear, non-overlapping responsibilities.

---

## Phase 0: Architecture Design

**Single file** (no split needed):
- `phase0-opus.md` - **Claude Opus 4.5** - Complete architecture design

---

## Phase 1: Frontend 3D Globe

**Single file** (no split needed):
- `phase1-codex.md` - **GPT Codex 5.3** - Frontend implementation (React, TypeScript, CesiumJS)

---

## Phase 2: Aircraft Tracking

**Single file** (no split needed):
- `phase2-codex.md` - **GPT Codex 5.3** - OpenSky API + WebSocket + frontend

---

## Phase 3: Ship Tracking

**Single file** (no split needed):
- `phase3-codex.md` - **GPT Codex 5.3** - AISStream API + ship visualization

---

## Phase 4: Satellite Tracking ⚠️ COMPLEX

**Split into 2 files**:
- `phase4a-opus-design.md` - **Claude Opus 4.5** - Orbital mechanics design, TLE format, SGP4 algorithms
- `phase4b-codex-implementation.md` - **GPT Codex 5.3** - Implementation using satellite.js

**Why split**: Complex orbital mechanics requires Opus's reasoning, but implementation is straightforward for Codex.

---

## Phase 5: Natural Events & Weather

**Single file** (no split needed):
- `phase5-sonnet.md` - **Claude Sonnet 4.5** - Multiple simple API integrations (USGS, NASA FIRMS, OpenWeatherMap)

---

## Phase 6: News & Conflicts ⚠️ COMPLEX

**Split into 2 files**:
- `phase6a-opus-algorithms.md` - **Claude Opus 4.5** - Clustering algorithms, geocoding strategy, hotspot detection
- `phase6b-codex-implementation.md` - **GPT Codex 5.3** - API integrations (GDELT, ACLED, NewsAPI) + implementation

**Why split**: Complex clustering algorithms require Opus's algorithm design, API integration is Codex's strength.

---

## Phase 7: Infrastructure Layers

**Split into 2 files**:
- `phase7a-sonnet-schema.md` - **Claude Sonnet 4.5** - PostGIS database schema design, LOD strategy
- `phase7b-codex-pipeline.md` - **GPT Codex 5.3** - Data import scripts, OSM integration, layer rendering

**Why split**: Schema design is straightforward for Sonnet, data pipeline implementation is Codex's specialty.

---

## Phase 8: Backend & Database ⚠️ CRITICAL

**Split into 2 files**:
- `phase8a-opus-architecture.md` - **Claude Opus 4.5** - Complete backend architecture, security design, database schema
- `phase8b-codex-implementation.md` - **GPT Codex 5.3** - Express setup, JWT auth, WebSocket, middleware

**Why split**: Critical architecture decisions need Opus's reasoning, implementation is Codex's strength.

---

## Phase 9: Performance & Scaling ⚠️ COMPLEX

**Single file** (no split needed):
- `phase9-opus-performance.md` - **Claude Opus 4.5** - Performance profiling, optimization strategies, monitoring

**Why Opus only**: Performance optimization requires deep analysis of bottlenecks and complex optimization strategies.

---

## File Naming Convention

```
phase<number><letter>-<model>-<description>.md
```

Examples:
- `phase0-opus.md` - Single file, Opus only
- `phase4a-opus-design.md` - Part A, Opus (design)
- `phase4b-codex-implementation.md` - Part B, Codex (implementation)

---

## How to Use These Files

### For AI Models:

1. **Read your assigned file first** (e.g., if you're GPT Codex 5.3 and working on Phase 4, read `phase4b-codex-implementation.md`)

2. **Check for prerequisites**: Many files reference documentation from previous parts (e.g., Phase 4B requires reading Phase 4A docs)

3. **Stay in your lane**: Don't do work assigned to other models. If Phase 4A says "Do NOT implement code," then Opus shouldn't implement code.

4. **Hand-off properly**: When your part is complete, create hand-off documentation for the next model if needed.

### For Developers:

1. **Use the appropriate model** for each phase based on the file name
   - `opus` files → Use Claude Opus 4.5
   - `codex` files → Use GPT Codex 5.3
   - `sonnet` files → Use Claude Sonnet 4.5

2. **Follow the sequence**: Complete Part A before Part B in split phases

3. **Read hand-off docs**: Always check for `PHASE<N>-HANDOFF-TO-<MODEL>.md` files

---

## Model Responsibilities Summary

### Claude Opus 4.5
- **Strengths**: Deep reasoning, architecture, complex algorithms, optimization
- **Phases**: 0, 4A, 6A, 8A, 9
- **Tasks**: System design, orbital mechanics, clustering algorithms, security architecture, performance optimization

### GPT Codex 5.3
- **Strengths**: Code generation, API integration, implementation
- **Phases**: 1, 2, 3, 4B, 6B, 7B, 8B
- **Tasks**: Frontend development, API integrations, backend implementation, data pipelines

### Claude Sonnet 4.5
- **Strengths**: Fast iteration, cost-effective, standard implementations
- **Phases**: 5, 7A
- **Tasks**: Simple API integrations, database schema design

---

## Quick Reference

| Phase | Files | Models |
|-------|-------|--------|
| 0 | 1 file | Opus |
| 1 | 1 file | Codex |
| 2 | 1 file | Codex |
| 3 | 1 file | Codex |
| 4 | 2 files | Opus (design) + Codex (impl) |
| 5 | 1 file | Sonnet |
| 6 | 2 files | Opus (algorithms) + Codex (APIs) |
| 7 | 2 files | Sonnet (schema) + Codex (pipeline) |
| 8 | 2 files | Opus (architecture) + Codex (impl) |
| 9 | 1 file | Opus |

**Total files created**: 15 model-specific task files

---

## Notes

- All files reference the original `AI_MODEL_GUIDE.md` for model capabilities
- Split phases have clear boundaries and responsibilities
- Each file is self-contained with full context
- Hand-off documents link the split phases together
- Models know exactly what to do and what NOT to do

---

## Success Criteria for Each Model

### Opus (Architecture/Design)
- ✅ Comprehensive documentation
- ✅ All design decisions justified
- ✅ Clear hand-off to implementation team
- ❌ No code implementation

### Codex (Implementation)
- ✅ Working, typed, clean code
- ✅ All features implemented
- ✅ Tests passing
- ❌ No architecture redesign (follow Opus's design)

### Sonnet (Standard Work)
- ✅ Fast, efficient implementation
- ✅ Good code quality
- ✅ Cost-effective
- ❌ Don't overthink simple tasks

---

Created: 2024-03-24
Author: GitHub Copilot CLI (with Marcel)
Project: OSINT_Globe / WorldWatch
