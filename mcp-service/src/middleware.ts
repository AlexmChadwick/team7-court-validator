import type { NextFunction, Request, Response } from "express";
import { isIP } from "node:net";

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  /** Most distinct clients remembered at once. The oldest entry is dropped beyond this. */
  maxTrackedClients?: number;
}

/** A JSON-RPC error body with fixed text. Nothing the caller sent is ever copied into it. */
export function rpcError(res: Response, status: number, code: number, message: string): void {
  res.status(status).json({ jsonrpc: "2.0", error: { code, message }, id: null });
}

// ---------------------------------------------------------------------------------------------
// Origin and Host: the MCP Streamable HTTP spec requires servers to validate Origin on every
// connection to stop DNS rebinding, and a Host check closes the same hole for clients that send
// no Origin at all.
// ---------------------------------------------------------------------------------------------

/** Parses "https://a.example, http://localhost:4179" into exact, normalized origins. */
export function parseOrigins(list: string): string[] {
  const origins = list
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      if (item.includes("*")) throw new Error("ALLOWED_ORIGIN must not contain a wildcard");
      let url: URL;
      try {
        url = new URL(item);
      } catch {
        throw new Error("ALLOWED_ORIGIN must be a list of origins such as https://example.org");
      }
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("ALLOWED_ORIGIN entries must be http or https origins");
      }
      return url.origin;
    });
  if (origins.length === 0) throw new Error("ALLOWED_ORIGIN is empty");
  return origins;
}

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** Host names (no port) the service answers to: its public names, loopback, and any extras. */
export function allowedHostnames(origins: string[], extra: string[] = []): Set<string> {
  const names = new Set<string>(LOOPBACK_HOSTS);
  for (const origin of origins) names.add(new URL(origin).hostname.toLowerCase());
  for (const item of extra) if (item.trim()) names.add(item.trim().toLowerCase());
  return names;
}

function hostnameOf(hostHeader: string): string | null {
  const match = /^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i.exec(hostHeader.trim());
  return match ? match[1].toLowerCase() : null;
}

export function createHostCheck(hostnames: Set<string>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.host;
    const name = typeof header === "string" ? hostnameOf(header) : null;
    if (!name || !hostnames.has(name)) {
      rpcError(res, 403, -32000, "Forbidden: host not allowed");
      return;
    }
    next();
  };
}

/**
 * Strict CORS and Origin validation. A request with an Origin header must match one of the
 * configured origins exactly (so "null", other schemes, ports and subdomains are all refused).
 * A request with no Origin header is not a browser cross-site request and is allowed through.
 */
export function createOriginCheck(origins: string[]) {
  const allowed = new Set(origins);
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    res.setHeader("Vary", "Origin");

    if (origin === undefined) {
      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    if (typeof origin !== "string" || !allowed.has(origin)) {
      rpcError(res, 403, -32000, "Forbidden: origin not allowed");
      return;
    }

    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Expose-Headers", "mcp-session-id");

    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Accept, mcp-session-id, mcp-protocol-version, last-event-id",
      );
      res.setHeader("Access-Control-Max-Age", "600");
      res.status(204).end();
      return;
    }
    next();
  };
}

// ---------------------------------------------------------------------------------------------
// Client address and rate limit
// ---------------------------------------------------------------------------------------------

/**
 * Express "trust proxy" setting. X-Forwarded-For is honored only when the connection comes from a
 * trusted proxy, and then the right-most address that is not itself a trusted proxy is the client.
 * Everything to the left of that is client-supplied and ignored. The default trusts loopback and
 * private address ranges, which is where Traefik sits on the Docker network.
 */
export function parseTrustProxy(value: string | undefined): boolean | number | string {
  if (value === undefined || value.trim() === "") return "loopback, linklocal, uniquelocal";
  const text = value.trim();
  if (text === "false" || text === "0") return false;
  if (/^\d+$/.test(text)) return Number(text);
  return text;
}

/** One bucket per client. IPv6 clients are bucketed by /64 so rotating inside a /64 gains nothing. */
export function clientKey(req: Request): string {
  const ip = (req.ip || req.socket.remoteAddress || "unknown").replace(/^::ffff:/i, "");
  if (isIP(ip) === 6) {
    const groups = expandIpv6(ip);
    return groups ? `${groups.slice(0, 4).join(":")}::/64` : ip;
  }
  return ip;
}

function expandIpv6(ip: string): string[] | null {
  const zone = ip.split("%")[0];
  const [head, tail] = zone.split("::");
  const left = head ? head.split(":") : [];
  const right = tail !== undefined && tail ? tail.split(":") : [];
  if (tail === undefined) return left.length === 8 ? left.map((g) => g.toLowerCase().padStart(4, "0")) : null;
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  return [...left, ...Array(missing).fill("0"), ...right].map((g) => g.toLowerCase().padStart(4, "0"));
}

/** Sliding window rate limiter per client. It runs before the body is read. */
export function createRateLimiter(options: RateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 60;
  const maxTracked = options.maxTrackedClients ?? 10_000;
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = clientKey(req);
    const now = Date.now();
    const timestamps = (hits.get(key) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - timestamps[0])) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      rpcError(res, 429, -32000, `Too many requests. Rate limit is ${maxRequests} requests per ${Math.round(windowMs / 1000)} seconds.`);
      return;
    }

    timestamps.push(now);
    hits.delete(key);
    hits.set(key, timestamps);

    // Bounded memory: Map keeps insertion order, and a client re-inserts on each request, so the
    // first key is the least recently seen one.
    while (hits.size > maxTracked) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }

    next();
  };
}
