# Authentication & Authorization Design

## Overview

This document defines the complete authentication and authorization system for OSINT Globe, including JWT strategy, password security, API keys, and role-based access control.

---

## Authentication Strategy

### JWT (JSON Web Token) Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           JWT AUTHENTICATION FLOW                            │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  1. LOGIN                                                                    │
│     ┌────────┐         POST /api/auth/login          ┌────────────┐         │
│     │ Client │ ────────── email, password ──────────► │   Server   │         │
│     └────────┘                                        └──────┬─────┘         │
│                                                              │               │
│                     ┌────────────────────────────────────────┘               │
│                     │                                                        │
│                     ▼                                                        │
│            ┌───────────────────┐                                            │
│            │ Validate Password │                                            │
│            │ (bcrypt compare)  │                                            │
│            └─────────┬─────────┘                                            │
│                      │                                                       │
│            ┌─────────▼─────────┐                                            │
│            │  Generate Tokens  │                                            │
│            │ • Access (15 min) │                                            │
│            │ • Refresh (7 day) │                                            │
│            └─────────┬─────────┘                                            │
│                      │                                                       │
│     ┌────────┐       │  { accessToken, refreshToken }                       │
│     │ Client │ ◄─────┴──────────────────────────────                        │
│     └────────┘                                                              │
│                                                                              │
│  2. AUTHENTICATED REQUEST                                                    │
│     ┌────────┐    GET /api/data + Authorization: Bearer <accessToken>       │
│     │ Client │ ──────────────────────────────────────► │   Server   │       │
│     └────────┘                                         └──────┬─────┘       │
│                                                               │              │
│                     ┌─────────────────────────────────────────┘              │
│                     ▼                                                        │
│            ┌───────────────────┐                                            │
│            │   Verify Token    │                                            │
│            │ • Signature       │                                            │
│            │ • Expiration      │                                            │
│            │ • Not Revoked     │                                            │
│            └─────────┬─────────┘                                            │
│                      │                                                       │
│     ┌────────┐       │  { data }                                            │
│     │ Client │ ◄─────┴──────────                                            │
│     └────────┘                                                              │
│                                                                              │
│  3. TOKEN REFRESH                                                            │
│     ┌────────┐    POST /api/auth/refresh + refreshToken                     │
│     │ Client │ ──────────────────────────────────────► │   Server   │       │
│     └────────┘                                         └──────┬─────┘       │
│                                                               │              │
│                     ┌─────────────────────────────────────────┘              │
│                     ▼                                                        │
│            ┌───────────────────┐                                            │
│            │ Validate Refresh  │                                            │
│            │ • In database     │                                            │
│            │ • Not expired     │                                            │
│            │ • Not revoked     │                                            │
│            └─────────┬─────────┘                                            │
│                      │                                                       │
│            ┌─────────▼─────────┐                                            │
│            │   Rotate Token    │ ◄─── Issue new refresh token               │
│            │   (optional)      │      Invalidate old one                    │
│            └─────────┬─────────┘                                            │
│                      │                                                       │
│     ┌────────┐       │  { accessToken, refreshToken (new) }                 │
│     │ Client │ ◄─────┴──────────────────────────────────                    │
│     └────────┘                                                              │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Token Configuration

### Access Token

```typescript
interface AccessTokenPayload {
    sub: string;          // User ID (UUID)
    email: string;
    role: UserRole;
    iat: number;          // Issued at
    exp: number;          // Expiration
    jti: string;          // JWT ID (for revocation)
}

const ACCESS_TOKEN_CONFIG = {
    expiresIn: '15m',
    algorithm: 'HS256',   // Or RS256 for asymmetric
    issuer: 'osint-globe',
    audience: 'osint-globe-api'
};
```

### Refresh Token

```typescript
interface RefreshToken {
    id: string;           // UUID
    userId: string;       // FK to users
    tokenHash: string;    // bcrypt hash of actual token
    deviceInfo: string;   // User agent
    ipAddress: string;
    expiresAt: Date;
    revokedAt: Date | null;
    createdAt: Date;
}

const REFRESH_TOKEN_CONFIG = {
    expiresIn: '7d',
    rotationEnabled: true,   // New token on each refresh
    maxActiveTokens: 5       // Per user
};
```

### Token Generation

```typescript
function generateAccessToken(user: User): string {
    const payload: AccessTokenPayload = {
        sub: user.id,
        email: user.email,
        role: user.role,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + (15 * 60),  // 15 minutes
        jti: uuid()
    };
    
    return jwt.sign(payload, JWT_SECRET, {
        algorithm: 'HS256',
        issuer: 'osint-globe',
        audience: 'osint-globe-api'
    });
}

async function generateRefreshToken(user: User, deviceInfo: string, ip: string): Promise<string> {
    const token = crypto.randomBytes(64).toString('base64url');
    const tokenHash = await bcrypt.hash(token, 10);
    
    await db.refreshToken.create({
        data: {
            userId: user.id,
            tokenHash,
            deviceInfo,
            ipAddress: ip,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
    });
    
    return token;
}
```

---

## Token Revocation

### Revocation Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     TOKEN REVOCATION STRATEGY                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ACCESS TOKENS (Short-lived, 15 min)                                    │
│  ─────────────────────────────────────                                  │
│  • NOT individually revoked (too expensive to check every request)      │
│  • Rely on short expiration                                              │
│  • For immediate revocation: Blacklist in Redis (rare cases only)       │
│                                                                          │
│  Redis Blacklist (only for critical revocations):                       │
│  ┌────────────────────────────────────────────────────────────────┐     │
│  │ Key: token:blacklist:{jti}                                      │     │
│  │ Value: 1                                                         │     │
│  │ TTL: <remaining token lifetime>                                  │     │
│  └────────────────────────────────────────────────────────────────┘     │
│                                                                          │
│  REFRESH TOKENS (Long-lived, 7 days)                                    │
│  ─────────────────────────────────────                                  │
│  • Stored in database                                                    │
│  • Revoked by setting revokedAt timestamp                               │
│  • Deleted on logout                                                     │
│  • Revoke all on password change                                         │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Revocation Triggers

| Event | Action |
|-------|--------|
| User logout | Revoke current refresh token |
| Password change | Revoke ALL refresh tokens |
| Account suspension | Revoke ALL + blacklist current access token |
| Security breach | Revoke ALL + rotate JWT secret (extreme) |

---

## Password Security

### Hashing

```typescript
const PASSWORD_CONFIG = {
    bcryptRounds: 12,        // ~250ms on modern hardware
    minLength: 8,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecial: false    // Recommended but not required
};

async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, PASSWORD_CONFIG.bcryptRounds);
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
}
```

### Password Validation

```typescript
function validatePasswordStrength(password: string): ValidationResult {
    const errors: string[] = [];
    
    if (password.length < PASSWORD_CONFIG.minLength) {
        errors.push(`Password must be at least ${PASSWORD_CONFIG.minLength} characters`);
    }
    
    if (password.length > PASSWORD_CONFIG.maxLength) {
        errors.push(`Password must be at most ${PASSWORD_CONFIG.maxLength} characters`);
    }
    
    if (PASSWORD_CONFIG.requireUppercase && !/[A-Z]/.test(password)) {
        errors.push('Password must contain at least one uppercase letter');
    }
    
    if (PASSWORD_CONFIG.requireLowercase && !/[a-z]/.test(password)) {
        errors.push('Password must contain at least one lowercase letter');
    }
    
    if (PASSWORD_CONFIG.requireNumbers && !/[0-9]/.test(password)) {
        errors.push('Password must contain at least one number');
    }
    
    // Check against common passwords
    if (COMMON_PASSWORDS.includes(password.toLowerCase())) {
        errors.push('Password is too common');
    }
    
    return {
        valid: errors.length === 0,
        errors
    };
}
```

### Login Rate Limiting & Account Lockout

```typescript
const LOGIN_SECURITY = {
    maxFailedAttempts: 5,
    lockoutDuration: 15 * 60 * 1000,  // 15 minutes
    rateLimitWindow: 15 * 60 * 1000,  // 15 minutes
    rateLimitMax: 5                    // 5 attempts per window per IP
};

async function handleLoginAttempt(email: string, password: string, ip: string): Promise<LoginResult> {
    // Check IP rate limit
    const ipAttempts = await redis.incr(`login:ip:${ip}`);
    if (ipAttempts === 1) {
        await redis.expire(`login:ip:${ip}`, 15 * 60);
    }
    if (ipAttempts > LOGIN_SECURITY.rateLimitMax) {
        throw new RateLimitError('Too many login attempts from this IP');
    }
    
    // Find user
    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
        // Don't reveal if user exists
        throw new AuthError('Invalid email or password');
    }
    
    // Check if locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
        const remainingMs = user.lockedUntil.getTime() - Date.now();
        throw new AccountLockedError(`Account locked. Try again in ${Math.ceil(remainingMs / 60000)} minutes`);
    }
    
    // Verify password
    const valid = await verifyPassword(password, user.passwordHash);
    
    if (!valid) {
        // Increment failed attempts
        const newAttempts = user.failedLoginAttempts + 1;
        const updateData: any = { failedLoginAttempts: newAttempts };
        
        if (newAttempts >= LOGIN_SECURITY.maxFailedAttempts) {
            updateData.lockedUntil = new Date(Date.now() + LOGIN_SECURITY.lockoutDuration);
        }
        
        await db.user.update({ where: { id: user.id }, data: updateData });
        throw new AuthError('Invalid email or password');
    }
    
    // Success - reset counters
    await db.user.update({
        where: { id: user.id },
        data: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
            lastLoginIp: ip
        }
    });
    
    return { user };
}
```

---

## API Key System

### API Key Structure

```
API Key Format: osg_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6

Breakdown:
  osg_     → Prefix (identifies OSINT Globe)
  live_    → Environment (live, test, dev)
  a1b2...  → 32-character random string

Storage:
  Database stores: bcrypt hash of full key
  Display shows:   osg_live_a1b2****
```

### API Key Generation

```typescript
function generateApiKey(): { key: string; prefix: string } {
    const random = crypto.randomBytes(24).toString('base64url');
    const env = process.env.NODE_ENV === 'production' ? 'live' : 'test';
    const key = `osg_${env}_${random}`;
    const prefix = key.substring(0, 13);
    
    return { key, prefix };
}

async function createApiKey(userId: string, name: string, scopes: string[]): Promise<{ key: string }> {
    const { key, prefix } = generateApiKey();
    const keyHash = await bcrypt.hash(key, 10);
    
    await db.apiKey.create({
        data: {
            userId,
            name,
            keyHash,
            keyPrefix: prefix,
            scopes
        }
    });
    
    // Key is only shown once!
    return { key };
}
```

### API Key Authentication Middleware

```typescript
async function authenticateApiKey(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers['x-api-key'] as string;
    
    if (!authHeader) {
        return next();  // Fall through to JWT auth
    }
    
    // Extract prefix for efficient lookup
    const prefix = authHeader.substring(0, 13);
    
    // Find candidates by prefix
    const candidates = await db.apiKey.findMany({
        where: {
            keyPrefix: prefix,
            isActive: true,
            OR: [
                { expiresAt: null },
                { expiresAt: { gt: new Date() } }
            ]
        },
        include: { user: true }
    });
    
    // Verify against each candidate
    for (const candidate of candidates) {
        const valid = await bcrypt.compare(authHeader, candidate.keyHash);
        if (valid) {
            // Update usage stats
            await db.apiKey.update({
                where: { id: candidate.id },
                data: {
                    lastUsedAt: new Date(),
                    requestCount: { increment: 1 }
                }
            });
            
            // Set user and API key context
            req.user = candidate.user;
            req.apiKey = candidate;
            req.authMethod = 'api_key';
            
            return next();
        }
    }
    
    throw new AuthError('Invalid API key');
}
```

---

## Role-Based Access Control (RBAC)

### Roles

```typescript
enum UserRole {
    ADMIN = 'admin',
    MODERATOR = 'moderator',
    USER = 'user',
    GUEST = 'guest'
}

const ROLE_HIERARCHY: Record<UserRole, number> = {
    [UserRole.ADMIN]: 100,
    [UserRole.MODERATOR]: 50,
    [UserRole.USER]: 20,
    [UserRole.GUEST]: 10
};
```

### Permissions

```typescript
enum Permission {
    // Read permissions
    READ_AIRCRAFT = 'read:aircraft',
    READ_SHIPS = 'read:ships',
    READ_SATELLITES = 'read:satellites',
    READ_EVENTS = 'read:events',
    READ_INFRASTRUCTURE = 'read:infrastructure',
    
    // Write permissions
    WRITE_SAVED_VIEWS = 'write:saved_views',
    WRITE_SETTINGS = 'write:settings',
    
    // Admin permissions
    ADMIN_USERS = 'admin:users',
    ADMIN_API_KEYS = 'admin:api_keys',
    ADMIN_SYSTEM = 'admin:system'
}

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
    [UserRole.ADMIN]: Object.values(Permission),  // All permissions
    
    [UserRole.MODERATOR]: [
        Permission.READ_AIRCRAFT,
        Permission.READ_SHIPS,
        Permission.READ_SATELLITES,
        Permission.READ_EVENTS,
        Permission.READ_INFRASTRUCTURE,
        Permission.WRITE_SAVED_VIEWS,
        Permission.WRITE_SETTINGS,
        Permission.ADMIN_USERS  // Can manage non-admin users
    ],
    
    [UserRole.USER]: [
        Permission.READ_AIRCRAFT,
        Permission.READ_SHIPS,
        Permission.READ_SATELLITES,
        Permission.READ_EVENTS,
        Permission.READ_INFRASTRUCTURE,
        Permission.WRITE_SAVED_VIEWS,
        Permission.WRITE_SETTINGS
    ],
    
    [UserRole.GUEST]: [
        Permission.READ_AIRCRAFT,
        Permission.READ_SHIPS,
        Permission.READ_SATELLITES,
        Permission.READ_EVENTS,
        Permission.READ_INFRASTRUCTURE
    ]
};
```

### Authorization Middleware

```typescript
function requirePermission(...requiredPermissions: Permission[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) {
            throw new UnauthorizedError('Authentication required');
        }
        
        const userPermissions = ROLE_PERMISSIONS[req.user.role];
        
        for (const permission of requiredPermissions) {
            if (!userPermissions.includes(permission)) {
                throw new ForbiddenError(`Missing permission: ${permission}`);
            }
        }
        
        next();
    };
}

// Usage in routes
router.get('/aircraft', 
    authenticate, 
    requirePermission(Permission.READ_AIRCRAFT),
    aircraftController.getAll
);

router.post('/admin/users',
    authenticate,
    requirePermission(Permission.ADMIN_USERS),
    adminController.createUser
);
```

---

## Security Summary

### Authentication Methods

| Method | Use Case | Token Type |
|--------|----------|------------|
| Email/Password | Web app login | JWT Access + Refresh |
| API Key | Programmatic access | API Key header |
| OAuth (future) | Social login | JWT Access + Refresh |

### Token Lifetimes

| Token | Lifetime | Storage |
|-------|----------|---------|
| Access Token | 15 minutes | Memory (client) |
| Refresh Token | 7 days | HttpOnly cookie or secure storage |
| API Key | Until revoked | Database |

### Security Checklist

- [x] Passwords hashed with bcrypt (12 rounds)
- [x] JWT with short expiration
- [x] Refresh token rotation
- [x] Rate limiting on login
- [x] Account lockout after failed attempts
- [x] API key hashing
- [x] Role-based access control
- [x] Token revocation capability
