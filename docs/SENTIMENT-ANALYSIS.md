# Sentiment Analysis Design

## Overview

Sentiment analysis evaluates the emotional tone of news articles and events. This helps users quickly understand whether coverage is positive, negative, or neutral, and can indicate the nature of reported events.

---

## Purpose

### Use Cases

```
┌─────────────────────────────────────────────────────────────────────┐
│                     SENTIMENT USE CASES                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  1. VISUAL ENCODING                                                  │
│     • Color-code markers by sentiment                                │
│     • Red = negative, Gray = neutral, Green = positive              │
│     • Quick visual scan of event nature                             │
│                                                                      │
│  2. FILTERING                                                        │
│     • Show only negative events (conflicts, disasters)              │
│     • Show only positive events (agreements, progress)              │
│     • Filter by sentiment range                                     │
│                                                                      │
│  3. TREND ANALYSIS                                                   │
│     • Track sentiment over time for a region                        │
│     • Detect sentiment shifts (crisis indicators)                   │
│     • Compare sentiment across regions                              │
│                                                                      │
│  4. CLUSTERING                                                       │
│     • Group similar-sentiment events                                │
│     • Identify tone patterns in coverage                            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Approach Comparison

### Option A: GDELT Tone (Recommended)

GDELT provides pre-calculated tone scores for every article.

```
GDELT Tone Score:
  Range: -10 (extremely negative) to +10 (extremely positive)
  Calculation: Based on word sentiment analysis
  Available in: GDELT GKG (Global Knowledge Graph) data
```

**Pros**:
- ✓ Pre-calculated, no processing needed
- ✓ Consistent methodology across all articles
- ✓ Available for historical data
- ✓ No API calls or cost

**Cons**:
- ✗ May not be nuanced
- ✗ Word-based, misses context
- ✗ English-centric analysis

**GDELT Tone Fields**:
```
V2Tone: Average tone, -10 to +10
V2TonePositiveScore: Positive word percentage
V2ToneNegativeScore: Negative word percentage
V2TonePolarity: Degree of emotional language
V2ToneActivityReferenceDensity: Event activity level
V2ToneSelfGroupReferenceDensity: Self/group references
```

### Option B: Client-Side NLP

Use JavaScript NLP library for sentiment analysis.

```javascript
// Using 'sentiment' npm package
import Sentiment from 'sentiment';
const analyzer = new Sentiment();

const result = analyzer.analyze('The situation is deteriorating rapidly');
// { score: -3, comparative: -0.6, tokens: [...], words: [...] }
```

**Pros**:
- ✓ Full control over analysis
- ✓ Can customize word lists
- ✓ Works offline

**Cons**:
- ✗ Requires article text (not always available)
- ✗ Processing time per article
- ✗ Less sophisticated than ML models
- ✗ English-only without translation

### Option C: Third-Party ML APIs

Use cloud-based sentiment analysis services.

```
Services:
  - Google Natural Language API
  - AWS Comprehend
  - Azure Text Analytics
  - IBM Watson NLU
```

**Pros**:
- ✓ Most accurate (ML-based)
- ✓ Multi-language support
- ✓ Entity and topic extraction

**Cons**:
- ✗ Cost per API call
- ✗ Latency
- ✗ Rate limits
- ✗ Privacy concerns (sending text to third party)

---

## Recommended Approach: GDELT Tone + Client Enhancement

### Primary: Use GDELT Tone

```javascript
function extractGDELTSentiment(gdeltRecord) {
    const tone = parseFloat(gdeltRecord.V2Tone);
    
    // Normalize to -1 to +1 range
    const normalized = tone / 10;
    
    return {
        score: normalized,
        raw: tone,
        source: 'gdelt'
    };
}
```

### Secondary: Client-Side Enhancement (Optional)

For events without GDELT tone or for custom analysis:

```javascript
import Sentiment from 'sentiment';

const analyzer = new Sentiment();

// Add domain-specific words
analyzer.registerLanguage('conflict', {
    labels: {
        'ceasefire': 2,
        'peace': 3,
        'agreement': 2,
        'attack': -3,
        'explosion': -3,
        'killed': -4,
        'wounded': -3,
        'destroyed': -3,
        'refugees': -2,
        'humanitarian': -1,
        'crisis': -2,
        'escalation': -3
    }
});

function analyzeText(text) {
    if (!text) return null;
    
    const result = analyzer.analyze(text);
    
    // Normalize to -1 to +1
    const normalized = Math.max(-1, Math.min(1, result.comparative));
    
    return {
        score: normalized,
        raw: result.score,
        comparative: result.comparative,
        source: 'client-nlp',
        positiveWords: result.positive,
        negativeWords: result.negative
    };
}
```

### Fallback Chain

```
FUNCTION getSentiment(event):
    // Priority 1: GDELT tone
    IF event.gdeltTone IS NOT NULL:
        RETURN normalizeGDELT(event.gdeltTone)
    
    // Priority 2: Client-side analysis (if text available)
    IF event.text AND event.text.length > 50:
        RETURN analyzeText(event.text)
    
    // Priority 3: Title-based analysis
    IF event.title:
        RETURN analyzeText(event.title)
    
    // Default: Neutral
    RETURN { score: 0, source: 'default' }
```

---

## Sentiment Classification

### Score Ranges

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SENTIMENT CLASSIFICATION                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│     -1.0        -0.3         0.0         +0.3        +1.0           │
│       │           │           │           │           │              │
│       ▼           ▼           ▼           ▼           ▼              │
│  ╔═════════╗ ╔═════════╗ ╔═════════╗ ╔═════════╗ ╔═════════╗       │
│  ║VERY NEG ║ ║NEGATIVE ║ ║ NEUTRAL ║ ║POSITIVE ║ ║VERY POS ║       │
│  ║   🔴    ║ ║   🟠    ║ ║   ⚪    ║ ║   🟢    ║ ║   💚    ║       │
│  ╚═════════╝ ╚═════════╝ ╚═════════╝ ╚═════════╝ ╚═════════╝       │
│                                                                      │
│  Typical:     Typical:     Typical:     Typical:     Typical:       │
│  - Attacks    - Conflicts  - Reports    - Agreements - Peace        │
│  - Deaths     - Tensions   - Updates    - Progress   - Success      │
│  - Disasters  - Warnings   - Neutral    - Cooperation               │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Classification Function

```javascript
function classifySentiment(score) {
    if (score <= -0.5) return { level: 'very_negative', label: 'Very Negative', color: '#DC2626' };
    if (score <= -0.2) return { level: 'negative', label: 'Negative', color: '#F97316' };
    if (score <= 0.2)  return { level: 'neutral', label: 'Neutral', color: '#9CA3AF' };
    if (score <= 0.5)  return { level: 'positive', label: 'Positive', color: '#22C55E' };
    return { level: 'very_positive', label: 'Very Positive', color: '#16A34A' };
}
```

---

## Visualization

### Marker Color Encoding

```javascript
function getSentimentColor(score) {
    // Interpolate between red and green through gray
    if (score < 0) {
        // Negative: Red to Gray
        const t = (score + 1);  // 0 to 1
        return interpolateColor('#DC2626', '#9CA3AF', t);
    } else {
        // Positive: Gray to Green
        const t = score;  // 0 to 1
        return interpolateColor('#9CA3AF', '#22C55E', t);
    }
}

function interpolateColor(color1, color2, t) {
    const r1 = parseInt(color1.slice(1, 3), 16);
    const g1 = parseInt(color1.slice(3, 5), 16);
    const b1 = parseInt(color1.slice(5, 7), 16);
    
    const r2 = parseInt(color2.slice(1, 3), 16);
    const g2 = parseInt(color2.slice(3, 5), 16);
    const b2 = parseInt(color2.slice(5, 7), 16);
    
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const b = Math.round(b1 + (b2 - b1) * t);
    
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
```

### Cesium Entity Styling

```javascript
function createEventMarker(event) {
    const sentiment = getSentiment(event);
    const color = Cesium.Color.fromCssColorString(getSentimentColor(sentiment.score));
    
    return viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(event.lon, event.lat),
        point: {
            pixelSize: 8,
            color: color,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1
        },
        properties: {
            sentiment: sentiment.score,
            sentimentLevel: classifySentiment(sentiment.score).level
        }
    });
}
```

### Info Panel Display

```html
<div class="event-sentiment">
    <div class="sentiment-bar">
        <div class="sentiment-indicator" style="left: ${(sentiment + 1) * 50}%"></div>
    </div>
    <div class="sentiment-label">
        <span class="sentiment-icon">${getEmojiForSentiment(sentiment)}</span>
        <span class="sentiment-text">${getSentimentLabel(sentiment)}</span>
        <span class="sentiment-score">(${sentiment.toFixed(2)})</span>
    </div>
</div>
```

```css
.sentiment-bar {
    width: 100%;
    height: 8px;
    background: linear-gradient(to right, #DC2626, #9CA3AF, #22C55E);
    border-radius: 4px;
    position: relative;
}

.sentiment-indicator {
    position: absolute;
    width: 12px;
    height: 12px;
    background: white;
    border: 2px solid #333;
    border-radius: 50%;
    top: -2px;
    transform: translateX(-50%);
}
```

---

## Sentiment Filtering

### Filter UI

```
┌─────────────────────────────────────────────┐
│           SENTIMENT FILTER                   │
├─────────────────────────────────────────────┤
│                                              │
│  Show:                                       │
│  ☑ Very Negative  🔴 (128 events)           │
│  ☑ Negative       🟠 (456 events)           │
│  ☑ Neutral        ⚪ (1,203 events)         │
│  ☐ Positive       🟢 (89 events)            │
│  ☐ Very Positive  💚 (12 events)            │
│                                              │
│  ─────────────────────────────────────────  │
│                                              │
│  Range: [-0.8 ════════●════ +0.2]           │
│                                              │
└─────────────────────────────────────────────┘
```

### Filter Implementation

```javascript
const sentimentFilter = {
    enabledLevels: new Set(['very_negative', 'negative', 'neutral']),
    minScore: -1.0,
    maxScore: 1.0
};

function filterBySentiment(events, filter) {
    return events.filter(event => {
        const sentiment = getSentiment(event);
        const level = classifySentiment(sentiment.score).level;
        
        // Check level filter
        if (!filter.enabledLevels.has(level)) {
            return false;
        }
        
        // Check range filter
        if (sentiment.score < filter.minScore || sentiment.score > filter.maxScore) {
            return false;
        }
        
        return true;
    });
}
```

---

## Trend Analysis

### Regional Sentiment Over Time

```javascript
function calculateSentimentTrend(events, regionBounds, timeWindowDays) {
    const cutoff = Date.now() - (timeWindowDays * 24 * 60 * 60 * 1000);
    
    // Filter to region and time
    const relevantEvents = events.filter(e =>
        e.timestamp > cutoff &&
        isInBounds(e, regionBounds)
    );
    
    // Group by day
    const byDay = groupBy(relevantEvents, e => 
        new Date(e.timestamp).toISOString().split('T')[0]
    );
    
    // Calculate daily averages
    const trend = Object.entries(byDay).map(([date, dayEvents]) => ({
        date,
        avgSentiment: average(dayEvents.map(e => getSentiment(e).score)),
        eventCount: dayEvents.length
    }));
    
    return trend.sort((a, b) => a.date.localeCompare(b.date));
}
```

### Sentiment Shift Detection

```javascript
function detectSentimentShift(trend, threshold = 0.3) {
    const shifts = [];
    
    for (let i = 1; i < trend.length; i++) {
        const prev = trend[i - 1].avgSentiment;
        const curr = trend[i].avgSentiment;
        const change = curr - prev;
        
        if (Math.abs(change) >= threshold) {
            shifts.push({
                date: trend[i].date,
                from: prev,
                to: curr,
                change,
                direction: change > 0 ? 'improving' : 'worsening'
            });
        }
    }
    
    return shifts;
}
```

---

## Domain-Specific Adjustments

### Conflict/News Word Lists

```javascript
const DOMAIN_WORDS = {
    conflict: {
        negative: {
            // Violence
            'killed': -4, 'dead': -4, 'death': -3, 'casualties': -3,
            'wounded': -3, 'injured': -2, 'victims': -2,
            
            // Military action
            'attack': -3, 'strike': -3, 'bombing': -4, 'shelling': -3,
            'invasion': -4, 'assault': -3, 'offensive': -2,
            
            // Destruction
            'destroyed': -3, 'devastated': -3, 'razed': -3,
            'damage': -2, 'rubble': -2,
            
            // Crisis
            'crisis': -2, 'emergency': -2, 'catastrophe': -4,
            'disaster': -3, 'chaos': -2,
            
            // Displacement
            'refugees': -2, 'displaced': -2, 'fled': -2, 'evacuated': -2
        },
        
        positive: {
            // Peace
            'peace': 3, 'ceasefire': 3, 'truce': 2, 'armistice': 2,
            
            // Diplomacy
            'agreement': 2, 'treaty': 2, 'deal': 1, 'talks': 1,
            'negotiations': 1, 'diplomacy': 1,
            
            // Resolution
            'resolved': 2, 'settled': 2, 'ended': 1,
            
            // Aid
            'aid': 1, 'relief': 1, 'humanitarian': 1, 'rescue': 1,
            'saved': 2, 'protected': 1
        }
    }
};
```

### Apply Domain Words

```javascript
function enhanceSentimentAnalyzer(analyzer) {
    // Register conflict domain words
    for (const [word, score] of Object.entries(DOMAIN_WORDS.conflict.negative)) {
        analyzer.registerWord(word, score);
    }
    for (const [word, score] of Object.entries(DOMAIN_WORDS.conflict.positive)) {
        analyzer.registerWord(word, score);
    }
    
    return analyzer;
}
```

---

## Data Structure

### Event Sentiment Record

```typescript
interface EventSentiment {
    eventId: string;
    
    // Scores
    score: number;           // -1 to +1 normalized
    rawScore: number;        // Original score
    confidence: number;      // 0 to 1
    
    // Classification
    level: SentimentLevel;
    label: string;
    
    // Source
    source: 'gdelt' | 'client-nlp' | 'api' | 'default';
    
    // Details (if analyzed client-side)
    positiveWords?: string[];
    negativeWords?: string[];
    
    // Metadata
    analyzedAt: number;
}

type SentimentLevel = 'very_negative' | 'negative' | 'neutral' | 'positive' | 'very_positive';
```

---

## Performance Considerations

### Caching

```javascript
const sentimentCache = new Map();

function getSentimentCached(event) {
    const cacheKey = event.id;
    
    if (sentimentCache.has(cacheKey)) {
        return sentimentCache.get(cacheKey);
    }
    
    const sentiment = getSentiment(event);
    sentimentCache.set(cacheKey, sentiment);
    
    return sentiment;
}
```

### Batch Processing

```javascript
async function batchAnalyzeSentiment(events) {
    const results = new Map();
    const toAnalyze = [];
    
    // Check cache
    for (const event of events) {
        const cached = sentimentCache.get(event.id);
        if (cached) {
            results.set(event.id, cached);
        } else {
            toAnalyze.push(event);
        }
    }
    
    // Analyze remaining
    for (const event of toAnalyze) {
        const sentiment = getSentiment(event);
        sentimentCache.set(event.id, sentiment);
        results.set(event.id, sentiment);
    }
    
    return results;
}
```

---

## Summary

### Recommended Implementation

1. **Primary source**: GDELT V2Tone (pre-calculated)
2. **Normalization**: Scale to -1 to +1 range
3. **Classification**: 5 levels (very negative to very positive)
4. **Visualization**: Color-coded markers (red → gray → green)
5. **Filtering**: By level and score range
6. **Enhancement**: Domain-specific word lists for conflict news

### Key Formulas

```
Normalized Score = GDELT_Tone / 10    (clamped to [-1, +1])

Classification:
  score ≤ -0.5  →  Very Negative
  score ≤ -0.2  →  Negative
  score ≤ +0.2  →  Neutral
  score ≤ +0.5  →  Positive
  score > +0.5  →  Very Positive
```

### Future Enhancements

1. Multi-language sentiment (translate then analyze)
2. Aspect-based sentiment (sentiment per entity)
3. ML-based classification for higher accuracy
4. Sentiment trend alerts
