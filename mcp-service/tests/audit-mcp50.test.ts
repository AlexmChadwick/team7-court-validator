import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createApp, MAX_SESSIONS_PER_CLIENT, type ServerConfig } from "../src/server";
import { indianaCalendarToday, withUniqueIncidentIds } from "../src/tools/check-petition";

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
  const made = createApp({ allowedOrigin: ORIGIN, rateLimitMaxRequests: 1000, ...config });
  const server = await new Promise<Server>((resolve) => {
    const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
  });
  servers.push(server);
  closers.push(() => made.close());
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return { ...made, url: `http://127.0.0.1:${port}` };
}

afterEach(async () => {
  closers.splice(0).forEach((c) => c());
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
});

const pad = (n: number) => String(n).padStart(2, "0");
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const CENTRAL = ["Lake", "Porter", "LaPorte", "Newton", "Jasper", "Starke", "Gibson", "Posey", "Vanderburgh", "Warrick", "Spencer", "Perry"];
const EASTERN = ["Pulaski", "Marshall", "St. Joseph", "Pike", "Knox", "Dubois"];

describe("indianaCalendarToday by county", () => {
  const instant = new Date("2026-07-15T04:30:00.000Z");
  it.each(CENTRAL)("%s uses the Central day", (county) => {
    expect(day(indianaCalendarToday(instant, county))).toBe("2026-07-14");
  });
  it.each(EASTERN)("%s uses the Eastern day", (county) => {
    expect(day(indianaCalendarToday(instant, county))).toBe("2026-07-15");
  });
  it("accepts spelling variants of a Central county", () => {
    expect(day(indianaCalendarToday(instant, "La Porte"))).toBe("2026-07-14");
    expect(day(indianaCalendarToday(instant, "lake"))).toBe("2026-07-14");
  });
});

describe("indianaCalendarToday around daylight saving edges", () => {
  // Eastern midnight: Mar 8 05:00Z (EST), Mar 9 04:00Z (EDT), Nov 1 04:00Z (EDT), Nov 2 05:00Z (EST).
  // Central midnight: Mar 8 06:00Z (CST), Mar 9 05:00Z (CDT), Nov 1 05:00Z (CDT), Nov 2 06:00Z (CST).
  const cases: Array<[string, string, string]> = [
    ["2026-03-08T04:59:59Z", "Marion", "2026-03-07"],
    ["2026-03-08T05:00:00Z", "Marion", "2026-03-08"],
    ["2026-03-09T03:59:59Z", "Marion", "2026-03-08"],
    ["2026-03-09T04:00:00Z", "Marion", "2026-03-09"],
    ["2026-03-08T05:59:59Z", "Lake", "2026-03-07"],
    ["2026-03-08T06:00:00Z", "Lake", "2026-03-08"],
    ["2026-03-09T04:59:59Z", "Lake", "2026-03-08"],
    ["2026-03-09T05:00:00Z", "Lake", "2026-03-09"],
    ["2026-11-01T03:59:59Z", "Marion", "2026-10-31"],
    ["2026-11-01T04:00:00Z", "Marion", "2026-11-01"],
    ["2026-11-02T04:59:59Z", "Marion", "2026-11-01"],
    ["2026-11-02T05:00:00Z", "Marion", "2026-11-02"],
    ["2026-11-01T04:59:59Z", "Lake", "2026-10-31"],
    ["2026-11-01T05:00:00Z", "Lake", "2026-11-01"],
    ["2026-11-02T05:59:59Z", "Lake", "2026-11-01"],
    ["2026-11-02T06:00:00Z", "Lake", "2026-11-02"],
    // No county: the later of the two days.
    ["2026-03-08T05:30:00Z", "", "2026-03-08"],
    ["2026-11-02T05:30:00Z", "", "2026-11-02"],
  ];
  it.each(cases)("%s in %s county is %s", (iso, county, expected) => {
    expect(day(indianaCalendarToday(new Date(iso), county))).toBe(expected);
  });
});

describe("indianaCalendarToday on a UTC+12 host", () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
  it.each(["Pacific/Auckland", "Etc/GMT-12"])("keeps the Indiana civil day when TZ is %s", (tz) => {
    process.env.TZ = tz;
    // 04:30Z on July 15 is 00:30 in Indianapolis and 23:30 on July 14 in Chicago.
    const instant = new Date("2026-07-15T04:30:00.000Z");
    expect(day(indianaCalendarToday(instant, "Marion"))).toBe("2026-07-15");
    expect(day(indianaCalendarToday(instant, "Lake"))).toBe("2026-07-14");
  });
  it("flags tomorrow as a future date when TZ is Etc/GMT-12", async () => {
    process.env.TZ = "Etc/GMT-12";
    const { executeCheckPetition } = await import("../src/tools/check-petition");
    const { vi } = await import("vitest");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-15T04:30:00.000Z"));
    try {
      const result = await executeCheckPetition({
        detail: "full",
        petition: {
          county: "Marion",
          incidents: [{ date: "2026-07-16", place: "library lobby", description: "He shoved me against the wall and I fell." }],
        },
      });
      expect(result.findings?.some((finding) => finding.ruleId === "future-date")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("session caps under concurrent initialize", () => {
  const init = (url: string) => fetch(`${url}/mcp`, { method: "POST", headers: MCP_HEADERS, body: JSON.stringify(INIT) });

  it("never opens more than maxSessions at once", async () => {
    const { url, sessions } = await start({ maxSessions: 2, sessionIdleMs: 60 * 60_000 });
    const responses = await Promise.all(Array.from({ length: 6 }, () => init(url)));
    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(2);
    expect(statuses.filter((s) => s === 503)).toHaveLength(4);
    expect(sessions.size).toBe(2);
  });

  it("never opens more than the per-client cap at once", async () => {
    const { url, sessions } = await start({ maxSessions: 50, sessionIdleMs: 60 * 60_000 });
    const responses = await Promise.all(Array.from({ length: 8 }, () => init(url)));
    expect(sessions.size).toBeLessThanOrEqual(MAX_SESSIONS_PER_CLIENT);
    expect(responses.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(MAX_SESSIONS_PER_CLIENT);
  });

  it("concurrent initializes that evict idle sessions stay within the per-client cap", async () => {
    const { url, sessions } = await start({ maxSessions: 50, sessionIdleMs: 60 * 60_000 });
    for (let i = 0; i < MAX_SESSIONS_PER_CLIENT; i += 1) expect((await init(url)).status).toBe(200);
    const responses = await Promise.all(Array.from({ length: 5 }, () => init(url)));
    for (const r of responses) {
      expect([200, 503]).toContain(r.status);
      if (r.status === 503) expect(r.headers.get("retry-after")).toBe("1");
    }
    expect(sessions.size).toBeLessThanOrEqual(MAX_SESSIONS_PER_CLIENT);
  });
});

describe("explicit incident ids", () => {
  it("keeps a caller's unique id when earlier incidents omit theirs", () => {
    const rows = [{ id: "" }, { id: "inc-1" }, { id: "" }, { id: "inc-2" }];
    expect(withUniqueIncidentIds(rows).map((r) => r.id)).toEqual(["inc-3", "inc-1", "inc-4", "inc-2"]);
  });
  it("renames only the later copy of a duplicate id", () => {
    const rows = [{ id: "a" }, { id: "a" }, { id: "inc-1" }];
    expect(withUniqueIncidentIds(rows).map((r) => r.id)).toEqual(["a", "inc-2", "inc-1"]);
  });
  it("returns the same objects when every id is already unique", () => {
    const rows = [{ id: "x" }, { id: "y" }];
    const out = withUniqueIncidentIds(rows);
    expect(out[0]).toBe(rows[0]);
    expect(out[1]).toBe(rows[1]);
  });
});
