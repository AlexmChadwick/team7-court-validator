import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RULE_CATALOG } from "../../src/domain/catalog";
import { createApp } from "../src/server";
import { citationWithPage } from "../src/tools/check-petition";
import { executeExplainRule } from "../src/tools/explain-rule";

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
