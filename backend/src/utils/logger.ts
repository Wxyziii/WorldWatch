type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  [key: string]: unknown;
}

function formatLog(level: LogLevel, message: string, context?: LogContext): string {
  return JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context ? { context } : {}),
  });
}

function shouldLog(level: LogLevel): boolean {
  const configured = (process.env.LOG_LEVEL ?? "info").toLowerCase();
  const levels: LogLevel[] = ["debug", "info", "warn", "error"];
  return levels.indexOf(level) >= levels.indexOf(configured as LogLevel);
}

export const logger = {
  debug(message: string, context?: LogContext): void {
    if (!shouldLog("debug")) return;
    console.debug(formatLog("debug", message, context));
  },
  info(message: string, context?: LogContext): void {
    if (!shouldLog("info")) return;
    console.info(formatLog("info", message, context));
  },
  warn(message: string, context?: LogContext): void {
    if (!shouldLog("warn")) return;
    console.warn(formatLog("warn", message, context));
  },
  error(message: string, context?: LogContext): void {
    if (!shouldLog("error")) return;
    console.error(formatLog("error", message, context));
  },
};

