import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/appError";
import { logger } from "../utils/logger";

export function errorMiddleware(
  error: unknown,
  request: Request,
  response: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    logger.warn("Handled application error", {
      requestId: request.requestId,
      code: error.code,
      statusCode: error.statusCode,
      message: error.message,
      details: error.details,
    });

    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  logger.error("Unhandled internal error", {
    requestId: request.requestId,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });

  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    },
    requestId: request.requestId,
    timestamp: new Date().toISOString(),
  });
}

