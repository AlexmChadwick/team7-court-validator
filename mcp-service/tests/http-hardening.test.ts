import type { Server } from "node:http";
import { request } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { JsonRpcBodySchema } from "../src/schemas";
import { createApp, type ServerConfig } from "../src/server";

const ORIGIN = "https://po-checker.chadwicklabs.com";
const MCP_HEADERS = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
const INIT = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } },
};

const servers: Server[] = [];
const closers: Array<() => void> = [];

async function start(config: ServerConfig = {}) {
  const made = createApp({ allowedOrigin: ORIGIN, ...config });
  const server = await new Promise<Server>((resolve) => {
    const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
  });
  servers.push(server);
  closers.push(() => made.close());
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return { ...made, port, url: `http://127.0.0.1:${port}` };
}

/** fetch refuses to set Host, so raw requests are used where the Host header matters. */
function raw(port: number, opts: { method?: string; path?: string; headers?: Record<string, string>; body?: string }) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; text: string }>(
    (resolve, reject) => {
      const req = request(
        { host: "127.0.0.1", port, method: opts.method ?? "POST", path: opts.path ?? "/mcp", headers: opts.headers },
        (res) => {
          let text = "";
          res.on("data", (c) => (text += c));
          res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
        },
      );
      req.on("error", reject);
      req.end(opts.body);
    },
  );
}

afterEach(async () => {
  closers.splice(0).forEach((c) => c());
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("Origin and Host checks (DNS rebinding)", () => {
  it("rejects a Host that is not ours, even with no Origin", async () => {
    const { port } = await start();
    const res = await raw(port, {
      headers: { ...MCP_HEADERS, Host: "evil.example.net" },
      body: JSON.stringify(INIT),
    });
    expect(res.status).toBe(403);
  });

  it("rejects a rebinding Host that carries our name as a prefix or suffix", async () => {
    const { port } = await start();
    for (const host of ["po-checker.chadwicklabs.com.evil.net", "evilpo-checker.chadwicklabs.com"]) {
      const res = await raw(port, { headers: { ...MCP_HEADERS, Host: host }, body: JSON.stringify(INIT) });
      expect(res.status).toBe(403);
    }
  });

  it("accepts the public Host and loopback", async () => {
    const { port } = await start();
    for (const host of ["po-checker.chadwicklabs.com", `127.0.0.1:${port}`, `localhost:${port}`]) {
      const res = await raw(port, { headers: { ...MCP_HEADERS, Host: host }, body: JSON.stringify(INIT) });
      expect(res.status, host).toBe(200);
    }
  });

  it("rejects Origin null, a sibling subdomain, and a different scheme", async () => {
    const { port } = await start();
    for (const origin of ["null", "https://evil.po-checker.chadwicklabs.com", "http://po-checker.chadwicklabs.com"]) {
      const res = await raw(port, { headers: { ...MCP_HEADERS, Origin: origin }, body: JSON.stringify(INIT) });
      expect(res.status, origin).toBe(403);
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    }
  });

  it("rejects a disallowed Origin on GET, DELETE and OPTIONS as well", async () => {
    const { port } = await start();
    for (const method of ["GET", "DELETE", "OPTIONS"]) {
      const res = await raw(port, { method, headers: { Origin: "https://evil.example.net" } });
      expect(res.status, method).toBe(403);
    }
  });

  it("answers a preflight for the allowed origin and lists the MCP headers browsers send", async () => {
    const { port } = await start();
    const res = await raw(port, { method: "OPTIONS", headers: { Origin: ORIGIN, "Access-Control-Request-Method": "POST" } });
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(ORIGIN);
    const allowed = String(res.headers["access-control-allow-headers"]).toLowerCase();
    for (const h of ["content-type", "accept", "mcp-session-id", "mcp-protocol-version", "last-event-id"]) {
      expect(allowed).toContain(h);
    }
    expect(String(res.headers["access-control-expose-headers"]).toLowerCase()).toContain("mcp-session-id");
  });

  it("accepts several comma separated origins, exactly", async () => {
    const { port } = await start({ allowedOrigin: `${ORIGIN}, http://localhost:4179` });
    const ok = await raw(port, { headers: { ...MCP_HEADERS, Origin: "http://localhost:4179" }, body: JSON.stringify(INIT) });
    expect(ok.status).toBe(200);
    const bad = await raw(port, { headers: { ...MCP_HEADERS, Origin: "http://localhost:4180" }, body: JSON.stringify(INIT) });
    expect(bad.status).toBe(403);
  });

  it("refuses to start with a wildcard origin", () => {
    expect(() => createApp({ allowedOrigin: "*" })).toThrow();
    expect(() => createApp({ allowedOrigin: `${ORIGIN},*` })).toThrow();
  });
});

describe("rate limit behind Traefik", () => {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });

  it("a client cannot dodge the limit by inventing X-Forwarded-For values the proxy did not add", async () => {
    const { port } = await start({ rateLimitMaxRequests: 3 });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      // Traefik appends the real peer on the right. Everything to its left is attacker input.
      const res = await raw(port, { headers: { ...MCP_HEADERS, "X-Forwarded-For": `10.9.9.${i}, 203.0.113.7` }, body });
      statuses.push(res.status);
    }
    expect(statuses.slice(3).every((s) => s === 429)).toBe(true);
  });

  it("two different real clients behind the proxy get separate budgets", async () => {
    const { port } = await start({ rateLimitMaxRequests: 2 });
    const hit = (ip: string) => raw(port, { headers: { ...MCP_HEADERS, "X-Forwarded-For": ip }, body });
    await hit("203.0.113.1");
    await hit("203.0.113.1");
    expect((await hit("203.0.113.1")).status).toBe(429);
    expect((await hit("203.0.113.2")).status).not.toBe(429);
  });

  it("with no trusted proxy configured, X-Forwarded-For is ignored entirely", async () => {
    const { port } = await start({ rateLimitMaxRequests: 3, trustProxy: false });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await raw(port, { headers: { ...MCP_HEADERS, "X-Forwarded-For": `198.51.100.${i}` }, body });
      statuses.push(res.status);
    }
    expect(statuses.slice(3).every((s) => s === 429)).toBe(true);
  });

  it("an IPv6 client cannot rotate addresses inside its own /64 to dodge the limit", async () => {
    const { port } = await start({ rateLimitMaxRequests: 2 });
    const hit = (ip: string) => raw(port, { headers: { ...MCP_HEADERS, "X-Forwarded-For": ip }, body });
    await hit("2001:db8:1:2::1");
    await hit("2001:db8:1:2::2");
    expect((await hit("2001:db8:1:2:ffff::3")).status).toBe(429);
  });

  it("limits requests before reading the body", async () => {
    const { port } = await start({ rateLimitMaxRequests: 1 });
    await raw(port, { headers: MCP_HEADERS, body });
    const res = await raw(port, { headers: MCP_HEADERS, body: "{not json" });
    expect(res.status).toBe(429);
  });
});

describe("request validation", () => {
  it("rejects malformed JSON without echoing it and without logging it", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { port } = await start();
    const res = await raw(port, { headers: MCP_HEADERS, body: '{"secret":"317-555-0199" oops' });
    expect(res.status).toBe(400);
    expect(res.text).not.toContain("555");
    expect(res.text).not.toContain("secret");
    expect(JSON.stringify([errSpy.mock.calls, logSpy.mock.calls])).not.toContain("555");
    expect(errSpy).not.toHaveBeenCalled();
  });

  it("rejects bodies that are not JSON-RPC", async () => {
    const { port } = await start();
    for (const b of ["[]", "123", '"x"', "null", '{"hello":"world"}', '{"jsonrpc":"1.0","method":"x"}', `{"jsonrpc":"2.0","method":${JSON.stringify("x".repeat(500))}}`]) {
      const res = await raw(port, { headers: MCP_HEADERS, body: b });
      expect(res.status, b.slice(0, 40)).toBe(400);
    }
  });

  it("accepts a batch of exactly 20 messages, the documented limit", async () => {
    const { port } = await start();
    const batch = Array.from({ length: 20 }, (_, id) => ({ jsonrpc: "2.0", id, method: "ping" }));
    const res = await raw(port, { headers: MCP_HEADERS, body: JSON.stringify(batch) });
    expect(res.status).toBe(200);
  });

  it("rejects an oversized batch of 21 messages before schema parsing", async () => {
    const { port } = await start();
    const parse = vi.spyOn(JsonRpcBodySchema, "safeParse");
    const batch = Array.from({ length: 21 }, () => null);
    const res = await raw(port, { headers: MCP_HEADERS, body: JSON.stringify(batch) });
    expect(res.status).toBe(400);
    expect(JSON.parse(res.text).error).toEqual({
      code: -32600,
      message: "A JSON-RPC batch may contain at most 20 messages.",
    });
    expect(parse).not.toHaveBeenCalled();
  });

  it("answers a numeric id that overflows to Infinity with -32700 (SDK parse error), not -32600", async () => {
    const { port } = await start();
    const res = await raw(port, { headers: MCP_HEADERS, body: '{"jsonrpc":"2.0","id":1e999,"method":"ping"}' });
    expect(res.status).toBe(400);
    expect(JSON.parse(res.text)).toEqual({
      jsonrpc: "2.0",
      error: { code: -32700, message: "Parse error: Invalid JSON-RPC message" },
      id: null,
    });
  });

  it("rejects a batch containing more than one tools/call with a clear JSON-RPC error", async () => {
    const { port } = await start();
    const call = (id: number) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "list_rules", arguments: {} } });
    const res = await raw(port, { headers: MCP_HEADERS, body: JSON.stringify([call(1), call(2)]) });
    expect(res.status).toBe(400);
    expect(JSON.parse(res.text).error).toMatchObject({ code: -32600, message: expect.stringContaining("at most one") });
  });

  it("bounds the worst allowed whole petition request and keeps health responsive", async () => {
    const { url } = await start({ rateLimitMaxRequests: 100 });
    const answers = fictionalAnswers();
    const chunk = "a.".repeat(490);
    answers.petition.incidents = Array.from({ length: 6 }, (_, id) => ({
      ...answers.petition.incidents[0], id: `inc-${id}`, description: chunk,
    }));
    const requestStarted = Date.now();
    const request = fetch(`${url}/mcp`, {
      method: "POST", headers: MCP_HEADERS,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_petition", arguments: answers } }),
    });
    const healthStarted = Date.now();
    const health = await fetch(`${url}/health`);
    const healthMs = Date.now() - healthStarted;
    const response = await request;
    expect(response.status).toBe(200);
    expect(Date.now() - requestStarted).toBeLessThan(1500);
    expect(health.status).toBe(200);
    expect(healthMs).toBeLessThan(750);
  });

  it("admits at most two check_petition calls and returns 503 with Retry-After", async () => {
    let admitted = 0;
    let releaseAdmitted: () => void = () => undefined;
    let release: Promise<void>;
    const { url } = await start({
      rateLimitMaxRequests: 100,
      checkPetitionAdmissionHook: async () => {
        admitted += 1;
        await release;
      },
    });
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_petition", arguments: fictionalAnswers() } });
    const call = async () => {
      const response = await fetch(`${url}/mcp`, {
        method: "POST",
        headers: MCP_HEADERS,
        body,
        signal: AbortSignal.timeout(1500),
      });
      await response.text();
      return response;
    };

    for (const expectedAdmissions of [2, 4]) {
      release = new Promise<void>((resolve) => (releaseAdmitted = resolve));
      const calls = [call(), call()];
      const settled = Promise.allSettled(calls);
      try {
        await vi.waitFor(() => expect(admitted).toBe(expectedAdmissions), { timeout: 750 });
        const rejected = await call();
        expect(rejected.status).toBe(503);
        expect(rejected.headers.get("retry-after")).toBe("1");
      } finally {
        releaseAdmitted();
        await settled;
      }
      expect((await Promise.all(calls)).map((response) => response.status)).toEqual([200, 200]);
    }
  });

  it("releases check_petition admission slots when the handler throws", async () => {
    let admitted = 0;
    let releaseAdmitted: () => void = () => undefined;
    let twoWaiting: () => void = () => undefined;
    const release = new Promise<void>((resolve) => (releaseAdmitted = resolve));
    const ready = new Promise<void>((resolve) => (twoWaiting = resolve));
    const { url } = await start({
      rateLimitMaxRequests: 100,
      checkPetitionAdmissionHook: async () => {
        admitted += 1;
        if (admitted === 1) throw new Error("controlled handler failure");
        if (admitted === 3) twoWaiting();
        await release;
      },
    });
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_petition", arguments: fictionalAnswers() } });
    const call = () => fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body });

    const failed = await call();
    await failed.text();
    expect(failed.status).toBe(500);
    const calls = [call(), call()];
    try {
      await vi.waitFor(() => expect(admitted).toBe(3));
      expect((await call()).status).toBe(503);
    } finally {
      releaseAdmitted();
    }
    expect((await Promise.all(calls)).map((response) => response.status)).toEqual([200, 200]);
  });

  it("releases check_petition admission slots when the handler times out", async () => {
    let admitted = 0;
    let releaseAdmitted: () => void = () => undefined;
    const release = new Promise<void>((resolve) => (releaseAdmitted = resolve));
    const { url } = await start({
      rateLimitMaxRequests: 100,
      checkPetitionAdmissionHook: async () => {
        admitted += 1;
        if (admitted === 1) {
          await new Promise<void>((_resolve, reject) => {
            const timer = setTimeout(() => reject(new DOMException("controlled timeout", "TimeoutError")), 10);
            timer.unref();
          });
        } else {
          await release;
        }
      },
    });
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_petition", arguments: fictionalAnswers() } });
    const call = () => fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body });

    const timedOut = await call();
    await timedOut.text();
    expect(timedOut.status).toBe(500);
    const calls = [call(), call()];
    try {
      await vi.waitFor(() => expect(admitted).toBe(3));
      expect((await call()).status).toBe(503);
    } finally {
      releaseAdmitted();
    }
    expect((await Promise.all(calls)).map((response) => response.status)).toEqual([200, 200]);
  });

  it("releases check_petition admission slots after a client abort", async () => {
    let admitted = 0;
    let releaseFirst: () => void = () => undefined;
    let firstWaiting: () => void = () => undefined;
    let releaseOthers: () => void = () => undefined;
    const firstRelease = new Promise<void>((resolve) => (releaseFirst = resolve));
    const firstReady = new Promise<void>((resolve) => (firstWaiting = resolve));
    const otherRelease = new Promise<void>((resolve) => (releaseOthers = resolve));
    const { url } = await start({
      rateLimitMaxRequests: 100,
      checkPetitionAdmissionHook: async () => {
        admitted += 1;
        if (admitted === 1) {
          firstWaiting();
          await firstRelease;
        } else {
          await otherRelease;
        }
      },
    });
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_petition", arguments: fictionalAnswers() } });
    const call = (signal?: AbortSignal) => fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body, signal });
    const controller = new AbortController();
    const aborted = call(controller.signal);
    await firstReady;
    controller.abort();
    await expect(aborted).rejects.toThrow();
    releaseFirst();
    await new Promise<void>((resolve) => setImmediate(resolve));

    const calls = [call(), call()];
    try {
      await vi.waitFor(() => expect(admitted).toBe(3));
      expect((await call()).status).toBe(503);
    } finally {
      releaseOthers();
    }
    expect((await Promise.all(calls)).map((response) => response.status)).toEqual([200, 200]);
  });

  it("rejects a compressed body instead of inflating it", async () => {
    const { port } = await start();
    const res = await raw(port, { headers: { ...MCP_HEADERS, "Content-Encoding": "gzip" }, body: "x" });
    expect([400, 415]).toContain(res.status);
  });

  it("rejects the wrong content type", async () => {
    const { port } = await start();
    const res = await raw(port, { headers: { "Content-Type": "text/plain", Accept: MCP_HEADERS.Accept }, body: JSON.stringify(INIT) });
    expect([400, 415]).toContain(res.status);
  });

  it("rejects a session id that is not a UUID without echoing it", async () => {
    const { port } = await start();
    const res = await raw(port, { headers: { ...MCP_HEADERS, "mcp-session-id": "<script>317-555-0199" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
    expect([400, 404]).toContain(res.status);
    expect(res.text).not.toContain("555");
  });

  it("answers unknown paths and methods with fixed JSON, and sets no X-Powered-By", async () => {
    const { port } = await start();
    const missing = await raw(port, { method: "GET", path: "/nope" });
    expect(missing.status).toBe(404);
    expect(missing.headers["x-powered-by"]).toBeUndefined();
    const put = await raw(port, { method: "PUT", headers: MCP_HEADERS, body: "{}" });
    expect(put.status).toBe(405);
  });

  it("keeps the body cap at exactly 64 KB", async () => {
    const { port } = await start();
    const pad = (n: number) => JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { p: "x".repeat(n) } });
    const over = await raw(port, { headers: MCP_HEADERS, body: pad(65536) });
    expect(over.status).toBe(413);
    const under = await raw(port, { headers: MCP_HEADERS, body: pad(60000) });
    expect(under.status).not.toBe(413);
  });

  it("a tool failure reaches the caller as fixed text with no input in it", async () => {
    const { url } = await start();
    const init = await fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    const sid = init.headers.get("mcp-session-id")!;
    const headers = { ...MCP_HEADERS, "mcp-session-id": sid };
    await fetch(`${url}/mcp`, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) });
    const answers = fictionalAnswers();
    const call = await fetch(`${url}/mcp`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "check_petition", arguments: { petition: { ...answers.petition, relationship: "SECRET-317-555-0199" } } },
      }),
    });
    const text = await call.text();
    expect(text).not.toContain("555");
    expect(text).not.toContain("SECRET");
    expect(text).toContain("petition.relationship");
  });

  it("list_rules and find_resources validation errors never echo input", async () => {
    const { url } = await start();
    for (const [name, args] of [
      ["list_rules", { severity: "SECRET317-555-0199" }],
      ["find_resources", { category: "SECRET317-555-0199" }],
    ] as const) {
      const response = await fetch(`${url}/mcp`, {
        method: "POST", headers: MCP_HEADERS,
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
      });
      const text = await response.text();
      expect(text).toContain("Invalid input");
      expect(text).not.toContain("SECRET");
      expect(text).not.toContain("555");
    }
  });
});

describe("sessions cannot pile up", () => {
  it.each([
    [undefined, 5],
    ["1e308", 5],
    [" 6 ", 6],
    ["35791", 35791],
    ["35792", 5],
  ] as const)("uses the expected idle timeout for %j", async (value, minutes) => {
    vi.stubEnv("MCP_SESSION_IDLE_MINUTES", value);
    let now = 0;
    const { url, sessions, sweepIdleSessions } = await start({ now: () => now });
    const init = await fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    await init.text();
    expect(init.status).toBe(200);
    now = minutes * 60_000 - 1;
    expect(await sweepIdleSessions()).toBe(0);
    now += 2;
    expect(await sweepIdleSessions()).toBe(1);
    expect(sessions.size).toBe(0);
  });

  it("evicts only that client's least recently used session after three", async () => {
    let now = 0;
    const { url, sessions } = await start({ now: () => now, rateLimitMaxRequests: 100 });
    const init = async (ip: string) => {
      now += 1;
      return fetch(`${url}/mcp`, { method: "POST", headers: { ...MCP_HEADERS, "X-Forwarded-For": ip }, body: JSON.stringify(INIT) });
    };
    const other = await init("203.0.113.20");
    const owned = [await init("203.0.113.10"), await init("203.0.113.10"), await init("203.0.113.10")];
    const oldest = owned[0].headers.get("mcp-session-id")!;
    const fourth = await init("203.0.113.10");
    expect(fourth.status).toBe(200);
    expect(sessions.size).toBe(4);
    expect(sessions.has(oldest)).toBe(false);
    expect(sessions.has(other.headers.get("mcp-session-id")!)).toBe(true);
  });
  it("sweeps sessions idle for longer than the limit", async () => {
    let now = 1_000_000;
    const { url, sessions, sweepIdleSessions } = await start({ sessionIdleMs: 30 * 60_000, now: () => now });
    const init = await fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    expect(init.status).toBe(200);
    expect(sessions.size).toBe(1);
    now += 29 * 60_000;
    expect(await sweepIdleSessions()).toBe(0);
    expect(sessions.size).toBe(1);
    now += 2 * 60_000;
    expect(await sweepIdleSessions()).toBe(1);
    expect(sessions.size).toBe(0);
  });

  it("activity keeps a session alive", async () => {
    let now = 0;
    const { url, sessions, sweepIdleSessions } = await start({ sessionIdleMs: 30 * 60_000, now: () => now });
    const init = await fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    const sid = init.headers.get("mcp-session-id")!;
    now += 20 * 60_000;
    await fetch(`${url}/mcp`, { method: "POST", headers: { ...MCP_HEADERS, "mcp-session-id": sid }, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) });
    now += 20 * 60_000;
    expect(await sweepIdleSessions()).toBe(0);
    expect(sessions.size).toBe(1);
  });

  it("refuses new sessions beyond the maximum, and frees room once one is swept", async () => {
    let now = 0;
    const { url, sessions, sweepIdleSessions } = await start({ maxSessions: 2, sessionIdleMs: 60_000, now: () => now, rateLimitMaxRequests: 100 });
    const init = () => fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    expect((await init()).status).toBe(200);
    expect((await init()).status).toBe(200);
    const full = await init();
    expect(full.status).toBe(503);
    expect(full.headers.get("retry-after")).toBeTruthy();
    expect(sessions.size).toBe(2);
    now += 61_000;
    // The initialize above swept the two idle sessions itself to make room for the new one.
    expect((await init()).status).toBe(200);
    expect(sessions.size).toBe(1);
    expect(await sweepIdleSessions()).toBe(0);
  });

  it("does not keep a session when initialize itself fails", async () => {
    const { port, sessions } = await start();
    const res = await raw(port, { headers: { "Content-Type": "application/json", Accept: "text/plain" }, body: JSON.stringify(INIT) });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(sessions.size).toBe(0);
  });

  it("a sweep timer runs on its own and does not hold the process open", async () => {
    const { sweeper } = await start({ sessionIdleMs: 60_000 });
    expect(sweeper.hasRef()).toBe(false);
  });

  it("DELETE ends a session", async () => {
    const { url, sessions } = await start();
    const init = await fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });
    const sid = init.headers.get("mcp-session-id")!;
    const del = await fetch(`${url}/mcp`, { method: "DELETE", headers: { "mcp-session-id": sid } });
    expect(del.status).toBeLessThan(300);
    expect(sessions.size).toBe(0);
  });
});
