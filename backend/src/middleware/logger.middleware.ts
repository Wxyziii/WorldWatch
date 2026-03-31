import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { logger } from "../utils/logger";

export function loggerMiddleware(request: Request, response: Response, next: NextFunction): void {
  const requestIdHeader = request.header("x-request-id");
  const requestId = typeof requestIdHeader === "string" && requestIdHeader.length > 0 ? requestIdHeader : randomUUID();
  const start = Date.now();

  request.requestId = requestId;
  response.setHeader("X-Request-ID", requestId);

  response.on("finish", () => {
    logger.info("HTTP request completed", {
      requestId,
      method: request.method,
      path: request.originalUrl,
      statusCode: response.statusCode,
      durationMs: Date.now() - start,
      ip: request.ip,
    });
  });

  next();
}

