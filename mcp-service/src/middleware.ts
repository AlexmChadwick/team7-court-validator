import type { NextFunction, Request, Response } from "express";

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
}

/**
 * Extracts the real client IP address.
 * Follows the project convention where Traefik appends the real peer IP last in X-Forwarded-For.
 */
export function getClientIp(req: Request): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim().length > 0) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return req.socket.remoteAddress || "127.0.0.1";
}

/**
 * CORS middleware that strictly allows only the configured origin.
 * Never uses wildcard (*).
 */
export function createCorsMiddleware(allowedOrigin: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;

    // Requests without Origin header (e.g. server-to-server or non-browser clients) are allowed.
    if (!origin) {
      next();
      return;
    }

    if (origin !== allowedOrigin) {
      res.status(403).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: "Forbidden: CORS origin not allowed",
        },
        id: null,
      });
      return;
    }

    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, mcp-session-id, last-event-id");
    res.setHeader("Access-Control-Expose-Headers", "mcp-session-id");
    res.setHeader("Vary", "Origin");

    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }

    next();
  };
}

/**
 * Sliding window rate limiter per client IP.
 */
export function createRateLimiter(options: RateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 60;
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = getClientIp(req);
    const now = Date.now();
    const timestamps = (hits.get(ip) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: `Too many requests. Rate limit is ${maxRequests} requests per minute.`,
        },
        id: null,
      });
      return;
    }

    timestamps.push(now);
    hits.set(ip, timestamps);

    // Bound memory: prune stale IP entries if map grows large
    if (hits.size > 5000) {
      for (const [key, list] of hits.entries()) {
        if (list.length === 0 || now - list[list.length - 1] > windowMs) {
          hits.delete(key);
        }
      }
    }

    next();
  };
}

/**
 * Error handling middleware for payloads exceeding the 64 KB body size limit.
 */
export function handleBodySizeError(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (
    err &&
    typeof err === "object" &&
    ("type" in err && (err as { type?: string }).type === "entity.too.large" ||
     "status" in err && (err as { status?: number }).status === 413)
  ) {
    res.status(413).json({
      jsonrpc: "2.0",
      error: {
        code: -32700,
        message: "Payload too large. Request body exceeds the 64 KB limit.",
      },
      id: null,
    });
    return;
  }
  next(err);
}
