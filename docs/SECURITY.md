# Security Design

## Overview

Comprehensive security design following OWASP guidelines, covering input validation, authentication hardening, data protection, and security headers. This document ensures the OSINT Globe API is secure against common attack vectors.

---

## Security Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SECURITY LAYERS                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │  LAYER 1: NETWORK SECURITY                                          │     │
│  │  • HTTPS/TLS 1.3                                                    │     │
│  │  • Firewall rules                                                   │     │
│  │  • DDoS protection (Cloudflare/AWS Shield)                         │     │
│  └────────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │  LAYER 2: TRANSPORT SECURITY                                        │     │
│  │  • Security headers (HSTS, CSP, X-Frame-Options)                   │     │
│  │  • CORS configuration                                               │     │
│  │  • Cookie security (HttpOnly, Secure, SameSite)                    │     │
│  └────────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │  LAYER 3: APPLICATION SECURITY                                      │     │
│  │  • Input validation & sanitization                                  │     │
│  │  • Rate limiting                                                    │     │
│  │  • Authentication & authorization                                   │     │
│  │  • SQL injection prevention                                         │     │
│  │  • XSS prevention                                                   │     │
│  └────────────────────────────────────────────────────────────────────┘     │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │  LAYER 4: DATA SECURITY                                             │     │
│  │  • Encryption at rest                                               │     │
│  │  • Password hashing (bcrypt)                                        │     │
│  │  • Secrets management                                               │     │
│  │  • Audit logging                                                    │     │
│  └────────────────────────────────────────────────────────────────────┘     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## OWASP Top 10 Mitigations

### A01: Broken Access Control

```typescript
// 1. Deny by default
function authorize(user: User | null, resource: string, action: string): boolean {
    if (!user) return false;
    
    const permissions = ROLE_PERMISSIONS[user.role];
    return permissions.includes(`${action}:${resource}`);
}

// 2. Validate resource ownership
async function getOwnedResource(userId: string, resourceId: string): Promise<Resource> {
    const resource = await db.resource.findUnique({
        where: { id: resourceId }
    });
    
    if (!resource) {
        throw new NotFoundError('Resource');
    }
    
    if (resource.userId !== userId) {
        throw new AuthorizationError('Access denied to this resource');
    }
    
    return resource;
}

// 3. Prevent IDOR (Insecure Direct Object Reference)
router.get('/users/:id/settings', authenticate, (req, res) => {
    // Only allow access to own settings (unless admin)
    if (req.user.id !== req.params.id && req.user.role !== 'admin') {
        throw new AuthorizationError('Cannot access other user settings');
    }
    // ... proceed
});
```

### A02: Cryptographic Failures

```typescript
// Password hashing with bcrypt
const BCRYPT_ROUNDS = 12;  // ~250ms, resistant to brute force

async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
}

// Token generation with secure randomness
function generateSecureToken(bytes: number = 32): string {
    return crypto.randomBytes(bytes).toString('base64url');
}

// Encryption for sensitive data
const ENCRYPTION_CONFIG = {
    algorithm: 'aes-256-gcm',
    keyLength: 32,
    ivLength: 16,
    tagLength: 16
};

function encrypt(plaintext: string, key: Buffer): EncryptedData {
    const iv = crypto.randomBytes(ENCRYPTION_CONFIG.ivLength);
    const cipher = crypto.createCipheriv(ENCRYPTION_CONFIG.algorithm, key, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    return {
        iv: iv.toString('base64'),
        data: encrypted,
        tag: cipher.getAuthTag().toString('base64')
    };
}
```

### A03: Injection

```typescript
// SQL Injection Prevention - Use Prisma ORM
// BAD: String concatenation
// const result = await db.$queryRaw`SELECT * FROM users WHERE email = '${email}'`;

// GOOD: Parameterized queries
const result = await db.user.findUnique({
    where: { email }
});

// For raw queries (PostGIS), use Prisma's tagged template literals
const nearbyPoints = await prisma.$queryRaw`
    SELECT * FROM events 
    WHERE ST_DWithin(
        location,
        ST_MakePoint(${longitude}, ${latitude})::geography,
        ${radius}
    )
`;

// NoSQL Injection Prevention
function sanitizeMongoQuery(input: any): any {
    if (typeof input === 'string') {
        return input;
    }
    
    if (typeof input === 'object' && input !== null) {
        // Remove MongoDB operators
        const dangerous = ['$where', '$regex', '$ne', '$gt', '$lt', '$in', '$nin'];
        for (const key of Object.keys(input)) {
            if (dangerous.includes(key)) {
                delete input[key];
            }
        }
    }
    
    return input;
}
```

### A04: Insecure Design

```typescript
// Secure defaults
const DEFAULT_CONFIG = {
    sessionTimeout: 15 * 60 * 1000,  // 15 minutes
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000,
    passwordMinLength: 8,
    requireMFA: false,               // Enable for admin accounts
    auditLogging: true
};

// Fail securely
async function processPayment(order: Order): Promise<PaymentResult> {
    try {
        const result = await paymentGateway.charge(order);
        return result;
    } catch (error) {
        // Log error but don't expose details
        logger.error({ orderId: order.id, error: error.message }, 'Payment failed');
        
        // Return generic error
        throw new AppError(
            ErrorCode.EXTERNAL_SERVICE_ERROR,
            'Payment processing failed. Please try again.'
        );
    }
}
```

### A05: Security Misconfiguration

```typescript
// Disable debug mode in production
if (process.env.NODE_ENV === 'production') {
    app.set('env', 'production');
    app.disable('x-powered-by');
}

// Remove sensitive headers
app.use((req, res, next) => {
    res.removeHeader('X-Powered-By');
    next();
});

// Secure cookie configuration
const SESSION_CONFIG = {
    name: 'sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 15 * 60 * 1000
    }
};

// Environment validation at startup
function validateEnvironment(): void {
    const required = ['JWT_SECRET', 'DATABASE_URL', 'REDIS_URL'];
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    
    // Validate secret strength
    if (process.env.JWT_SECRET!.length < 32) {
        throw new Error('JWT_SECRET must be at least 32 characters');
    }
}
```

### A06: Vulnerable Components

```bash
# Regular dependency audits
npm audit
npm audit fix

# Use lockfiles
npm ci  # Instead of npm install in CI

# Automated vulnerability scanning
# .github/workflows/security.yml
```

```yaml
# GitHub Actions security workflow
name: Security Scan
on:
  push:
    branches: [main]
  schedule:
    - cron: '0 0 * * *'  # Daily

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm audit --audit-level=high
      
  snyk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
```

### A07: Authentication Failures

```typescript
// Multi-factor authentication
async function verifyMFA(userId: string, code: string): Promise<boolean> {
    const user = await db.user.findUnique({
        where: { id: userId },
        select: { mfaSecret: true }
    });
    
    if (!user?.mfaSecret) {
        return false;
    }
    
    return authenticator.verify({
        token: code,
        secret: user.mfaSecret
    });
}

// Session management
async function createSession(userId: string, req: Request): Promise<Session> {
    // Invalidate existing sessions if suspicious
    if (await isNewDevice(userId, req)) {
        await invalidateAllSessions(userId);
        await sendSecurityAlert(userId, 'new_device_login');
    }
    
    const session = await db.session.create({
        data: {
            userId,
            token: generateSecureToken(),
            ipAddress: getClientIP(req),
            userAgent: req.headers['user-agent'],
            expiresAt: new Date(Date.now() + SESSION_DURATION)
        }
    });
    
    return session;
}

// Account lockout
async function handleFailedLogin(userId: string): Promise<void> {
    const attempts = await incrementLoginAttempts(userId);
    
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
        await lockAccount(userId, LOCKOUT_DURATION);
        await sendSecurityAlert(userId, 'account_locked');
    }
}
```

### A08: Software and Data Integrity

```typescript
// Verify external data integrity
async function verifyTLEChecksum(tleLine: string): boolean {
    const checksum = parseInt(tleLine.slice(-1), 10);
    const calculated = calculateTLEChecksum(tleLine.slice(0, -1));
    return checksum === calculated;
}

// Content Security Policy to prevent script injection
const CSP_POLICY = {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'cdn.cesium.com'],
    'style-src': ["'self'", "'unsafe-inline'"],  // Cesium requires inline styles
    'img-src': ["'self'", 'data:', '*.tiles.mapbox.com'],
    'connect-src': ["'self'", 'api.opensky-network.org', 'wss://'],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"]
};
```

### A09: Security Logging and Monitoring

```typescript
// Audit logging for security events
interface AuditLog {
    timestamp: Date;
    userId: string | null;
    action: string;
    resource: string;
    ipAddress: string;
    userAgent: string;
    success: boolean;
    details?: any;
}

async function auditLog(event: AuditLog): Promise<void> {
    await db.auditLog.create({ data: event });
    
    // Alert on suspicious activity
    if (isSuspicious(event)) {
        await alertSecurityTeam(event);
    }
}

// Events to log
const AUDIT_EVENTS = [
    'login_success',
    'login_failure',
    'logout',
    'password_change',
    'mfa_enabled',
    'mfa_disabled',
    'api_key_created',
    'api_key_revoked',
    'permission_change',
    'data_export',
    'admin_action'
];

// Detect suspicious patterns
function isSuspicious(event: AuditLog): boolean {
    const checks = [
        event.action === 'login_failure' && await getRecentFailures(event.ipAddress) > 10,
        event.action === 'login_success' && await isUnusualLocation(event.userId, event.ipAddress),
        event.action === 'api_key_created' && await getRecentApiKeys(event.userId) > 3
    ];
    
    return checks.some(check => check === true);
}
```

### A10: Server-Side Request Forgery (SSRF)

```typescript
// SSRF Prevention - validate URLs
function isAllowedUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        
        // Block internal/private IPs
        const blockedHosts = [
            'localhost',
            '127.0.0.1',
            '0.0.0.0',
            '169.254.',        // Link-local
            '10.',             // Private
            '172.16.',         // Private
            '192.168.',        // Private
            'metadata.google', // Cloud metadata
            '169.254.169.254'  // AWS metadata
        ];
        
        for (const blocked of blockedHosts) {
            if (parsed.hostname.includes(blocked)) {
                return false;
            }
        }
        
        // Only allow HTTPS
        if (parsed.protocol !== 'https:') {
            return false;
        }
        
        return true;
    } catch {
        return false;
    }
}

// Whitelist external services
const ALLOWED_EXTERNAL_HOSTS = [
    'api.opensky-network.org',
    'data.gdeltproject.org',
    'nominatim.openstreetmap.org',
    'celestrak.org'
];

function isAllowedExternalHost(url: string): boolean {
    const parsed = new URL(url);
    return ALLOWED_EXTERNAL_HOSTS.includes(parsed.hostname);
}
```

---

## Security Headers

### Helmet Configuration

```typescript
import helmet from 'helmet';

app.use(helmet({
    // Content Security Policy
    contentSecurityPolicy: {
        directives: CSP_POLICY
    },
    
    // HTTP Strict Transport Security
    hsts: {
        maxAge: 31536000,        // 1 year
        includeSubDomains: true,
        preload: true
    },
    
    // Prevent clickjacking
    frameguard: {
        action: 'deny'
    },
    
    // Prevent MIME sniffing
    noSniff: true,
    
    // XSS Protection (legacy browsers)
    xssFilter: true,
    
    // Referrer Policy
    referrerPolicy: {
        policy: 'strict-origin-when-cross-origin'
    },
    
    // Permissions Policy
    permittedCrossDomainPolicies: false
}));

// Additional security headers
app.use((req, res, next) => {
    // Prevent caching of sensitive data
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/user')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('Pragma', 'no-cache');
    }
    
    // Permissions Policy
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    
    next();
});
```

---

## CORS Configuration

### CORS Setup

```typescript
import cors from 'cors';

const corsOptions: CorsOptions = {
    // Allowed origins
    origin: (origin, callback) => {
        const allowedOrigins = [
            'https://osintglobe.com',
            'https://www.osintglobe.com',
            'https://app.osintglobe.com'
        ];
        
        // Allow requests with no origin (mobile apps, curl)
        if (!origin) {
            return callback(null, true);
        }
        
        // Development
        if (process.env.NODE_ENV !== 'production' && origin.includes('localhost')) {
            return callback(null, true);
        }
        
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        
        callback(new Error('Not allowed by CORS'));
    },
    
    // Allowed methods
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    
    // Allowed headers
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-API-Key'],
    
    // Expose headers to client
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-Request-ID'],
    
    // Allow credentials (cookies, authorization headers)
    credentials: true,
    
    // Preflight cache
    maxAge: 86400  // 24 hours
};

app.use(cors(corsOptions));
```

---

## Input Validation

### Validation with Zod

```typescript
import { z } from 'zod';

// User registration schema
const registrationSchema = z.object({
    email: z.string()
        .email('Invalid email format')
        .max(255, 'Email too long')
        .toLowerCase()
        .trim(),
    
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .max(128, 'Password too long')
        .regex(/[A-Z]/, 'Password must contain uppercase letter')
        .regex(/[a-z]/, 'Password must contain lowercase letter')
        .regex(/[0-9]/, 'Password must contain number'),
    
    name: z.string()
        .min(1, 'Name is required')
        .max(100, 'Name too long')
        .regex(/^[a-zA-Z\s'-]+$/, 'Name contains invalid characters')
        .trim()
});

// Coordinate validation
const boundsSchema = z.object({
    north: z.number().min(-90).max(90),
    south: z.number().min(-90).max(90),
    east: z.number().min(-180).max(180),
    west: z.number().min(-180).max(180)
}).refine(data => data.north > data.south, {
    message: 'North must be greater than south'
});

// Validation middleware
function validate<T>(schema: z.ZodSchema<T>) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            req.body = schema.parse(req.body);
            next();
        } catch (error) {
            if (error instanceof z.ZodError) {
                const fields = error.errors.map(e => ({
                    field: e.path.join('.'),
                    message: e.message
                }));
                throw new ValidationError(fields);
            }
            throw error;
        }
    };
}

// Usage
router.post('/register', validate(registrationSchema), registerHandler);
```

---

## Secrets Management

### Environment Variables

```typescript
// Required secrets
interface Secrets {
    JWT_SECRET: string;
    JWT_REFRESH_SECRET: string;
    DATABASE_URL: string;
    REDIS_URL: string;
    ENCRYPTION_KEY: string;
}

// Load and validate secrets
function loadSecrets(): Secrets {
    const secrets: Partial<Secrets> = {
        JWT_SECRET: process.env.JWT_SECRET,
        JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
        DATABASE_URL: process.env.DATABASE_URL,
        REDIS_URL: process.env.REDIS_URL,
        ENCRYPTION_KEY: process.env.ENCRYPTION_KEY
    };
    
    // Validate all secrets present
    for (const [key, value] of Object.entries(secrets)) {
        if (!value) {
            throw new Error(`Missing required secret: ${key}`);
        }
    }
    
    // Validate secret strength
    if (secrets.JWT_SECRET!.length < 32) {
        throw new Error('JWT_SECRET must be at least 32 characters');
    }
    
    return secrets as Secrets;
}

// Don't log secrets
function sanitizeEnv(env: Record<string, string | undefined>): Record<string, string> {
    const sanitized: Record<string, string> = {};
    const secretPatterns = ['SECRET', 'PASSWORD', 'KEY', 'TOKEN'];
    
    for (const [key, value] of Object.entries(env)) {
        if (secretPatterns.some(pattern => key.toUpperCase().includes(pattern))) {
            sanitized[key] = '[REDACTED]';
        } else {
            sanitized[key] = value || '';
        }
    }
    
    return sanitized;
}
```

---

## Security Checklist

### Pre-Deployment

- [ ] All secrets in environment variables (not code)
- [ ] HTTPS enforced (HSTS enabled)
- [ ] Security headers configured
- [ ] CORS properly restricted
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (output encoding, CSP)
- [ ] CSRF protection (SameSite cookies)
- [ ] Rate limiting enabled
- [ ] Authentication properly implemented
- [ ] Authorization checks on all resources
- [ ] Audit logging enabled
- [ ] Dependencies audited
- [ ] Error messages don't leak sensitive info

### Ongoing

- [ ] Regular dependency updates
- [ ] Security monitoring alerts configured
- [ ] Penetration testing scheduled
- [ ] Incident response plan documented
- [ ] Backups encrypted and tested
