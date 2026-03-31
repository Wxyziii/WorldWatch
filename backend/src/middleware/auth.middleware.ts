import type { NextFunction, Request, Response } from "express";
import { AuthService } from "../services/auth.service";
import { UnauthorizedError } from "../errors/appError";

const authService = new AuthService();

export function authMiddleware(request: Request, _response: Response, next: NextFunction): void {
  const authorization = request.header("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    next(new UnauthorizedError("Bearer token is required"));
    return;
  }

  const token = authorization.slice("Bearer ".length);
  try {
    const payload = authService.verifyAccessToken(token);
    request.auth = {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}

