import type { NextFunction, Request, Response } from "express";
import { RateLimitError } from "../errors/appError";

interface Bucket {
  count: number;
  resetAtMs: number;
}

const store = new Map<string, Bucket>();

function getClientIp(request: Request): string {
  const forwardedFor = request.header("x-forwarded-for");
  if (typeof forwardedFor === "string" && forwardedFor.length > 0) {
    return forwardedFor.split(",")[0].trim();
  }
  return request.ip || "unknown";
}

function applyRateLimit(
  request: Request,
  response: Response,
  keyPrefix: string,
  windowMs: number,
  max: number,
): boolean {
  const key = `${keyPrefix}:${getClientIp(request)}`;
  const now = Date.now();
  const current = store.get(key);

  if (!current || current.resetAtMs <= now) {
    store.set(key, { count: 1, resetAtMs: now + windowMs });
    response.setHeader("X-RateLimit-Limit", String(max));
    response.setHeader("X-RateLimit-Remaining", String(max - 1));
    return true;
  }

  current.count += 1;
  store.set(key, current);
  response.setHeader("X-RateLimit-Limit", String(max));
  response.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - current.count)));

  if (current.count > max) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAtMs - now) / 1000));
    response.setHeader("Retry-After", String(retryAfterSeconds));
    return false;
  }

  return true;
}

export function apiRateLimit(request: Request, response: Response, next: NextFunction): void {
  const accepted = applyRateLimit(request, response, "api", 60 * 60_000, 1_000);
  if (!accepted) {
    next(new RateLimitError());
    return;
  }
  next();
}

export function authRateLimit(request: Request, response: Response, next: NextFunction): void {
  const accepted = applyRateLimit(request, response, "auth", 15 * 60_000, 10);
  if (!accepted) {
    next(new RateLimitError("Too many authentication attempts"));
    return;
  }
  next();
}

