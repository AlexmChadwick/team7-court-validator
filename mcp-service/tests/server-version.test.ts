import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/server";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };

describe("serverInfo.version matches package.json", () => {
  const servers: Server[] = [];
  const closers: Array<() => void> = [];

  afterEach(async () => {
    await Promise.all(closers.splice(0).map((close) => close()));
    await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  });

  it("keeps the version string in src/server.ts equal to package.json", () => {
    const src = readFileSync(join(root, "src/server.ts"), "utf8");
    expect(packageJson.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(src).toMatch(new RegExp(`version:\\s*"${packageJson.version.replaceAll(".", "\\.")}"`));
  });

  it("returns that version from initialize serverInfo", async () => {
    const made = createApp({ allowedOrigin: "https://po-checker.chadwicklabs.com" });
    closers.push(() => made.close());
    const server = await new Promise<Server>((resolve) => {
      const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } },
      }),
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    const dataLine = text.split("\n").find((line) => line.startsWith("data: "));
    expect(dataLine).toBeDefined();
    const payload = JSON.parse(dataLine!.slice(6)) as { result: { serverInfo: { name: string; version: string } } };
    expect(payload.result.serverInfo.name).toBe("po-checker-mcp");
    expect(payload.result.serverInfo.version).toBe(packageJson.version);
  });
});
