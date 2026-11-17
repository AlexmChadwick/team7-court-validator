import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { createApp } from "../src/server";

describe("integration tests: Streamable HTTP MCP server", () => {
  let server: Server;
  let baseUrl: string;
  let clientTransport: StreamableHTTPClientTransport;
  let client: Client;

  beforeAll(async () => {
    // Start server on an ephemeral port with test rate limit settings
    const { app } = createApp({
      allowedOrigin: "https://po-checker.chadwicklabs.com",
      rateLimitMaxRequests: 50,
      rateLimitWindowMs: 60_000,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (typeof addr === "object" && addr) {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    clientTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    client = new Client({ name: "test-mcp-client", version: "1.0.0" }, { capabilities: {} });
    await client.connect(clientTransport);
  });

  afterAll(async () => {
    try {
      await client?.close();
    } catch {
      // ignore client close errors
    }
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it("lists all tools with descriptions stating plainly this is not legal advice", async () => {
    const listResult = await client.listTools();
    const toolNames = listResult.tools.map((t) => t.name);

    expect(toolNames).toContain("check_petition");
    expect(toolNames).toContain("list_rules");
    expect(toolNames).toContain("find_resources");

    for (const tool of listResult.tools) {
      expect(tool.description).toBeDefined();
      expect(tool.description?.toLowerCase()).toContain("not legal advice");
    }
  });

  it("calls list_rules tool over HTTP and retrieves rules catalog", async () => {
    const response = await client.callTool({
      name: "list_rules",
      arguments: {},
    });

    expect(response.content).toHaveLength(1);
    const content = (response.content as Array<{ type: string; text?: string }>)[0];
    expect(content.type).toBe("text");
    if (content.type === "text") {
      const data = JSON.parse(content.text!);
      expect(data.count).toBeGreaterThan(50);
      expect(data.rules).toBeDefined();
      expect(data.disclaimer).toContain("not legal advice");
    }
  });

  it("calls check_petition tool over HTTP with fictional answers and gets findings", async () => {
    const answers = fictionalAnswers();
    const response = await client.callTool({
      name: "check_petition",
      arguments: {
        answers,
      },
    });

    expect(response.content).toHaveLength(1);
    const content = (response.content as Array<{ type: string; text?: string }>)[0];
    expect(content.type).toBe("text");
    if (content.type === "text") {
      const data = JSON.parse(content.text!);
      expect(data.count).toBeGreaterThan(0);
      expect(Array.isArray(data.findings)).toBe(true);
      expect(data.disclaimer).toContain("not legal advice");

      const firstFinding = data.findings[0];
      expect(firstFinding.severity).toBeDefined();
      expect(firstFinding.message).toBeDefined();
      expect(firstFinding.citation).toBeDefined();
    }
  });

  it("calls find_resources tool over HTTP and handles response or clear error", async () => {
    const response = await client.callTool({
      name: "find_resources",
      arguments: {
        county: "Monroe",
      },
    });

    expect(response.content).toHaveLength(1);
    const content = (response.content as Array<{ type: string; text?: string }>)[0];
    expect(content.type).toBe("text");
    if (content.type === "text") {
      const data = JSON.parse(content.text!);
      expect(data.disclaimer).toContain("not legal advice");
      // If map-service is not running locally, it must return a clear error
      if (response.isError) {
        expect(data.error).toBeDefined();
        expect(data.error).toContain("map-service");
      } else {
        expect(Array.isArray(data.resources)).toBe(true);
      }
    }
  });

  it("enforces 64 KB body size limit and responds with 413", async () => {
    // Generate a payload larger than 64 KB (65,536 bytes)
    const largePadding = "x".repeat(70 * 1024);
    const largeBody = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "check_petition",
        arguments: { padding: largePadding },
      },
    });

    const res = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: largeBody,
    });

    expect(res.status).toBe(413);
    const json = await res.json() as { error: { message: string } };
    expect(json.error).toBeDefined();
    expect(json.error.message).toContain("64 KB");
  });

  it("enforces strict CORS origin restriction: allows only configured origin and no wildcard", async () => {
    // Unauthorized origin
    const unauthorizedRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://unauthorized-origin.com",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });

    expect(unauthorizedRes.status).toBe(403);
    expect(unauthorizedRes.headers.get("access-control-allow-origin")).toBeNull();

    // Allowed origin
    const allowedRes = await fetch(`${baseUrl}/mcp`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://po-checker.chadwicklabs.com",
        "Access-Control-Request-Method": "POST",
      },
    });

    expect(allowedRes.status).toBe(204);
    expect(allowedRes.headers.get("access-control-allow-origin")).toBe(
      "https://po-checker.chadwicklabs.com",
    );
    expect(allowedRes.headers.get("access-control-allow-origin")).not.toBe("*");
  });

  it("enforces rate limiting per IP", async () => {
    // Create an instance with a very small rate limit (e.g. 3 requests per minute)
    const { app: rateLimitedApp } = createApp({
      allowedOrigin: "https://po-checker.chadwicklabs.com",
      rateLimitMaxRequests: 3,
      rateLimitWindowMs: 60_000,
    });

    let rlServer!: Server;
    let rlUrl!: string;

    await new Promise<void>((resolve) => {
      rlServer = rateLimitedApp.listen(0, "127.0.0.1", () => {
        const addr = rlServer.address();
        if (typeof addr === "object" && addr) {
          rlUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    try {
      const headers = { "Content-Type": "application/json" };
      const body = JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/list" });

      // First 3 requests should succeed (or return 200/400 JSON-RPC response, but not 429)
      const res1 = await fetch(`${rlUrl}/mcp`, { method: "POST", headers, body });
      const res2 = await fetch(`${rlUrl}/mcp`, { method: "POST", headers, body });
      const res3 = await fetch(`${rlUrl}/mcp`, { method: "POST", headers, body });

      expect(res1.status).not.toBe(429);
      expect(res2.status).not.toBe(429);
      expect(res3.status).not.toBe(429);

      // 4th request must be rate limited with 429 and Retry-After header
      const res4 = await fetch(`${rlUrl}/mcp`, { method: "POST", headers, body });
      expect(res4.status).toBe(429);
      expect(res4.headers.get("retry-after")).toBeDefined();

      const json = await res4.json() as { error: { message: string } };
      expect(json.error.message).toContain("Rate limit");
    } finally {
      await new Promise<void>((resolve) => rlServer.close(() => resolve()));
    }
  });
});
