# Monitoring & Observability

## Overview

Comprehensive monitoring using Prometheus metrics, Grafana dashboards, health checks, and alerting. This document defines the observability strategy for OSINT Globe to ensure reliability and quick incident response.

---

## Monitoring Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        MONITORING ARCHITECTURE                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐                       │
│   │  API Server │   │  API Server │   │  API Server │                       │
│   │    :3000    │   │    :3000    │   │    :3000    │                       │
│   │  /metrics   │   │  /metrics   │   │  /metrics   │                       │
│   └──────┬──────┘   └──────┬──────┘   └──────┬──────┘                       │
│          │                 │                 │                               │
│          └─────────────────┼─────────────────┘                              │
│                            │                                                 │
│                            ▼                                                 │
│              ┌────────────────────────┐                                     │
│              │      PROMETHEUS        │                                     │
│              │   (metrics scraping)   │                                     │
│              │    15s intervals       │                                     │
│              └───────────┬────────────┘                                     │
│                          │                                                   │
│          ┌───────────────┼───────────────┐                                  │
│          │               │               │                                  │
│          ▼               ▼               ▼                                  │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                          │
│   │   GRAFANA   │ │ ALERTMANAGER│ │    LOKI     │                          │
│   │ (dashboards)│ │  (alerts)   │ │   (logs)    │                          │
│   └─────────────┘ └──────┬──────┘ └─────────────┘                          │
│                          │                                                   │
│                          ▼                                                   │
│              ┌────────────────────────┐                                     │
│              │   NOTIFICATION TARGETS │                                     │
│              │  • Slack               │                                     │
│              │  • PagerDuty           │                                     │
│              │  • Email               │                                     │
│              └────────────────────────┘                                     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Health Checks

### Health Check Endpoints

```typescript
// Basic liveness check - is the process running?
router.get('/health/live', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Readiness check - can the service handle requests?
router.get('/health/ready', async (req, res) => {
    const checks = await runHealthChecks();
    
    const allHealthy = Object.values(checks).every(c => c.status === 'healthy');
    const status = allHealthy ? 200 : 503;
    
    res.status(status).json({
        status: allHealthy ? 'ready' : 'not_ready',
        timestamp: new Date().toISOString(),
        checks
    });
});

// Detailed health check
async function runHealthChecks(): Promise<Record<string, HealthCheckResult>> {
    const results: Record<string, HealthCheckResult> = {};
    
    // Database check
    results.database = await checkDatabase();
    
    // Redis check
    results.redis = await checkRedis();
    
    // External services check
    results.opensky = await checkExternalService('OpenSky', 'https://opensky-network.org/api/states/all?lamin=0&lamax=1&lomin=0&lomax=1');
    
    // Disk space check
    results.disk = await checkDiskSpace();
    
    // Memory check
    results.memory = checkMemory();
    
    return results;
}
```

### Health Check Implementation

```typescript
interface HealthCheckResult {
    status: 'healthy' | 'degraded' | 'unhealthy';
    latency?: number;
    message?: string;
    lastCheck: string;
}

async function checkDatabase(): Promise<HealthCheckResult> {
    const start = Date.now();
    try {
        await db.$queryRaw`SELECT 1`;
        return {
            status: 'healthy',
            latency: Date.now() - start,
            lastCheck: new Date().toISOString()
        };
    } catch (error) {
        return {
            status: 'unhealthy',
            message: 'Database connection failed',
            lastCheck: new Date().toISOString()
        };
    }
}

async function checkRedis(): Promise<HealthCheckResult> {
    const start = Date.now();
    try {
        await redis.ping();
        return {
            status: 'healthy',
            latency: Date.now() - start,
            lastCheck: new Date().toISOString()
        };
    } catch (error) {
        return {
            status: 'unhealthy',
            message: 'Redis connection failed',
            lastCheck: new Date().toISOString()
        };
    }
}

function checkMemory(): HealthCheckResult {
    const used = process.memoryUsage();
    const heapUsedMB = Math.round(used.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(used.heapTotal / 1024 / 1024);
    const percentUsed = (heapUsedMB / heapTotalMB) * 100;
    
    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (percentUsed > 90) status = 'unhealthy';
    else if (percentUsed > 75) status = 'degraded';
    
    return {
        status,
        message: `Heap: ${heapUsedMB}MB / ${heapTotalMB}MB (${percentUsed.toFixed(1)}%)`,
        lastCheck: new Date().toISOString()
    };
}
```

---

## Prometheus Metrics

### Metric Types

```typescript
import { Counter, Gauge, Histogram, Registry } from 'prom-client';

// Create registry
const register = new Registry();

// Default metrics (CPU, memory, event loop)
const collectDefaultMetrics = require('prom-client').collectDefaultMetrics;
collectDefaultMetrics({ register });

// Custom metrics
const metrics = {
    // HTTP metrics
    httpRequestsTotal: new Counter({
        name: 'http_requests_total',
        help: 'Total HTTP requests',
        labelNames: ['method', 'path', 'status'],
        registers: [register]
    }),
    
    httpRequestDuration: new Histogram({
        name: 'http_request_duration_seconds',
        help: 'HTTP request duration in seconds',
        labelNames: ['method', 'path', 'status'],
        buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
        registers: [register]
    }),
    
    // Business metrics
    activeConnections: new Gauge({
        name: 'websocket_connections_active',
        help: 'Number of active WebSocket connections',
        registers: [register]
    }),
    
    aircraftTracked: new Gauge({
        name: 'aircraft_tracked_total',
        help: 'Number of aircraft currently being tracked',
        registers: [register]
    }),
    
    eventsProcessed: new Counter({
        name: 'events_processed_total',
        help: 'Total events processed',
        labelNames: ['type', 'source'],
        registers: [register]
    }),
    
    // External service metrics
    externalApiCalls: new Counter({
        name: 'external_api_calls_total',
        help: 'Total external API calls',
        labelNames: ['service', 'status'],
        registers: [register]
    }),
    
    externalApiLatency: new Histogram({
        name: 'external_api_latency_seconds',
        help: 'External API call latency',
        labelNames: ['service'],
        buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
        registers: [register]
    }),
    
    // Cache metrics
    cacheHits: new Counter({
        name: 'cache_hits_total',
        help: 'Cache hit count',
        labelNames: ['cache'],
        registers: [register]
    }),
    
    cacheMisses: new Counter({
        name: 'cache_misses_total',
        help: 'Cache miss count',
        labelNames: ['cache'],
        registers: [register]
    }),
    
    // Database metrics
    dbQueryDuration: new Histogram({
        name: 'db_query_duration_seconds',
        help: 'Database query duration',
        labelNames: ['operation'],
        buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
        registers: [register]
    }),
    
    dbConnectionPool: new Gauge({
        name: 'db_connection_pool_size',
        help: 'Database connection pool size',
        labelNames: ['state'],  // active, idle, waiting
        registers: [register]
    })
};

// Expose /metrics endpoint
router.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
});
```

### Metric Collection Middleware

```typescript
// HTTP metrics middleware
function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    
    res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        const path = getRoutePath(req);
        const labels = {
            method: req.method,
            path,
            status: res.statusCode.toString()
        };
        
        metrics.httpRequestsTotal.inc(labels);
        metrics.httpRequestDuration.observe(labels, duration);
    });
    
    next();
}

// Normalize path to avoid high cardinality
function getRoutePath(req: Request): string {
    // Use route pattern, not actual path
    if (req.route) {
        return req.route.path;
    }
    
    // Fall back to normalized path
    return req.path
        .replace(/\/[0-9a-f-]{36}/gi, '/:id')  // UUIDs
        .replace(/\/\d+/g, '/:id');             // Numeric IDs
}

// External service wrapper
async function callExternalServiceWithMetrics<T>(
    serviceName: string,
    operation: () => Promise<T>
): Promise<T> {
    const start = Date.now();
    
    try {
        const result = await operation();
        const duration = (Date.now() - start) / 1000;
        
        metrics.externalApiCalls.inc({ service: serviceName, status: 'success' });
        metrics.externalApiLatency.observe({ service: serviceName }, duration);
        
        return result;
    } catch (error) {
        metrics.externalApiCalls.inc({ service: serviceName, status: 'error' });
        throw error;
    }
}
```

---

## Grafana Dashboards

### Main Dashboard Panels

```json
{
    "dashboard": {
        "title": "OSINT Globe - Overview",
        "panels": [
            {
                "title": "Request Rate",
                "type": "graph",
                "targets": [{
                    "expr": "rate(http_requests_total[5m])",
                    "legendFormat": "{{method}} {{path}}"
                }]
            },
            {
                "title": "Request Latency (p99)",
                "type": "graph",
                "targets": [{
                    "expr": "histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))",
                    "legendFormat": "p99 latency"
                }]
            },
            {
                "title": "Error Rate",
                "type": "graph",
                "targets": [{
                    "expr": "rate(http_requests_total{status=~\"5..\"}[5m]) / rate(http_requests_total[5m]) * 100",
                    "legendFormat": "Error %"
                }]
            },
            {
                "title": "Active WebSocket Connections",
                "type": "stat",
                "targets": [{
                    "expr": "websocket_connections_active"
                }]
            },
            {
                "title": "Aircraft Being Tracked",
                "type": "stat",
                "targets": [{
                    "expr": "aircraft_tracked_total"
                }]
            },
            {
                "title": "Cache Hit Rate",
                "type": "gauge",
                "targets": [{
                    "expr": "rate(cache_hits_total[5m]) / (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m])) * 100"
                }]
            },
            {
                "title": "External API Latency",
                "type": "graph",
                "targets": [{
                    "expr": "histogram_quantile(0.95, rate(external_api_latency_seconds_bucket[5m]))",
                    "legendFormat": "{{service}}"
                }]
            },
            {
                "title": "Database Query Latency",
                "type": "heatmap",
                "targets": [{
                    "expr": "rate(db_query_duration_seconds_bucket[5m])"
                }]
            }
        ]
    }
}
```

### Key Dashboard Sections

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          GRAFANA DASHBOARD LAYOUT                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ROW 1: OVERVIEW                                                             │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  │  Request/sec │ │   Error %    │ │   P99 Lat    │ │    Uptime    │        │
│  │    1,245     │ │    0.02%     │ │    125ms     │ │   99.99%     │        │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘        │
│                                                                              │
│  ROW 2: REAL-TIME DATA                                                       │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  │   Aircraft   │ │    Ships     │ │   Events     │ │  WS Conns    │        │
│  │   12,456     │ │    3,892     │ │     847      │ │    1,250     │        │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘        │
│                                                                              │
│  ROW 3: PERFORMANCE GRAPHS                                                   │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │  Request Latency (p50, p95, p99)                                  │       │
│  │  ▂▃▄▅▆▇█▇▆▅▄▃▂▃▄▅▆▇█▇▆▅▄▃▂▃▄▅▆▇█▇▆▅▄▃▂                          │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  ROW 4: EXTERNAL SERVICES                                                    │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │  External API Status                                              │       │
│  │  OpenSky: ✓  GDELT: ✓  Nominatim: ✓  CelesTrak: ✓                │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  ROW 5: INFRASTRUCTURE                                                       │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐                │
│  │   CPU Usage     │ │  Memory Usage   │ │   Disk Usage    │                │
│  │  ▂▃▄▅▆▇█▇▆▅▄   │ │  ▂▃▄▅▆▇█▇▆▅▄   │ │  ▂▃▄▅▆▇█▇▆▅▄   │                │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘                │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Alerting Rules

### Prometheus Alert Rules

```yaml
# prometheus/alerts.yml
groups:
  - name: osint-globe-critical
    rules:
      # High error rate
      - alert: HighErrorRate
        expr: |
          (
            sum(rate(http_requests_total{status=~"5.."}[5m]))
            /
            sum(rate(http_requests_total[5m]))
          ) * 100 > 5
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value | printf \"%.2f\" }}%"
          
      # Service down
      - alert: ServiceDown
        expr: up{job="osint-globe-api"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "OSINT Globe API is down"
          
      # Database connection issues
      - alert: DatabaseConnectionFailed
        expr: pg_up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Database connection lost"
          
  - name: osint-globe-warning
    rules:
      # High latency
      - alert: HighLatency
        expr: |
          histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High API latency"
          description: "P99 latency is {{ $value | printf \"%.2f\" }}s"
          
      # Low cache hit rate
      - alert: LowCacheHitRate
        expr: |
          (
            rate(cache_hits_total[5m])
            /
            (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m]))
          ) * 100 < 70
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Cache hit rate is low"
          description: "Hit rate is {{ $value | printf \"%.1f\" }}%"
          
      # External service degradation
      - alert: ExternalServiceDegraded
        expr: |
          histogram_quantile(0.95, rate(external_api_latency_seconds_bucket[5m])) > 5
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "External service {{ $labels.service }} is slow"
          
      # High memory usage
      - alert: HighMemoryUsage
        expr: |
          (
            process_resident_memory_bytes
            /
            node_memory_MemTotal_bytes
          ) * 100 > 85
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage"
          description: "Memory usage is {{ $value | printf \"%.1f\" }}%"
          
      # WebSocket connection spike
      - alert: WebSocketConnectionSpike
        expr: |
          increase(websocket_connections_active[5m]) > 500
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Sudden increase in WebSocket connections"
```

### Alertmanager Configuration

```yaml
# alertmanager/config.yml
global:
  resolve_timeout: 5m
  slack_api_url: 'https://hooks.slack.com/services/XXX'

route:
  receiver: 'default'
  group_by: ['alertname', 'severity']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  
  routes:
    - match:
        severity: critical
      receiver: 'pagerduty-critical'
      continue: true
      
    - match:
        severity: critical
      receiver: 'slack-critical'
      
    - match:
        severity: warning
      receiver: 'slack-warnings'

receivers:
  - name: 'default'
    slack_configs:
      - channel: '#osint-alerts'
        
  - name: 'slack-critical'
    slack_configs:
      - channel: '#osint-alerts-critical'
        color: 'danger'
        title: '🚨 CRITICAL: {{ .GroupLabels.alertname }}'
        text: '{{ .CommonAnnotations.description }}'
        
  - name: 'slack-warnings'
    slack_configs:
      - channel: '#osint-alerts'
        color: 'warning'
        title: '⚠️ WARNING: {{ .GroupLabels.alertname }}'
        text: '{{ .CommonAnnotations.description }}'
        
  - name: 'pagerduty-critical'
    pagerduty_configs:
      - service_key: 'YOUR_PAGERDUTY_KEY'
        severity: critical
```

---

## Logging Integration

### Structured Logging with Loki

```typescript
import pino from 'pino';

const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    formatters: {
        level: (label) => ({ level: label })
    },
    base: {
        service: 'osint-globe-api',
        environment: process.env.NODE_ENV,
        version: process.env.APP_VERSION,
        hostname: os.hostname()
    }
});

// Log with request context
function createRequestLogger(req: Request) {
    return logger.child({
        requestId: req.headers['x-request-id'],
        userId: req.user?.id,
        method: req.method,
        path: req.path
    });
}
```

### Promtail Configuration

```yaml
# promtail/config.yml
server:
  http_listen_port: 9080

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  - job_name: osint-globe
    static_configs:
      - targets:
          - localhost
        labels:
          job: osint-globe
          __path__: /var/log/osint-globe/*.log
    pipeline_stages:
      - json:
          expressions:
            level: level
            requestId: requestId
            userId: userId
            event: event
      - labels:
          level:
          event:
      - timestamp:
          source: time
          format: RFC3339Nano
```

---

## SLIs/SLOs

### Service Level Indicators

| SLI | Target | Measurement |
|-----|--------|-------------|
| Availability | 99.9% | `sum(up) / count(up)` |
| Latency (p99) | < 500ms | `histogram_quantile(0.99, ...)` |
| Error Rate | < 0.1% | `rate(5xx) / rate(total)` |
| Throughput | > 1000 req/s | `rate(requests[1m])` |

### Service Level Objectives

```yaml
# SLO definitions
slos:
  - name: api_availability
    description: "API should be available 99.9% of the time"
    target: 99.9
    window: 30d
    indicator:
      good: up == 1
      total: count(up)
      
  - name: api_latency
    description: "99% of requests should complete within 500ms"
    target: 99.0
    window: 30d
    indicator:
      good: http_request_duration_seconds < 0.5
      total: http_requests_total
      
  - name: api_success_rate
    description: "99.9% of requests should succeed"
    target: 99.9
    window: 30d
    indicator:
      good: http_requests_total{status!~"5.."}
      total: http_requests_total
```

---

## Summary

### Key Metrics to Monitor

| Category | Metric | Alert Threshold |
|----------|--------|-----------------|
| Availability | Up/Down | Down > 1m |
| Latency | P99 response time | > 2s for 5m |
| Errors | 5xx error rate | > 5% for 2m |
| Saturation | CPU usage | > 85% for 10m |
| Saturation | Memory usage | > 85% for 10m |
| External | API latency | > 5s for 5m |
| Business | WebSocket connections | Sudden spike |
| Business | Aircraft tracked | Drop > 50% |

### Monitoring Stack

| Component | Purpose | Port |
|-----------|---------|------|
| Prometheus | Metrics collection | 9090 |
| Grafana | Dashboards | 3000 |
| Alertmanager | Alert routing | 9093 |
| Loki | Log aggregation | 3100 |
| Promtail | Log shipping | 9080 |
