import { Router } from "express";
import type { Request, Response } from "express";
import { AuthService } from "../services/auth.service";
import { NotFoundError, ValidationError } from "../errors/appError";
import { authMiddleware } from "../middleware/auth.middleware";
import { authRateLimit } from "../middleware/rateLimit.middleware";

function parseRequiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${field} is required`);
  }
  return value.trim();
}

function parseRegisterRequest(body: unknown): { email: string; username: string | null; password: string } {
  if (!body || typeof body !== "object") {
    throw new ValidationError("Request body must be an object");
  }
  const record = body as Record<string, unknown>;
  const email = parseRequiredString(record.email, "email").toLowerCase();
  const username = typeof record.username === "string" && record.username.trim().length > 0 ? record.username.trim() : null;
  const password = parseRequiredString(record.password, "password");
  if (password.length < 8) {
    throw new ValidationError("password must be at least 8 characters");
  }
  return { email, username, password };
}

function parseLoginRequest(body: unknown): { email: string; password: string } {
  if (!body || typeof body !== "object") {
    throw new ValidationError("Request body must be an object");
  }
  const record = body as Record<string, unknown>;
  const email = parseRequiredString(record.email, "email").toLowerCase();
  const password = parseRequiredString(record.password, "password");
  return { email, password };
}

function parseRefreshRequest(body: unknown): { refreshToken: string } {
  if (!body || typeof body !== "object") {
    throw new ValidationError("Request body must be an object");
  }
  const record = body as Record<string, unknown>;
  return {
    refreshToken: parseRequiredString(record.refreshToken, "refreshToken"),
  };
}

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post("/api/auth/register", authRateLimit, async (request: Request, response: Response, next: (error?: unknown) => void) => {
    try {
      const payload = parseRegisterRequest(request.body);
      const result = await authService.register(payload.email, payload.username, payload.password, {
        ipAddress: request.ip,
        userAgent: request.header("user-agent") ?? undefined,
      });

      response.status(201).json({
        user: result.user,
        tokens: result.tokens,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api/auth/login", authRateLimit, async (request: Request, response: Response, next: (error?: unknown) => void) => {
    try {
      const payload = parseLoginRequest(request.body);
      const result = await authService.login(payload.email, payload.password, {
        ipAddress: request.ip,
        userAgent: request.header("user-agent") ?? undefined,
      });

      response.json({
        user: result.user,
        tokens: result.tokens,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api/auth/refresh", authRateLimit, async (request: Request, response: Response, next: (error?: unknown) => void) => {
    try {
      const payload = parseRefreshRequest(request.body);
      const result = await authService.refresh(payload.refreshToken, {
        ipAddress: request.ip,
        userAgent: request.header("user-agent") ?? undefined,
      });

      response.json({
        user: result.user,
        tokens: result.tokens,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/api/auth/me", authMiddleware, async (request: Request, response: Response, next: (error?: unknown) => void) => {
    try {
      const userId = request.auth?.userId;
      if (!userId) {
        throw new ValidationError("Authenticated user id is missing");
      }
      const user = await authService.getUserById(userId);
      if (!user) {
        throw new NotFoundError("User not found");
      }
      response.json({ user, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

