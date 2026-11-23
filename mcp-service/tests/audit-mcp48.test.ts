import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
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
