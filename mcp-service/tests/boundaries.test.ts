import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

async function ownSources(): Promise<Record<string, string>> {
  const cwd = resolve(__dirname, "..");
  const result = await build({
    entryPoints: [resolve(cwd, "src/server.ts")],
    absWorkingDir: cwd,
    bundle: true,
    write: false,
    metafile: true,
    platform: "node",
    format: "esm",
    packages: "external",
    logLevel: "silent",
  });
  const files: Record<string, string> = {};
  for (const input of Object.keys(result.metafile.inputs)) {
    const abs = resolve(cwd, input);
    files[relative(root, abs)] = readFileSync(abs, "utf8");
  }
  return files;
}

describe("what the server code is allowed to do", () => {
  it("never reaches the AI reviewer or chat assistant", async () => {
    const files = await ownSources();
    expect(Object.keys(files).length).toBeGreaterThan(10);
    for (const [name, text] of Object.entries(files)) {
      expect(text, name).not.toMatch(/\/api\/(review|chat)\b/);
      expect(text, name).not.toMatch(/review-service|reviewClarity|clarityReview/i);
    }
  });

  it("only find-resources makes outbound network calls", async () => {
    const files = await ownSources();
    const network = /\bfetch\s*\(|XMLHttpRequest|WebSocket|node:https?["']|node:net["']|node:dgram|node:tls|\bhttps?\.request\b/;
    const offenders = Object.entries(files)
      .filter(([name, text]) => network.test(text))
      .map(([name]) => name)
      // the type-only helpers in middleware.ts read isIP from node:net and open no sockets
      .filter((name) => !/mcp-service\/src\/(tools\/find-resources|middleware)\.ts$/.test(name));
    expect(offenders).toEqual([]);
  });

  it("writes nothing to disk and keeps no store of input", async () => {
    const files = await ownSources();
    for (const [name, text] of Object.entries(files)) {
      if (!name.includes("mcp-service/")) continue;
      expect(text, name).not.toMatch(/writeFile|appendFile|createWriteStream|node:fs|node:sqlite|localStorage|indexedDB/);
    }
  });

  it("logs only the startup line", async () => {
    const files = await ownSources();
    const calls: string[] = [];
    for (const [name, text] of Object.entries(files)) {
      if (!name.includes("mcp-service/src/")) continue;
      for (const m of text.matchAll(/console\.\w+\(([^)]*)\)/g)) calls.push(`${name}: ${m[0]}`);
    }
    expect(calls).toEqual(["mcp-service/src/server.ts: console.log(`po-mcp listening on port ${port}`)"]);
  });
});
