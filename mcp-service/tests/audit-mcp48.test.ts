import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RULE_CATALOG } from "../../src/domain/catalog";
import { createApp } from "../src/server";
import { citationWithPage, executeCheckPetition } from "../src/tools/check-petition";
import { executeExplainRule } from "../src/tools/explain-rule";
import { executeFindResources } from "../src/tools/find-resources";

const RULES = "po-checker://rules";

describe("explain_rule and the rules resource cite a paged source", () => {
  const { app } = createApp({
    allowedOrigin: "https://po-checker.chadwicklabs.com",
  });
  let server: Server;
  let base = "";
  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (typeof addr === "object" && addr) base = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });
  afterAll(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );

  it("uses the same paged citation as check_petition, not the first citation", async () => {
    const ruleId = "harassment-no-ex-parte";
    const citations = RULE_CATALOG.find((rule) => rule.ruleId === ruleId)?.citations ?? [];
    const result = executeExplainRule({ ruleId });

    expect(result.citation).toBe(citationWithPage(citations));
    expect(result.citation).toMatch(/\(p\. 29\)/);
    expect(result.citation).not.toContain("§ 9(b)");
    // The full list is unchanged, so the statute citation is still available.
    expect(result.citations[0]?.location).toBe("§ 9(b)");

    const client = new Client({ name: "audit", version: "0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
    try {
      const read = await client.readResource({ uri: RULES });
      const text = read.contents[0] && "text" in read.contents[0] ? read.contents[0].text : "";
      const rules = (JSON.parse(text) as { rules: { ruleId: string; citation: string }[] }).rules;
      const relief = rules.find((rule) => rule.ruleId === "relief-none");
      expect(relief?.citation).toMatch(/\(p\. 4\)/);
      expect(relief?.citation).not.toContain("Relief step");
    } finally {
      await client.close();
    }
  });
});

const MCP_HEADERS = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
const INIT = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } },
};

describe("incident dates use the Indiana calendar", () => {
  it("flags an incident dated tomorrow in Indiana while it is already that UTC day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-15T03:30:00.000Z"));
    try {
      const result = await executeCheckPetition({
        detail: "full",
        petition: {
          county: "Marion",
          incidents: [
            {
              date: "July 15, 2026",
              place: "library lobby",
              description: "He shoved me against the wall and I fell.",
            },
          ],
        },
      });
      expect(result.findings?.some((finding) => finding.ruleId === "future-date")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses Central time for Lake and Eastern time for Marion, and the later day if the county is missing", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-15T04:30:00.000Z"));
    const future = async (county?: string) => {
      const result = await executeCheckPetition({
        detail: "full",
        petition: {
          ...(county === undefined ? {} : { county }),
          incidents: [
            {
              date: "2026-07-15",
              place: "library lobby",
              description: "He shoved me against the wall and I fell.",
            },
          ],
        },
      });
      return result.findings?.some((finding) => finding.ruleId === "future-date") ?? false;
    };
    try {
      // 04:30Z is 23:30 the previous evening in Central and 00:30 the same UTC day in Eastern.
      expect(await future("Lake")).toBe(true);
      expect(await future("La Porte")).toBe(true);
      expect(await future("Marion")).toBe(false);
      // Missing or unknown: the later of the two calendar days, which is July 15 here.
      expect(await future(undefined)).toBe(false);
      expect(await future("Not A County")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("omitted incident ids", () => {
  it("keeps invalid-date finding ids unique when several incidents omit an id", async () => {
    const result = await executeCheckPetition({
      detail: "full",
      petition: {
        incidents: [
          {
            date: "February 31, 2024",
            place: "library lobby",
            description: "He shoved me against the wall and I fell.",
          },
          {
            date: "April 31, 2024",
            place: "library lobby",
            description: "He shoved me against the wall and I fell again.",
          },
        ],
      },
    });
    const ids = (result.findings ?? []).filter((finding) => finding.ruleId === "invalid-date").map((finding) => finding.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe("St. Joseph court names", () => {
  async function courtMessage(courtName: string): Promise<string> {
    const result = await executeCheckPetition({
      detail: "full",
      petition: { county: "Marion" },
      extras: { courtName },
    });
    return result.findings?.find((finding) => finding.ruleId === "court-county")?.message ?? "";
  }

  it("does not treat a dotted county name as a pattern", async () => {
    expect(await courtMessage("StX Joseph Circuit Court")).not.toContain("St. Joseph");
    expect(await courtMessage("St. Joseph Circuit Court")).toContain("St. Joseph");
  });
});

describe("oversized map-service responses", () => {
  it("cancels a body whose Content-Length is over the cap", async () => {
    let cancelled = false;
    const body = new ReadableStream({
      pull(controller) {
        controller.enqueue(new Uint8Array([1]));
      },
      cancel() {
        cancelled = true;
      },
    });
    const response = new Response(body, {
      headers: { "content-length": String(3 * 1024 * 1024) },
    });
    const result = await executeFindResources(
      {},
      {
        mapServiceUrl: "http://map-audit-oversize.example",
        fetchFn: async () => response,
      },
    );
    expect(result.error).toMatch(/more data than expected/);
    expect(cancelled).toBe(true);
  });
});

describe("per-client session cap under concurrent initialize", () => {
  it("stays at three sessions when two initializes race an eviction", async () => {
    const { app, sessions, close } = createApp({
      allowedOrigin: "https://po-checker.chadwicklabs.com",
      rateLimitMaxRequests: 100,
    });
    const http = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    });
    const addr = http.address();
    const base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    const owner = "203.0.113.77";
    const originalClose = StreamableHTTPServerTransport.prototype.close;
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let gated = false;
    StreamableHTTPServerTransport.prototype.close = async function (this: StreamableHTTPServerTransport) {
      if (!gated) {
        gated = true;
        await gate;
      }
      return originalClose.call(this);
    };
    const init = async () => {
      const response = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { ...MCP_HEADERS, "X-Forwarded-For": owner },
        body: JSON.stringify(INIT),
      });
      await response.text();
      return response.status;
    };
    try {
      for (let n = 0; n < 3; n += 1) expect(await init()).toBe(200);
      const raced = Promise.all([init(), init()]);
      await new Promise((resolve) => setTimeout(resolve, 50));
      release();
      const statuses = await raced;
      expect(statuses.every((status) => status === 200 || status === 503)).toBe(true);
      const owned = [...sessions.values()].filter((record) => record.clientKey === owner).length;
      expect(owned).toBeLessThanOrEqual(3);
    } finally {
      release();
      StreamableHTTPServerTransport.prototype.close = originalClose;
      close();
      await new Promise<void>((resolve) => http.close(() => resolve()));
    }
  });
});
