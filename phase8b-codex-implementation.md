# PHASE 8B — Backend Implementation (GPT Codex 5.3)

**🤖 YOUR ROLE**: You are GPT Codex 5.3, implementing the backend system based on Opus's architecture design.

**⚠️ CRITICAL**: Read ALL Phase 8A documentation before starting. This is the foundation.

---

## Prerequisites

**MUST READ**:
1. `docs/BACKEND-ARCHITECTURE.md`
2. `database-schema.sql`
3. `docs/AUTH-DESIGN.md`
4. `docs/RATE-LIMITING.md`
5. `docs/CACHING-STRATEGY.md`
6. `docs/ERROR-HANDLING.md`
7. `docs/WEBSOCKET-ARCHITECTURE.md`
8. `docs/SECURITY.md`
9. `PHASE8-HANDOFF-TO-CODEX.md`

---

## Your Responsibilities

### PART A: Project Setup

#### 1. Initialize Backend Project
```bash
mkdir backend
cd backend
npm init -y

# Core dependencies
npm install express cors helmet dotenv bcryptjs jsonwebtoken
npm install socket.io redis ioredis
npm install pg pg-hstore
npm install @prisma/client  # or typeorm
npm install winston express-rate-limit

# Dev dependencies
npm install -D typescript @types/node @types/express @types/cors
npm install -D @types/bcryptjs @types/jsonwebtoken
npm install -D ts-node nodemon
npm install -D eslint prettier

# Initialize TypeScript
npx tsc --init
```

#### 2. Docker Compose Setup
**Your task**: Create `docker-compose.yml`

```yaml
version: '3.8'

services:
  postgres:
    image: postgis/postgis:14-3.2
    environment:
      POSTGRES_USER: worldwatch
      POSTGRES_PASSWORD: dev_password
      POSTGRES_DB: worldwatch
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./infrastructure/postgres/init.sql:/docker-entrypoint-initdb.d/init.sql
    
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

---

### PART B: Core Implementation

#### 1. Express Server Setup (`src/app.ts`)
**Your task**: Configure Express app

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorMiddleware } from './middleware/error.middleware';
import { loggerMiddleware } from './middleware/logger.middleware';
import routes from './routes';

export function createApp() {
  const app = express();
  
  // Security
  app.use(helmet());
  app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
  }));
  
  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  // Logging
  app.use(loggerMiddleware);
  
  // Routes
  app.use('/api', routes);
  
  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
  });
  
  // Error handling (must be last)
  app.use(errorMiddleware);
  
  return app;
}
```

#### 2. Authentication System (`src/services/auth.service.ts`)
**Your task**: Implement JWT auth

```typescript
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export class AuthService {
  async register(email: string, username: string, password: string): Promise<User> {
    // 1. Validate input
    // 2. Check if user exists
    // 3. Hash password (bcrypt, 12 rounds)
    const passwordHash = await bcrypt.hash(password, 12);
    
    // 4. Create user in database
    // 5. Return user (without password)
  }
  
  async login(email: string, password: string): Promise<{user: User, tokens: Tokens}> {
    // 1. Find user by email
    // 2. Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) throw new Error('Invalid credentials');
    
    // 3. Generate tokens
    const tokens = this.generateTokens(user);
    
    // 4. Update last_login
    // 5. Return user + tokens
  }
  
  generateTokens(user: User): Tokens {
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: '15m' }
    );
    
    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: '7d' }
    );
    
    return { accessToken, refreshToken };
  }
  
  verifyAccessToken(token: string): TokenPayload {
    return jwt.verify(token, process.env.JWT_SECRET!) as TokenPayload;
  }
}
```

#### 3. Auth Middleware (`src/middleware/auth.middleware.ts`)
**Your task**: JWT verification middleware

```typescript
export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new Error('No token provided');
    }
    
    const token = authHeader.substring(7);
    const payload = authService.verifyAccessToken(token);
    
    // Attach user to request
    req.user = payload;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Unauthorized' });
  }
};
```

#### 4. Rate Limiting (`src/middleware/rateLimit.middleware.ts`)
**Your task**: Implement Redis-based rate limiting

```typescript
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redisClient } from '../config/redis';

export const apiLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rl:api:'
  }),
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1000, // Limit each IP to 1000 requests per hour
  message: 'Too many requests, please try again later'
});

export const authLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rl:auth:'
  }),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 login attempts per 15 min
  message: 'Too many login attempts'
});
```

#### 5. Redis Cache Service (`src/services/cache.service.ts`)
**Your task**: Implement caching layer

```typescript
import { redisClient } from '../config/redis';

export class CacheService {
  async get<T>(key: string): Promise<T | null> {
    const value = await redisClient.get(key);
    return value ? JSON.parse(value) : null;
  }
  
  async set(key: string, value: any, ttl: number): Promise<void> {
    await redisClient.setex(key, ttl, JSON.stringify(value));
  }
  
  async del(key: string): Promise<void> {
    await redisClient.del(key);
  }
  
  async flush(pattern: string): Promise<void> {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  }
}
```

#### 6. WebSocket Server (`src/websocket/server.ts`)
**Your task**: Set up Socket.io

```typescript
import { Server as SocketIOServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { redisClient } from '../config/redis';

export function setupWebSocket(httpServer: any) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL,
      credentials: true
    }
  });
  
  // Redis adapter for multi-server support
  const pubClient = redisClient.duplicate();
  const subClient = redisClient.duplicate();
  io.adapter(createAdapter(pubClient, subClient));
  
  // Authentication
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    try {
      const payload = authService.verifyAccessToken(token);
      socket.data.user = payload;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });
  
  // Connection handler
  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.data.user.userId}`);
    
    // Subscribe to rooms
    socket.on('subscribe', (room) => {
      socket.join(room);
    });
    
    socket.on('disconnect', () => {
      console.log('User disconnected');
    });
  });
  
  return io;
}
```

#### 7. Error Handling (`src/middleware/error.middleware.ts`)
**Your task**: Centralized error handling

```typescript
export const errorMiddleware = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logger.error('Error:', error);
  
  if (error instanceof ValidationError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message,
        details: error.details
      }
    });
  }
  
  if (error instanceof UnauthorizedError) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required'
      }
    });
  }
  
  // Generic error
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred'
    }
  });
};
```

#### 8. Logger Setup (`src/utils/logger.ts`)
**Your task**: Winston logger configuration

```typescript
import winston from 'winston';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});
```

---

### PART C: Database Setup

#### 1. Run Schema (`database-schema.sql`)
```bash
psql -U worldwatch -d worldwatch -f database-schema.sql
```

#### 2. Prisma Setup (if using Prisma)
```bash
npx prisma init
npx prisma generate
npx prisma migrate dev
```

---

### PART D: Testing

#### 1. Integration Tests
**Your task**: Test auth flow

```typescript
describe('Authentication', () => {
  test('Register new user', async () => {
    // Test registration
  });
  
  test('Login with valid credentials', async () => {
    // Test login
  });
  
  test('Reject invalid token', async () => {
    // Test auth middleware
  });
});
```

---

## Testing Checklist

- [ ] Server starts without errors
- [ ] Database connection works
- [ ] Redis connection works
- [ ] Registration creates user
- [ ] Login returns tokens
- [ ] Auth middleware validates tokens
- [ ] Rate limiting works
- [ ] WebSocket connections work
- [ ] Error handling works
- [ ] Logging works

---

## Success Criteria

- [ ] Complete backend functional
- [ ] All APIs working
- [ ] Auth system secure
- [ ] Rate limiting active
- [ ] Caching operational
- [ ] WebSocket functional
- [ ] Clean, typed code

---

## Next Phase

Hand off to **Claude Opus 4.5** for Phase 9 (Performance & Optimization).
