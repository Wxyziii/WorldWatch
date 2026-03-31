# Error Handling & Logging

## Overview

Consistent error handling and structured logging are critical for debugging, monitoring, and providing a good developer experience. This document defines error codes, response formats, logging strategies, and exception handling patterns.

---

## Error Response Format

### Standard Error Response

```typescript
interface ErrorResponse {
    error: {
        code: string;           // Machine-readable error code
        message: string;        // Human-readable message (safe for users)
        details?: any;          // Additional context (dev mode only)
        requestId: string;      // For support/debugging
        timestamp: string;      // ISO 8601
        path: string;           // Request path
        method: string;         // HTTP method
    };
}

// Example error response
{
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "Invalid request parameters",
        "details": {
            "fields": [
                { "field": "email", "message": "Invalid email format" },
                { "field": "latitude", "message": "Must be between -90 and 90" }
            ]
        },
        "requestId": "req_1a2b3c4d5e6f",
        "timestamp": "2024-03-07T12:00:00.000Z",
        "path": "/api/aircraft",
        "method": "GET"
    }
}
```

### Success Response (for reference)

```typescript
interface SuccessResponse<T> {
    data: T;
    meta?: {
        page?: number;
        pageSize?: number;
        totalCount?: number;
        totalPages?: number;
    };
}
```

---

## Error Codes

### HTTP Status Codes

| Code | Meaning | When to Use |
|------|---------|-------------|
| 400 | Bad Request | Invalid input, validation errors |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Authenticated but lacking permission |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Duplicate resource, state conflict |
| 422 | Unprocessable Entity | Valid syntax but semantic errors |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Unexpected server errors |
| 502 | Bad Gateway | External service unavailable |
| 503 | Service Unavailable | Server overloaded or maintenance |

### Application Error Codes

```typescript
enum ErrorCode {
    // Authentication (1xxx)
    AUTH_INVALID_CREDENTIALS = 'AUTH_INVALID_CREDENTIALS',
    AUTH_TOKEN_EXPIRED = 'AUTH_TOKEN_EXPIRED',
    AUTH_TOKEN_INVALID = 'AUTH_TOKEN_INVALID',
    AUTH_ACCOUNT_LOCKED = 'AUTH_ACCOUNT_LOCKED',
    AUTH_ACCOUNT_DISABLED = 'AUTH_ACCOUNT_DISABLED',
    AUTH_EMAIL_NOT_VERIFIED = 'AUTH_EMAIL_NOT_VERIFIED',
    AUTH_REFRESH_TOKEN_INVALID = 'AUTH_REFRESH_TOKEN_INVALID',
    
    // Authorization (2xxx)
    AUTHZ_PERMISSION_DENIED = 'AUTHZ_PERMISSION_DENIED',
    AUTHZ_INSUFFICIENT_ROLE = 'AUTHZ_INSUFFICIENT_ROLE',
    
    // Validation (3xxx)
    VALIDATION_ERROR = 'VALIDATION_ERROR',
    VALIDATION_REQUIRED_FIELD = 'VALIDATION_REQUIRED_FIELD',
    VALIDATION_INVALID_FORMAT = 'VALIDATION_INVALID_FORMAT',
    VALIDATION_OUT_OF_RANGE = 'VALIDATION_OUT_OF_RANGE',
    
    // Resource (4xxx)
    RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
    RESOURCE_ALREADY_EXISTS = 'RESOURCE_ALREADY_EXISTS',
    RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
    
    // Rate Limiting (5xxx)
    RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
    QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
    
    // External Services (6xxx)
    EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
    EXTERNAL_SERVICE_TIMEOUT = 'EXTERNAL_SERVICE_TIMEOUT',
    EXTERNAL_SERVICE_UNAVAILABLE = 'EXTERNAL_SERVICE_UNAVAILABLE',
    
    // Server (9xxx)
    INTERNAL_ERROR = 'INTERNAL_ERROR',
    DATABASE_ERROR = 'DATABASE_ERROR',
    CACHE_ERROR = 'CACHE_ERROR'
}
```

### Error Code to HTTP Status Mapping

```typescript
const ERROR_STATUS_MAP: Record<ErrorCode, number> = {
    // Authentication
    [ErrorCode.AUTH_INVALID_CREDENTIALS]: 401,
    [ErrorCode.AUTH_TOKEN_EXPIRED]: 401,
    [ErrorCode.AUTH_TOKEN_INVALID]: 401,
    [ErrorCode.AUTH_ACCOUNT_LOCKED]: 403,
    [ErrorCode.AUTH_ACCOUNT_DISABLED]: 403,
    [ErrorCode.AUTH_EMAIL_NOT_VERIFIED]: 403,
    [ErrorCode.AUTH_REFRESH_TOKEN_INVALID]: 401,
    
    // Authorization
    [ErrorCode.AUTHZ_PERMISSION_DENIED]: 403,
    [ErrorCode.AUTHZ_INSUFFICIENT_ROLE]: 403,
    
    // Validation
    [ErrorCode.VALIDATION_ERROR]: 400,
    [ErrorCode.VALIDATION_REQUIRED_FIELD]: 400,
    [ErrorCode.VALIDATION_INVALID_FORMAT]: 400,
    [ErrorCode.VALIDATION_OUT_OF_RANGE]: 400,
    
    // Resource
    [ErrorCode.RESOURCE_NOT_FOUND]: 404,
    [ErrorCode.RESOURCE_ALREADY_EXISTS]: 409,
    [ErrorCode.RESOURCE_CONFLICT]: 409,
    
    // Rate Limiting
    [ErrorCode.RATE_LIMIT_EXCEEDED]: 429,
    [ErrorCode.QUOTA_EXCEEDED]: 429,
    
    // External Services
    [ErrorCode.EXTERNAL_SERVICE_ERROR]: 502,
    [ErrorCode.EXTERNAL_SERVICE_TIMEOUT]: 504,
    [ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE]: 503,
    
    // Server
    [ErrorCode.INTERNAL_ERROR]: 500,
    [ErrorCode.DATABASE_ERROR]: 500,
    [ErrorCode.CACHE_ERROR]: 500
};
```

---

## Custom Error Classes

### Base Application Error

```typescript
class AppError extends Error {
    public readonly code: ErrorCode;
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly details?: any;
    public readonly timestamp: Date;
    
    constructor(
        code: ErrorCode,
        message: string,
        details?: any,
        isOperational = true
    ) {
        super(message);
        this.code = code;
        this.statusCode = ERROR_STATUS_MAP[code] || 500;
        this.isOperational = isOperational;
        this.details = details;
        this.timestamp = new Date();
        
        Error.captureStackTrace(this, this.constructor);
    }
}
```

### Specific Error Types

```typescript
class AuthenticationError extends AppError {
    constructor(message = 'Authentication failed', details?: any) {
        super(ErrorCode.AUTH_INVALID_CREDENTIALS, message, details);
    }
}

class AuthorizationError extends AppError {
    constructor(message = 'Permission denied', details?: any) {
        super(ErrorCode.AUTHZ_PERMISSION_DENIED, message, details);
    }
}

class ValidationError extends AppError {
    constructor(fields: ValidationField[]) {
        super(
            ErrorCode.VALIDATION_ERROR,
            'Invalid request parameters',
            { fields }
        );
    }
}

class NotFoundError extends AppError {
    constructor(resource: string, identifier?: string) {
        const message = identifier 
            ? `${resource} with ID ${identifier} not found`
            : `${resource} not found`;
        super(ErrorCode.RESOURCE_NOT_FOUND, message, { resource, identifier });
    }
}

class ExternalServiceError extends AppError {
    constructor(service: string, originalError?: Error) {
        super(
            ErrorCode.EXTERNAL_SERVICE_ERROR,
            `External service error: ${service}`,
            { service, originalMessage: originalError?.message }
        );
    }
}
```

---

## Error Handling Middleware

### Global Error Handler

```typescript
function errorHandler(
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const requestId = req.headers['x-request-id'] as string || generateRequestId();
    
    // Determine if operational (expected) or programming error
    if (err instanceof AppError && err.isOperational) {
        // Operational error - return structured response
        const response: ErrorResponse = {
            error: {
                code: err.code,
                message: err.message,
                requestId,
                timestamp: new Date().toISOString(),
                path: req.path,
                method: req.method
            }
        };
        
        // Include details in development
        if (process.env.NODE_ENV !== 'production' && err.details) {
            response.error.details = err.details;
        }
        
        // Log at appropriate level
        if (err.statusCode >= 500) {
            logger.error('Server error', { error: err, requestId, req: sanitizeRequest(req) });
        } else {
            logger.warn('Client error', { error: err.code, requestId, path: req.path });
        }
        
        res.status(err.statusCode).json(response);
    } else {
        // Programming error - log and return generic message
        logger.error('Unexpected error', {
            error: err.message,
            stack: err.stack,
            requestId,
            req: sanitizeRequest(req)
        });
        
        const response: ErrorResponse = {
            error: {
                code: ErrorCode.INTERNAL_ERROR,
                message: 'An unexpected error occurred',
                requestId,
                timestamp: new Date().toISOString(),
                path: req.path,
                method: req.method
            }
        };
        
        res.status(500).json(response);
        
        // In production, notify on-call
        if (process.env.NODE_ENV === 'production') {
            alerting.notify('Unexpected error', { requestId, error: err.message });
        }
    }
}
```

### Async Error Wrapper

```typescript
// Wrap async route handlers to catch errors
function asyncHandler(fn: RequestHandler): RequestHandler {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

// Usage
router.get('/aircraft/:id', asyncHandler(async (req, res) => {
    const aircraft = await aircraftService.getById(req.params.id);
    if (!aircraft) {
        throw new NotFoundError('Aircraft', req.params.id);
    }
    res.json({ data: aircraft });
}));
```

---

## Logging Strategy

### Log Levels

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              LOG LEVELS                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  FATAL (60)  │ Application cannot continue, immediate attention needed      │
│              │ Examples: Database connection failed, out of memory          │
│  ────────────┼──────────────────────────────────────────────────────────    │
│  ERROR (50)  │ Operation failed, but application continues                  │
│              │ Examples: Request failed, external API error                 │
│  ────────────┼──────────────────────────────────────────────────────────    │
│  WARN (40)   │ Potential issue, not a failure                               │
│              │ Examples: Deprecated API used, retry succeeded               │
│  ────────────┼──────────────────────────────────────────────────────────    │
│  INFO (30)   │ Normal operation, important events                           │
│              │ Examples: Server started, user logged in                     │
│  ────────────┼──────────────────────────────────────────────────────────    │
│  DEBUG (20)  │ Detailed information for debugging                           │
│              │ Examples: Function called with params, query executed        │
│  ────────────┼──────────────────────────────────────────────────────────    │
│  TRACE (10)  │ Very detailed tracing (performance impact)                   │
│              │ Examples: Every function entry/exit                          │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Logger Configuration

```typescript
import pino from 'pino';

const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    
    // Production: JSON for log aggregation
    // Development: Pretty print
    transport: process.env.NODE_ENV !== 'production' 
        ? { target: 'pino-pretty' }
        : undefined,
    
    // Standard fields
    base: {
        service: 'osint-globe-api',
        environment: process.env.NODE_ENV,
        version: process.env.APP_VERSION
    },
    
    // Redact sensitive fields
    redact: {
        paths: ['password', 'token', 'authorization', 'cookie', 'apiKey'],
        censor: '[REDACTED]'
    },
    
    // Timestamp format
    timestamp: pino.stdTimeFunctions.isoTime,
    
    // Serializers
    serializers: {
        req: (req) => ({
            method: req.method,
            url: req.url,
            headers: {
                'user-agent': req.headers['user-agent'],
                'content-type': req.headers['content-type']
            }
        }),
        err: pino.stdSerializers.err
    }
});

export default logger;
```

### Structured Log Format

```typescript
// Log structure
interface LogEntry {
    level: string;
    time: string;
    service: string;
    environment: string;
    requestId?: string;
    userId?: string;
    
    // Event information
    msg: string;
    event?: string;
    
    // Context
    [key: string]: any;
}

// Examples
logger.info({ event: 'server_started', port: 3000 }, 'Server started on port 3000');

logger.info({ 
    event: 'user_login',
    userId: user.id,
    method: 'email'
}, 'User logged in');

logger.error({
    event: 'external_api_error',
    service: 'opensky',
    statusCode: 502,
    responseTime: 5230
}, 'OpenSky API request failed');
```

---

## Request Logging

### Request/Response Logging Middleware

```typescript
function requestLogger(req: Request, res: Response, next: NextFunction): void {
    const requestId = generateRequestId();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-ID', requestId);
    
    const startTime = Date.now();
    
    // Log request
    logger.info({
        event: 'http_request',
        requestId,
        method: req.method,
        path: req.path,
        query: sanitizeQuery(req.query),
        userAgent: req.headers['user-agent'],
        ip: getClientIP(req),
        userId: req.user?.id
    }, `${req.method} ${req.path}`);
    
    // Log response on finish
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const logLevel = res.statusCode >= 500 ? 'error' 
            : res.statusCode >= 400 ? 'warn' 
            : 'info';
        
        logger[logLevel]({
            event: 'http_response',
            requestId,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration,
            contentLength: res.get('content-length'),
            userId: req.user?.id
        }, `${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
    });
    
    next();
}
```

### Sensitive Data Sanitization

```typescript
function sanitizeRequest(req: Request): object {
    return {
        method: req.method,
        path: req.path,
        query: sanitizeQuery(req.query),
        body: sanitizeBody(req.body),
        headers: sanitizeHeaders(req.headers),
        ip: getClientIP(req)
    };
}

function sanitizeQuery(query: any): any {
    const sensitiveKeys = ['password', 'token', 'apiKey', 'secret'];
    const sanitized = { ...query };
    
    for (const key of sensitiveKeys) {
        if (key in sanitized) {
            sanitized[key] = '[REDACTED]';
        }
    }
    
    return sanitized;
}

function sanitizeHeaders(headers: any): any {
    const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];
    const sanitized: any = {};
    
    for (const [key, value] of Object.entries(headers)) {
        if (sensitiveHeaders.includes(key.toLowerCase())) {
            sanitized[key] = '[REDACTED]';
        } else {
            sanitized[key] = value;
        }
    }
    
    return sanitized;
}
```

---

## Error Handling Patterns

### External Service Errors

```typescript
async function callExternalService<T>(
    serviceName: string,
    operation: () => Promise<T>,
    options: { retries?: number; timeout?: number } = {}
): Promise<T> {
    const { retries = 3, timeout = 5000 } = options;
    
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const result = await Promise.race([
                operation(),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Timeout')), timeout)
                )
            ]) as T;
            
            if (attempt > 1) {
                logger.info({
                    event: 'external_service_retry_success',
                    service: serviceName,
                    attempt
                }, `${serviceName} succeeded on retry ${attempt}`);
            }
            
            return result;
        } catch (error) {
            const isLastAttempt = attempt === retries;
            
            logger.warn({
                event: 'external_service_error',
                service: serviceName,
                attempt,
                error: error.message,
                willRetry: !isLastAttempt
            }, `${serviceName} failed (attempt ${attempt}/${retries})`);
            
            if (isLastAttempt) {
                throw new ExternalServiceError(serviceName, error);
            }
            
            // Exponential backoff
            await sleep(Math.pow(2, attempt) * 100);
        }
    }
    
    throw new ExternalServiceError(serviceName);
}
```

### Database Error Handling

```typescript
async function withDatabaseRetry<T>(operation: () => Promise<T>): Promise<T> {
    try {
        return await operation();
    } catch (error) {
        // Handle specific Prisma errors
        if (error.code === 'P2002') {
            // Unique constraint violation
            throw new AppError(
                ErrorCode.RESOURCE_ALREADY_EXISTS,
                'Resource already exists',
                { constraint: error.meta?.target }
            );
        }
        
        if (error.code === 'P2025') {
            // Record not found
            throw new NotFoundError('Resource');
        }
        
        if (error.code === 'P1001' || error.code === 'P1002') {
            // Connection error - retry
            logger.warn({ event: 'database_connection_error' }, 'Database connection lost, retrying...');
            await sleep(100);
            return operation();
        }
        
        // Unknown database error
        logger.error({ event: 'database_error', error: error.message }, 'Database error');
        throw new AppError(ErrorCode.DATABASE_ERROR, 'Database operation failed');
    }
}
```

---

## Error Aggregation

### Error Tracking Integration

```typescript
import * as Sentry from '@sentry/node';

// Initialize Sentry
Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.APP_VERSION,
    
    // Filter out operational errors
    beforeSend(event, hint) {
        const error = hint.originalException as Error;
        
        // Don't send operational errors
        if (error instanceof AppError && error.isOperational) {
            return null;
        }
        
        return event;
    }
});

// Use in error handler
function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
    if (!(err instanceof AppError) || !err.isOperational) {
        // Report unexpected errors to Sentry
        Sentry.captureException(err, {
            tags: {
                requestId: req.headers['x-request-id'] as string,
                path: req.path,
                method: req.method
            },
            user: req.user ? { id: req.user.id } : undefined
        });
    }
    
    // ... rest of error handler
}
```

---

## Summary

### Error Handling Checklist

- [x] Consistent error response format
- [x] Meaningful error codes
- [x] HTTP status code mapping
- [x] Custom error classes
- [x] Global error handler middleware
- [x] Async error wrapper
- [x] Operational vs programming error distinction
- [x] Sensitive data sanitization
- [x] External service error handling with retries
- [x] Error tracking integration (Sentry)

### Logging Checklist

- [x] Structured JSON logging
- [x] Appropriate log levels
- [x] Request/response logging
- [x] Request ID tracking
- [x] Sensitive field redaction
- [x] Performance timing
- [x] User context when available
