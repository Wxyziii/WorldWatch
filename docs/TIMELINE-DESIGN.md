# Timeline Feature Design

## Overview

The timeline feature allows users to visualize events over time, filter by date range, and replay historical data. This is essential for understanding how situations evolve and for analyzing patterns in news and conflict data.

---

## UI Components

### Layout

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CESIUM GLOBE                                    │
│                                                                              │
│                         [Events displayed on globe]                          │
│                                                                              │
│                                                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                          TIMELINE CONTROL PANEL                              │
│                                                                              │
│  ◀◀  ◀  ▶  ▶▶    1x ▾   │  2024-01-15  to  2024-03-20  │  📅             │
│                                                                              │
│  ──●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━●──      │
│   Jan        Feb              Mar               Apr            May           │
│                  ▲ Current position                                          │
│  ├──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┤          │
│    12  8  15 23  31  8  19 27 11 21    ← Event counts per day              │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Component Breakdown

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         TIMELINE COMPONENTS                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. PLAYBACK CONTROLS                                                    │
│     ┌────────────────────────────────┐                                  │
│     │  ◀◀   ◀   ▶   ▶▶    1x ▾      │                                  │
│     │  │    │   │   │      │        │                                   │
│     │  │    │   │   │      └── Speed selector (0.5x, 1x, 2x, 5x, 10x)  │
│     │  │    │   │   └───────── Jump forward (1 day/week)               │
│     │  │    │   └───────────── Play/Pause                               │
│     │  │    └───────────────── Step backward (1 hour/day)              │
│     │  └────────────────────── Jump backward (1 day/week)              │
│     └────────────────────────────────┘                                  │
│                                                                          │
│  2. DATE RANGE SELECTOR                                                  │
│     ┌────────────────────────────────┐                                  │
│     │  2024-01-15  to  2024-03-20    │                                  │
│     │  └─ Start ─┘     └── End ──┘   │                                  │
│     │  Click to open date picker     │                                  │
│     └────────────────────────────────┘                                  │
│                                                                          │
│  3. TIMELINE SCRUBBER                                                    │
│     ┌────────────────────────────────────────────────────────────┐      │
│     │  ──●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━●── │      │
│     │    ↑ Drag handles to adjust range                          │      │
│     │                    ↑                                       │      │
│     │                    Drag or click to set current position   │      │
│     └────────────────────────────────────────────────────────────┘      │
│                                                                          │
│  4. EVENT HISTOGRAM                                                      │
│     ┌────────────────────────────────────────────────────────────┐      │
│     │  █                                                         │      │
│     │  █ █     █                                                 │      │
│     │  █ █ █ █ █ █   █   █                                       │      │
│     │  █ █ █ █ █ █ █ █ █ █ █                                     │      │
│     │  ─────────────────────────────────────────                 │      │
│     │  Shows event count per time bucket                         │      │
│     └────────────────────────────────────────────────────────────┘      │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Data Structures

### Core Types

```typescript
interface TimelineState {
    // Current view
    currentTime: number;         // Unix timestamp of playhead
    viewStart: number;           // Visible range start
    viewEnd: number;             // Visible range end
    
    // Playback
    isPlaying: boolean;
    playbackSpeed: number;       // 1 = real-time, 2 = 2x speed, etc.
    playbackDirection: 1 | -1;   // 1 = forward, -1 = backward
    
    // Display
    bucketSize: BucketSize;      // Time aggregation level
    selectedRange: TimeRange | null;  // User-selected range for filtering
}

interface TimeRange {
    start: number;
    end: number;
}

type BucketSize = 'hour' | 'day' | 'week' | 'month';

interface TimelineBucket {
    start: number;               // Bucket start timestamp
    end: number;                 // Bucket end timestamp
    eventCount: number;          // Total events in bucket
    byCategory: Record<string, number>;  // Events per category
    avgSentiment: number;        // Average sentiment
}

interface TimelineEvent {
    id: string;
    timestamp: number;
    position: [number, number];  // [lat, lon]
    type: EventType;
    importance: number;
}
```

### Event Index

Efficient temporal queries:

```typescript
class TimelineIndex {
    private buckets: Map<number, TimelineBucket>;
    private events: TimelineEvent[];
    private bucketSize: number; // milliseconds
    
    constructor(bucketSizeMs: number) {
        this.bucketSize = bucketSizeMs;
        this.buckets = new Map();
        this.events = [];
    }
    
    addEvent(event: TimelineEvent) {
        const bucketKey = Math.floor(event.timestamp / this.bucketSize);
        
        if (!this.buckets.has(bucketKey)) {
            this.buckets.set(bucketKey, {
                start: bucketKey * this.bucketSize,
                end: (bucketKey + 1) * this.bucketSize,
                eventCount: 0,
                byCategory: {},
                avgSentiment: 0
            });
        }
        
        const bucket = this.buckets.get(bucketKey)!;
        bucket.eventCount++;
        bucket.byCategory[event.type] = (bucket.byCategory[event.type] || 0) + 1;
        
        this.events.push(event);
    }
    
    getEventsInRange(start: number, end: number): TimelineEvent[] {
        return this.events.filter(e => 
            e.timestamp >= start && e.timestamp <= end
        );
    }
    
    getBucketsInRange(start: number, end: number): TimelineBucket[] {
        const startBucket = Math.floor(start / this.bucketSize);
        const endBucket = Math.floor(end / this.bucketSize);
        
        const result: TimelineBucket[] = [];
        for (let key = startBucket; key <= endBucket; key++) {
            if (this.buckets.has(key)) {
                result.push(this.buckets.get(key)!);
            }
        }
        return result;
    }
}
```

---

## Playback Algorithm

### Animation Loop

```javascript
class TimelinePlayer {
    constructor(timeline, onTick) {
        this.timeline = timeline;
        this.onTick = onTick;
        this.animationFrame = null;
        this.lastFrameTime = null;
    }
    
    play() {
        this.timeline.isPlaying = true;
        this.lastFrameTime = performance.now();
        this.animate();
    }
    
    pause() {
        this.timeline.isPlaying = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }
    
    animate() {
        if (!this.timeline.isPlaying) return;
        
        const now = performance.now();
        const deltaMs = now - this.lastFrameTime;
        this.lastFrameTime = now;
        
        // Calculate time advancement
        // At 1x speed, 1 second real time = 1 hour simulation time
        const simulatedDelta = deltaMs * this.timeline.playbackSpeed * 3600;
        
        // Update current time
        this.timeline.currentTime += simulatedDelta * this.timeline.playbackDirection;
        
        // Clamp to range
        this.timeline.currentTime = Math.max(
            this.timeline.viewStart,
            Math.min(this.timeline.viewEnd, this.timeline.currentTime)
        );
        
        // Check for end of range
        if (this.timeline.currentTime >= this.timeline.viewEnd ||
            this.timeline.currentTime <= this.timeline.viewStart) {
            this.pause();
        }
        
        // Callback for UI update
        this.onTick(this.timeline.currentTime);
        
        // Next frame
        this.animationFrame = requestAnimationFrame(() => this.animate());
    }
    
    setSpeed(speed) {
        this.timeline.playbackSpeed = speed;
    }
    
    seek(timestamp) {
        this.timeline.currentTime = timestamp;
        this.onTick(timestamp);
    }
    
    stepForward(amount) {
        this.seek(this.timeline.currentTime + amount);
    }
    
    stepBackward(amount) {
        this.seek(this.timeline.currentTime - amount);
    }
}
```

### Speed Options

```javascript
const PLAYBACK_SPEEDS = [
    { label: '0.5x', value: 0.5 },
    { label: '1x', value: 1 },
    { label: '2x', value: 2 },
    { label: '5x', value: 5 },
    { label: '10x', value: 10 },
    { label: '50x', value: 50 }   // For long historical ranges
];

// At different speeds:
// 1x:  1 second real = 1 hour simulated (24 hours in 24 seconds)
// 10x: 1 second real = 10 hours simulated (24 hours in 2.4 seconds)
// 50x: 1 second real = 50 hours simulated (1 week in ~3 seconds)
```

---

## Event Visibility Logic

### Visibility Modes

```typescript
type VisibilityMode = 
    | 'cumulative'    // Show all events up to current time
    | 'window'        // Show events within a time window
    | 'instant';      // Show only events at exact current time (for animation)

interface VisibilityConfig {
    mode: VisibilityMode;
    windowSize?: number;  // For 'window' mode, in milliseconds
    fadeOut?: boolean;    // Gradually fade older events
    fadeDuration?: number; // Fade duration in milliseconds
}
```

### Visibility Calculation

```javascript
function calculateEventVisibility(event, currentTime, config) {
    const eventAge = currentTime - event.timestamp;
    
    switch (config.mode) {
        case 'cumulative':
            // Event is visible if it has occurred
            if (eventAge < 0) return { visible: false };
            
            if (config.fadeOut) {
                // Fade based on age
                const fadeRatio = Math.max(0, 1 - eventAge / config.fadeDuration);
                return { visible: true, opacity: fadeRatio };
            }
            return { visible: true, opacity: 1 };
        
        case 'window':
            // Event visible if within window
            if (eventAge < 0) return { visible: false };
            if (eventAge > config.windowSize) return { visible: false };
            
            if (config.fadeOut) {
                const fadeRatio = Math.max(0, 1 - eventAge / config.windowSize);
                return { visible: true, opacity: fadeRatio };
            }
            return { visible: true, opacity: 1 };
        
        case 'instant':
            // Event visible only at its timestamp (with tolerance)
            const tolerance = 60 * 60 * 1000; // 1 hour
            if (Math.abs(eventAge) < tolerance) {
                return { visible: true, opacity: 1 };
            }
            return { visible: false };
    }
}
```

### Batch Visibility Update

```javascript
function updateEventVisibility(events, entities, currentTime, config) {
    // Use requestAnimationFrame for smooth updates
    const batchSize = 100;
    let index = 0;
    
    function processBatch() {
        const end = Math.min(index + batchSize, events.length);
        
        for (let i = index; i < end; i++) {
            const event = events[i];
            const entity = entities.get(event.id);
            
            if (!entity) continue;
            
            const visibility = calculateEventVisibility(event, currentTime, config);
            
            entity.show = visibility.visible;
            if (visibility.visible && visibility.opacity !== undefined) {
                // Update opacity
                entity.point.color = entity.point.color.getValue().withAlpha(visibility.opacity);
            }
        }
        
        index = end;
        
        if (index < events.length) {
            requestAnimationFrame(processBatch);
        }
    }
    
    processBatch();
}
```

---

## Histogram Visualization

### Histogram Calculation

```javascript
function calculateHistogram(events, viewStart, viewEnd, bucketCount) {
    const bucketSize = (viewEnd - viewStart) / bucketCount;
    const histogram = new Array(bucketCount).fill(0);
    
    for (const event of events) {
        if (event.timestamp < viewStart || event.timestamp > viewEnd) continue;
        
        const bucketIndex = Math.floor((event.timestamp - viewStart) / bucketSize);
        if (bucketIndex >= 0 && bucketIndex < bucketCount) {
            histogram[bucketIndex]++;
        }
    }
    
    return histogram;
}
```

### Histogram Rendering (Canvas)

```javascript
function renderHistogram(canvas, histogram, currentTimeIndex) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    // Clear
    ctx.clearRect(0, 0, width, height);
    
    // Find max for scaling
    const maxCount = Math.max(...histogram, 1);
    
    // Bar dimensions
    const barWidth = width / histogram.length;
    const barGap = 1;
    
    // Draw bars
    for (let i = 0; i < histogram.length; i++) {
        const barHeight = (histogram[i] / maxCount) * height;
        const x = i * barWidth;
        const y = height - barHeight;
        
        // Color based on position relative to current time
        if (i < currentTimeIndex) {
            ctx.fillStyle = '#3B82F6'; // Blue (past)
        } else if (i === currentTimeIndex) {
            ctx.fillStyle = '#EF4444'; // Red (current)
        } else {
            ctx.fillStyle = '#9CA3AF'; // Gray (future)
        }
        
        ctx.fillRect(x + barGap/2, y, barWidth - barGap, barHeight);
    }
    
    // Draw current time indicator
    const indicatorX = currentTimeIndex * barWidth + barWidth / 2;
    ctx.beginPath();
    ctx.moveTo(indicatorX, 0);
    ctx.lineTo(indicatorX, height);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.stroke();
}
```

---

## Cesium Integration

### Using Cesium Clock

```javascript
function setupCesiumTimeline(viewer, timelineState) {
    // Configure Cesium clock
    viewer.clock.startTime = Cesium.JulianDate.fromDate(new Date(timelineState.viewStart));
    viewer.clock.stopTime = Cesium.JulianDate.fromDate(new Date(timelineState.viewEnd));
    viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date(timelineState.currentTime));
    
    // Clock settings
    viewer.clock.clockRange = Cesium.ClockRange.CLAMPED;
    viewer.clock.multiplier = timelineState.playbackSpeed * 3600; // hours per second
    
    // Enable/disable Cesium timeline widget
    viewer.timeline.zoomTo(viewer.clock.startTime, viewer.clock.stopTime);
    
    // Sync our state with Cesium clock
    viewer.clock.onTick.addEventListener(() => {
        const currentDate = Cesium.JulianDate.toDate(viewer.clock.currentTime);
        timelineState.currentTime = currentDate.getTime();
        updateEvents(timelineState.currentTime);
    });
}
```

### Time-Dynamic Entities

```javascript
function createTimelineEntity(event) {
    return viewer.entities.add({
        id: event.id,
        position: Cesium.Cartesian3.fromDegrees(event.lon, event.lat),
        point: {
            pixelSize: 8,
            color: Cesium.Color.RED
        },
        // Show only after event timestamp
        availability: new Cesium.TimeIntervalCollection([
            new Cesium.TimeInterval({
                start: Cesium.JulianDate.fromDate(new Date(event.timestamp)),
                stop: Cesium.JulianDate.fromDate(new Date(event.timestamp + 7 * 24 * 60 * 60 * 1000)) // Show for 7 days
            })
        ])
    });
}
```

---

## Performance Optimization

### Virtual Scrolling for Events

Don't render all events at once:

```javascript
class VirtualTimeline {
    constructor(events, visibleWindow) {
        this.events = events.sort((a, b) => a.timestamp - b.timestamp);
        this.visibleWindow = visibleWindow;
        this.activeEntities = new Map();
    }
    
    update(currentTime) {
        const windowStart = currentTime - this.visibleWindow / 2;
        const windowEnd = currentTime + this.visibleWindow / 2;
        
        // Find events in current window (binary search)
        const startIdx = this.binarySearchStart(windowStart);
        const endIdx = this.binarySearchEnd(windowEnd);
        
        // Remove events outside window
        for (const [id, entity] of this.activeEntities) {
            const event = this.events.find(e => e.id === id);
            if (event.timestamp < windowStart || event.timestamp > windowEnd) {
                viewer.entities.remove(entity);
                this.activeEntities.delete(id);
            }
        }
        
        // Add events in window
        for (let i = startIdx; i <= endIdx; i++) {
            const event = this.events[i];
            if (!this.activeEntities.has(event.id)) {
                const entity = createEventEntity(event);
                this.activeEntities.set(event.id, entity);
            }
        }
    }
    
    binarySearchStart(timestamp) {
        let lo = 0, hi = this.events.length - 1;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (this.events[mid].timestamp < timestamp) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }
}
```

### Throttled Updates

```javascript
const throttledUpdate = throttle((currentTime) => {
    updateEventVisibility(events, entities, currentTime, visibilityConfig);
    renderHistogram(histogramCanvas, histogram, getCurrentBucketIndex(currentTime));
}, 100); // Max 10 updates per second during playback
```

### Pre-computed Frames

For smooth playback, pre-compute visibility states:

```javascript
function precomputeFrames(events, startTime, endTime, frameCount) {
    const frames = [];
    const frameInterval = (endTime - startTime) / frameCount;
    
    for (let i = 0; i < frameCount; i++) {
        const frameTime = startTime + i * frameInterval;
        const visibleEvents = events.filter(e => 
            e.timestamp <= frameTime && 
            (frameTime - e.timestamp) < VISIBILITY_WINDOW
        );
        
        frames.push({
            time: frameTime,
            visibleIds: new Set(visibleEvents.map(e => e.id))
        });
    }
    
    return frames;
}
```

---

## User Interactions

### Scrubber Drag

```javascript
function setupScrubber(scrubberElement, timeline) {
    let isDragging = false;
    
    scrubberElement.addEventListener('mousedown', (e) => {
        isDragging = true;
        timeline.pause();
        updateFromPosition(e.clientX);
    });
    
    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        updateFromPosition(e.clientX);
    });
    
    document.addEventListener('mouseup', () => {
        isDragging = false;
    });
    
    function updateFromPosition(clientX) {
        const rect = scrubberElement.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const newTime = timeline.viewStart + ratio * (timeline.viewEnd - timeline.viewStart);
        timeline.seek(newTime);
    }
}
```

### Range Selection

```javascript
function setupRangeSelector(element, timeline) {
    const leftHandle = element.querySelector('.range-left');
    const rightHandle = element.querySelector('.range-right');
    
    setupHandle(leftHandle, (ratio) => {
        const newStart = timeline.viewStart + ratio * (timeline.viewEnd - timeline.viewStart);
        timeline.selectedRange.start = newStart;
        filterEventsToRange(timeline.selectedRange);
    });
    
    setupHandle(rightHandle, (ratio) => {
        const newEnd = timeline.viewStart + ratio * (timeline.viewEnd - timeline.viewStart);
        timeline.selectedRange.end = newEnd;
        filterEventsToRange(timeline.selectedRange);
    });
}
```

---

## Configuration

### Default Settings

```javascript
const TIMELINE_CONFIG = {
    // Display
    bucketSizes: {
        hour: 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000,
        week: 7 * 24 * 60 * 60 * 1000,
        month: 30 * 24 * 60 * 60 * 1000
    },
    defaultBucketSize: 'day',
    histogramBuckets: 50,
    
    // Visibility
    visibilityMode: 'cumulative',
    visibilityWindow: 7 * 24 * 60 * 60 * 1000, // 7 days for 'window' mode
    fadeOut: true,
    fadeDuration: 3 * 24 * 60 * 60 * 1000, // 3 days
    
    // Playback
    defaultSpeed: 1,
    availableSpeeds: [0.5, 1, 2, 5, 10, 50],
    
    // Performance
    maxVisibleEvents: 1000,
    updateThrottleMs: 100,
    precomputeFrames: false
};
```

---

## Summary

### Key Features

1. **Playback controls**: Play/pause, speed control, step forward/backward
2. **Scrubber**: Drag to seek to any point in time
3. **Range selection**: Filter events to specific date range
4. **Histogram**: Visual representation of event density over time
5. **Multiple visibility modes**: Cumulative, window, instant

### Data Flow

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  User Actions   │ →   │  Timeline State  │ →   │  Event Visibility│
│  - Play/Pause   │     │  - currentTime   │     │  - show/hide    │
│  - Scrub        │     │  - playbackSpeed │     │  - opacity      │
│  - Range select │     │  - selectedRange │     │                 │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                                                          │
                                                          ▼
                                                 ┌─────────────────┐
                                                 │  Cesium Render  │
                                                 │  - Entity visibility│
                                                 │  - Globe update │
                                                 └─────────────────┘
```

### Performance Targets

| Metric | Target |
|--------|--------|
| Update latency | < 16ms (60 FPS) |
| Max visible events | 1,000 |
| Scrub responsiveness | < 50ms |
| Memory per event | < 100 bytes |
