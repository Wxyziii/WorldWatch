# PHASE 6A — News & Conflicts Clustering Design (Claude Opus 4.5)

**🤖 YOUR ROLE**: You are Claude Opus 4.5, designing advanced clustering algorithms for geotagged news events and conflict data.

**⚠️ CRITICAL**: Focus on ALGORITHM DESIGN for spatial clustering, geocoding strategies, and hotspot detection. Do NOT implement code.

---

## Your Responsibilities

### 1. Event Clustering Algorithm Design
**Your task**: Design spatial clustering for dense event areas

Create `docs/EVENT-CLUSTERING.md`:

**Problem**:
- 100+ news events in same city (e.g., Kyiv, Gaza)
- Can't display all markers (overlapping, performance)
- Need intelligent clustering

**Clustering approaches to evaluate**:

**A. Grid-Based Clustering**:
- Divide map into grid cells
- Group events in same cell
- Pros: Fast, simple, consistent
- Cons: Arbitrary boundaries

**B. Distance-Based Clustering (DBSCAN)**:
- Group events within radius threshold
- Pros: Natural clusters, handles varying density
- Cons: More complex, parameter tuning

**C. K-Means Clustering**:
- Partition into K clusters
- Pros: Well-understood algorithm
- Cons: Need to know K beforehand

**Recommendation**: Which algorithm and why?

**Clustering parameters**:
- Minimum cluster size (e.g., 3 events)
- Maximum cluster radius (e.g., 50km)
- Zoom-dependent thresholds:
  - Zoomed out (world view): 200km radius
  - Medium zoom (country): 50km radius
  - Zoomed in (city): 10km radius
  - Very close: No clustering

**Performance considerations**:
- Should run in <100ms for 5000 events
- Consider Web Worker for heavy calculations
- Cache clusters (recalculate on zoom change)

### 2. Geocoding Strategy Design
**Your task**: Design geocoding system for news articles

Create `docs/GEOCODING-STRATEGY.md`:

**Challenge**: News articles mention locations but don't have coordinates

**Geocoding sources** (evaluate trade-offs):
1. **OpenStreetMap Nominatim** (free, rate-limited)
2. **Google Geocoding API** (paid, accurate)
3. **Mapbox Geocoding** (paid, good free tier)
4. **GDELT built-in locations** (pre-geocoded)

**Caching strategy**:
- Store geocoded locations in database
- Key: location string → coordinates
- Avoid repeated API calls for same location
- Cache hit rate goal: >90%

**Ambiguity handling**:
- "Paris" → Paris, France or Paris, Texas?
- Use context clues (country in article)
- Prefer larger/more significant locations
- Flag ambiguous results for review

**Geocoding pipeline**:
```
1. Extract location from article text
2. Check cache (database lookup)
3. If cached → return coordinates
4. If not cached → call geocoding API
5. Store in cache
6. Return coordinates
```

**Rate limiting**:
- Nominatim: 1 request/second
- Implement queue system
- Batch geocoding for efficiency

### 3. Hotspot Detection Algorithm
**Your task**: Identify high-activity conflict zones

Create `docs/HOTSPOT-DETECTION.md`:

**Hotspot definition**: Geographic area with unusually high event density

**Algorithm design**:

**Input**: List of events with coordinates and timestamps

**Output**: Hotspot regions with severity scores

**Approach**:
1. **Spatial Density Calculation**:
   - For each point, count events within radius R
   - Radius varies by event type (conflicts: 100km, news: 50km)
   
2. **Temporal Weighting**:
   - Recent events weighted higher
   - Exponential decay: `weight = e^(-days/30)`
   
3. **Severity Scoring**:
   ```
   severity = event_count × avg_weight × event_importance
   ```
   
4. **Hotspot Classification**:
   - Low: 10-30 events/month
   - Medium: 30-100 events/month
   - High: 100-500 events/month
   - Critical: 500+ events/month

**Heatmap visualization**:
- Use Cesium heatmap entity
- Color gradient: green → yellow → red
- Intensity based on severity score
- Update daily (not real-time)

**Known hotspots to test** (as of 2024):
- Ukraine (ongoing conflict)
- Gaza Strip
- Myanmar
- Yemen
- Sudan
- Afghanistan

### 4. Sentiment Analysis Design
**Your task**: Design sentiment scoring system

Create `docs/SENTIMENT-ANALYSIS.md`:

**Purpose**: Gauge article tone (positive, neutral, negative)

**Approaches**:

**Option A: GDELT Tone**
- GDELT provides tone score (-10 to +10)
- Use as-is or normalize to -1 to +1
- Pros: Pre-calculated, fast
- Cons: May not be accurate

**Option B: Client-side NLP**
- Use lightweight NLP library (sentiment.js)
- Analyze article text
- Pros: More control
- Cons: Slower, requires article text

**Option C: Third-party API**
- Google Natural Language API
- AWS Comprehend
- Pros: Most accurate
- Cons: Cost, API calls

**Recommendation**: Start with GDELT tone, enhance later if needed

**Visualization**:
- Marker color reflects sentiment:
  - Green: Positive (>0.3)
  - Gray: Neutral (-0.3 to 0.3)
  - Red: Negative (<-0.3)
- Info panel shows sentiment score

### 5. Timeline Feature Design
**Your task**: Design event timeline system

Create `docs/TIMELINE-DESIGN.md`:

**Purpose**: Visualize events over time, replay historical data

**UI Components**:
- Horizontal timeline (bottom panel)
- Time range selector (drag handles)
- Play/pause button
- Speed controls (1x, 2x, 5x, 10x)
- Date jump (click to specific date)

**Data structure**:
```typescript
interface TimelineEvent {
  id: string;
  timestamp: number;
  position: [number, number];
  type: EventType;
}
```

**Time buckets**:
- Group events into time buckets (hourly, daily, weekly)
- Show event count per bucket
- Aggregate for performance

**Animation**:
- Start at earliest date
- Increment time based on playback speed
- Show/hide events based on timestamp
- Smooth transitions

**Performance**:
- Don't animate >1000 events simultaneously
- Pre-calculate animation frames
- Use Web Worker for heavy calculations

### 6. Event Deduplication Strategy
**Your task**: Handle duplicate news articles

Create `docs/DEDUPLICATION.md`:

**Problem**: Same event reported by multiple sources

**Deduplication approach**:

**Similarity detection**:
- Title similarity (Levenshtein distance)
- Location match (within 10km)
- Time match (within 6 hours)
- Threshold: >80% similarity → duplicate

**Merging strategy**:
- Keep highest-quality source
- Merge properties (e.g., combine sources list)
- Maintain reference count

**Quality ranking**:
1. Official sources (Reuters, AP) > social media
2. Articles with images > text-only
3. Longer articles > short snippets
4. Verified sources > unverified

---

## Deliverables

Create these documentation files:

1. `docs/EVENT-CLUSTERING.md` - Clustering algorithm design
2. `docs/GEOCODING-STRATEGY.md` - Geocoding system design
3. `docs/HOTSPOT-DETECTION.md` - Hotspot algorithm design
4. `docs/SENTIMENT-ANALYSIS.md` - Sentiment scoring design
5. `docs/TIMELINE-DESIGN.md` - Timeline feature design
6. `docs/DEDUPLICATION.md` - Deduplication strategy

---

## Success Criteria

- [ ] Clustering algorithm chosen with justification
- [ ] Geocoding strategy designed with caching
- [ ] Hotspot detection algorithm specified
- [ ] Sentiment analysis approach chosen
- [ ] Timeline feature designed
- [ ] Deduplication strategy documented

---

## Hand-off Document

Create **`PHASE6-HANDOFF-TO-CODEX.md`**:
- Clustering algorithm specification
- Geocoding implementation notes
- Hotspot calculation formula
- Timeline data structures
- Performance requirements
- Testing scenarios

---

## Your Thinking Process

1. **Analyze scale**: 5000+ events, real-time updates
2. **Design for performance**: Clustering must be fast
3. **Handle ambiguity**: Geocoding isn't perfect
4. **Plan visualization**: How will users interact?
5. **Consider edge cases**: Duplicate detection, missing data

---

## Next Step

Hand off to **GPT Codex 5.3** (Phase 6B) for API integration and implementation.

**Your output should be detailed algorithm designs, not code.**
