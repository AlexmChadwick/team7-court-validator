import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { positiveIntegerEnv } from "../src/env";
import { SafeToolError } from "../src/errors";
import { createApp } from "../src/server";
import { executeCheckPetition } from "../src/tools/check-petition";
import { executeFindResources } from "../src/tools/find-resources";
import { executeListRules } from "../src/tools/list-rules";

const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" }, ...init });
const point = (id: string, props: Record<string, unknown>) => ({
  id,
  geometry: { type: "Point", coordinates: [-86.1, 39.7] },
  properties: props,
});
// Each test uses its own address so the module level point cache never leaks between tests.
let addressCounter = 0;
const directory = (features: unknown[]) => ({
  mapServiceUrl: `http://edge-case-${addressCounter++}`,
  fetchFn: async () => json({ type: "FeatureCollection", features }),
});

describe("check_petition input validation", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "petition"],
    ["a number", 7],
    ["an array", []],
  ])("rejects %s with a fixed invalid-input message", async (_label, input) => {
    const err = await executeCheckPetition(input).catch((e) => e);
    expect(err).toBeInstanceOf(SafeToolError);
    expect(err.message).toContain("Invalid input");
  });

  it("treats an empty object as a blank petition and still returns findings", async () => {
    const result = await executeCheckPetition({ detail: "full" });
    expect(result.count).toBe(result.findings?.length);
    expect(result.count).toBeGreaterThan(0);
  });

  it("names wrong-typed fields without echoing the values", async () => {
    const answers = fictionalAnswers();
    const err = await executeCheckPetition({
      petition: { ...answers.petition, grounds: "SECRET-domestic-317-555-0199", county: 42 },
    }).catch((e) => e);
    expect(err.message).toContain("petition.grounds");
    expect(err.message).toContain("petition.county");
    expect(err.message).not.toContain("SECRET");
    expect(err.message).not.toContain("555");
  });

  it("rejects an unknown key without echoing its name", async () => {
    const err = await executeCheckPetition({ petition: {}, SECRETKEY555: "x" }).catch((e) => e);
    expect(err.message).toContain("Invalid input");
    expect(err.message).not.toContain("SECRETKEY555");
  });

  it("accepts sparse relief details and safely rejects invalid relief keys", async () => {
    const answers = fictionalAnswers();
    const petition = { ...answers.petition, formDetails: { reliefDetails: { evict: "example" } } };
    await expect(executeCheckPetition({ ...petition, detail: "full" })).resolves.toHaveProperty("findings");
    for (const key of ["SECRETKEY555", "__proto__"]) {
      const formDetails = { reliefDetails: { [key]: "value" } };
      const error = await executeCheckPetition({ ...petition, formDetails }).catch((err) => err);
      expect(error).toBeInstanceOf(SafeToolError);
      expect(error.message).toContain("formDetails.reliefDetails");
      expect(error.message).not.toContain(key);
    }
  });

  it("rejects an unknown nested key and an out-of-list enum value", async () => {
    const answers = fictionalAnswers();
    const unknownNested = await executeCheckPetition({ ...answers.petition, extraThing: 1 }).catch((e) => e);
    expect(unknownNested).toBeInstanceOf(SafeToolError);
    const badRelief = await executeCheckPetition({ ...answers.petition, relief: ["not-a-relief"] }).catch((e) => e);
    expect(badRelief.message).toContain("relief[0]");
  });

  it("reports a mistake inside a wrapped answers object against that shape", async () => {
    const err = await executeCheckPetition({ answers: { petition: { county: 5 } } }).catch((e) => e);
    expect(err.message).toContain("answers.petition.county");
  });

  it("accepts a county the directory has never heard of, since county is free text here", async () => {
    const answers = fictionalAnswers();
    const result = await executeCheckPetition({ petition: { ...answers.petition, county: "Atlantis" }, detail: "full" });
    expect(result.count).toBe(result.findings?.length);
  });

  it("accepts a free-text field of exactly 3000 characters and rejects 3001 with a fixed message", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description = "a".repeat(3000);
    const ok = await executeCheckPetition({ ...answers, detail: "full" });
    expect(ok.count).toBe(ok.findings?.length);
    answers.petition.incidents[0].description = "a".repeat(3001);
    const err = await executeCheckPetition(answers).catch((e) => e);
    expect(err).toBeInstanceOf(SafeToolError);
    expect(err.message).toContain("too long");
  });

  it("never echoes raw personal details from any free-text field in the output", async () => {
    const answers = fictionalAnswers();
    const phone = "317-555-0147";
    const email = "private.person@example.org";
    const street = "4321 Fictional Parkway";
    answers.petition.incidents[0].description = `He texted ${phone} and wrote to ${email}.`;
    answers.petition.incidents[0].peoplePresent = `Neighbor reachable at ${phone}`;
    answers.petition.otherCaseNote = `Contact ${email}`;
    answers.petition.relationshipDetail = `Lives at ${street}`;
    answers.extras.stayAwayAddress = street;
    answers.extras.publicAddress = street;
    answers.extras.phones = [{ numberUser: phone, provider: "Carrier", accountHolder: "Someone" }];
    const result = await executeCheckPetition(answers);
    const text = JSON.stringify(result);
    for (const secret of [phone, "555-0147", email, "private.person", street, "4321"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("rejects an invalid detail value without echoing it", async () => {
    const err = await executeCheckPetition({ petition: {}, detail: "SECRET-full-317" }).catch((e) => e);
    expect(err).toBeInstanceOf(SafeToolError);
    expect(err.message).toContain("Invalid input");
    expect(err.message).toContain("detail");
    expect(err.message).not.toContain("SECRET");
  });

  it("accepts detail full on each input shape", async () => {
    const answers = fictionalAnswers();
    const wrapped = await executeCheckPetition({ answers, detail: "full" });
    const split = await executeCheckPetition({ ...answers, detail: "full" });
    const bare = await executeCheckPetition({ ...answers.petition, detail: "full" });
    expect(wrapped.findings?.length).toBe(wrapped.count);
    expect(split.findings?.length).toBe(split.count);
    expect(bare.findings?.length).toBe(bare.count);
    expect(wrapped.count).toBe(split.count);
  });
});

describe("list_rules input validation", () => {
  it.each([
    ["undefined", undefined],
    ["null", null],
    ["an empty object", {}],
    ["an empty string", ""],
  ])("lists every rule for %s", (_label, input) => {
    expect(executeListRules(input).count).toBe(executeListRules().count);
  });

  it.each([
    ["an unknown severity", { severity: "critical" }],
    ["a wrong-typed severity", { severity: 3 }],
    ["an unknown key", { sevrity: "info" }],
    ["a string", "info"],
    ["an array", ["info"]],
  ])("rejects %s", (_label, input) => {
    expect(() => executeListRules(input)).toThrow();
  });

  it("each severity filter returns a subset that adds up to the whole catalog", () => {
    const total = executeListRules().count;
    const parts = (["likely-denial", "worth-checking", "info"] as const).map((s) => executeListRules({ severity: s }).count);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
  });
});

const invalidEnvValues = [undefined, "0", "-1", "", "abc", "1.5", "1e3", "1e308", "1e309", "Infinity", "0x10"];

describe("find_resources input validation and filtering", () => {
  const features = [
    point("a", { name: "Monroe Circuit Court", category: "court", city: "Bloomington", address: "301 N College, Bloomington, IN", notes: "" }),
    point("b", { name: "Marion Legal Aid", category: "legal_aid", city: "Indianapolis", address: "1 Main, Indianapolis, IN", notes: "Monroe County outreach" }),
  ];

  it.each([
    ...invalidEnvValues.map((value) => [value, 2500] as const),
    [" 5 ", 5],
    ["2147483647", 2_147_483_647],
    ["2147483648", 2500],
  ] as const)("uses the expected map timeout for %j", async (value, expected) => {
    vi.stubEnv("MAP_SERVICE_TIMEOUT_MS", value);
    const spy = vi.spyOn(AbortSignal, "timeout");
    try {
      await executeFindResources({}, directory(features));
      expect(spy).toHaveBeenCalledExactlyOnceWith(expected);
    } finally {
      spy.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it("accepts search terms of exactly 100 characters and rejects 101", async () => {
    const ok = await executeFindResources({ query: "x".repeat(100), county: "y".repeat(100) }, directory(features));
    expect(ok.count).toBe(0);
    await expect(executeFindResources({ query: "x".repeat(101) }, directory(features))).rejects.toThrow();
    await expect(executeFindResources({ county: "x".repeat(101) }, directory(features))).rejects.toThrow();
  });

  it.each([
    ["a numeric county", { county: 5 }],
    ["an array query", { query: ["a"] }],
    ["an unknown category", { category: "jail" }],
    ["an unknown key", { counties: "Monroe" }],
    ["a string", "Monroe"],
  ])("rejects %s", async (_label, input) => {
    await expect(executeFindResources(input, directory(features))).rejects.toThrow();
  });

  it("an unknown county gives an empty list with a hint and no error", async () => {
    const result = await executeFindResources({ county: "Atlantis" }, directory(features));
    expect(result.count).toBe(0);
    expect(result.resources).toEqual([]);
    expect(result.error).toBeUndefined();
    expect(result.hint).toContain("Check the Indiana county spelling");
  });

  it("matches county case-insensitively, ignoring surrounding spaces", async () => {
    const result = await executeFindResources({ county: "  MONROE " }, directory(features));
    expect(result.resources.map((r) => r.id)).toEqual(["a", "b"]);
  });

  it("includes Monroe County outreach and excludes bare Monroe outreach", async () => {
    const bare = point("c", { name: "Indianapolis Office", city: "Indianapolis", address: "1 Main, Indianapolis, IN", notes: "Monroe outreach" });
    const result = await executeFindResources({ county: "Monroe" }, directory([...features, bare]));
    expect(result.resources.map((r) => r.id)).toEqual(["a", "b"]);
  });

  it("combines category, county and query as an intersection", async () => {
    const result = await executeFindResources({ category: "court", county: "monroe", query: "bloomington" }, directory(features));
    expect(result.resources.map((r) => r.id)).toEqual(["a"]);
  });

  it("ignores empty search strings", async () => {
    const result = await executeFindResources({ county: "", query: "" }, directory(features));
    expect(result.count).toBe(2);
  });

  it("does not echo the search words in the result", async () => {
    const result = await executeFindResources({ query: "SECRETWORD317", county: "SECRETCOUNTY" }, directory(features));
    expect(JSON.stringify(result)).not.toContain("SECRET");
  });

  it("fills safe defaults for features with missing fields", async () => {
    const result = await executeFindResources({}, directory([{}, point("c", { category: "mystery", website: "ftp://x" })]));
    expect(result.count).toBe(2);
    expect(result.resources[1]).toMatchObject({ category: "other", website: "", source: "verified" });
    expect(result.resources[0].lat).toBe(0);
  });

  it.each([
    ["a body that is not JSON", async () => new Response("<html>", { status: 200 })],
    ["JSON with no features array", async () => json({ features: "nope" })],
    ["JSON null", async () => json(null)],
    ["a network failure", async () => { throw new Error("boom 10.0.0.9"); }],
  ])("returns a fixed error for %s", async (_label, fetchFn) => {
    const result = await executeFindResources({}, { mapServiceUrl: `http://edge-case-${addressCounter++}`, fetchFn });
    expect(result.count).toBe(0);
    expect(result.error).toBeTruthy();
    expect(result.error).not.toContain("10.0.0.9");
    expect(result.error).not.toContain("<html>");
  });
});

describe("positive integer env parsing", () => {
  it.each(invalidEnvValues)("falls back for %j", (value) => {
    expect(positiveIntegerEnv(value, 60)).toBe(60);
  });

  it.each([
    [" 5 ", 5],
    ["100000", 100000],
    ["9007199254740991", Number.MAX_SAFE_INTEGER],
    ["9007199254740992", 60],
  ] as const)("parses %j within safe integer bounds", (value, expected) => {
    expect(positiveIntegerEnv(value, 60)).toBe(expected);
  });
});

describe("rate limit, admission and session env parsing", () => {
  const servers: Server[] = [];
  const closers: Array<() => void> = [];
  afterEach(async () => {
    closers.splice(0).forEach((c) => c());
    await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
    vi.unstubAllEnvs();
  });

  async function health(count: number, env: Record<string, string | undefined>) {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    const made = createApp({ allowedOrigin: "https://po-checker.chadwicklabs.com" });
    closers.push(() => made.close());
    const server = await new Promise<Server>((resolve) => {
      const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const statuses: number[] = [];
    for (let i = 0; i < count; i++) statuses.push((await fetch(`http://127.0.0.1:${port}/health`)).status);
    return statuses;
  }

  async function admissionStatuses(value: string, count: number, admittedTarget: number) {
    vi.stubEnv("MCP_MAX_CHECK_PETITION_IN_FLIGHT", value);
    let admitted = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const made = createApp({
      allowedOrigin: "https://po-checker.chadwicklabs.com",
      rateLimitMaxRequests: 100,
      checkPetitionAdmissionHook: async () => {
        admitted += 1;
        await gate;
      },
    });
    closers.push(() => made.close());
    const server = await new Promise<Server>((resolve) => {
      const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "check_petition", arguments: fictionalAnswers() },
    });
    let completed = 0;
    const calls = Array.from({ length: count }, () =>
      fetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body,
        signal: AbortSignal.timeout(2000),
      }).then(async (response) => {
        await response.text();
        completed += 1;
        return response.status;
      }),
    );
    const settled = Promise.allSettled(calls);
    try {
      await vi.waitFor(() => expect(admitted).toBe(admittedTarget), { timeout: 750 });
      await vi.waitFor(() => expect(completed).toBe(count - admittedTarget), { timeout: 750 });
    } finally {
      release();
      await settled;
    }
    return (await Promise.all(calls)).sort();
  }

  it("defaults to 60 requests per minute when the variable is unset", async () => {
    const statuses = await health(62, { MCP_RATE_LIMIT_PER_MINUTE: undefined });
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(60)).toEqual([429, 429]);
  });

  it("accepts 100000 as the limit, as the class demo deployment sets", async () => {
    const statuses = await health(70, { MCP_RATE_LIMIT_PER_MINUTE: "100000" });
    expect(statuses.every((s) => s === 200)).toBe(true);
  });

  it("honors a small limit from the environment", async () => {
    const statuses = await health(4, { MCP_RATE_LIMIT_PER_MINUTE: "2" });
    expect(statuses).toEqual([200, 200, 429, 429]);
  });

  it.each(["abc", "0", "NaN", "Infinity", "1.5"])("falls back to the default of 60 for %s", async (value) => {
    const statuses = await health(61, { MCP_RATE_LIMIT_PER_MINUTE: value });
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
  });

  it("falls back to the default of 60 for a negative value, which would otherwise refuse every request", async () => {
    const statuses = await health(3, { MCP_RATE_LIMIT_PER_MINUTE: "-5" });
    expect(statuses).toEqual([200, 200, 200]);
  });

  it("accepts 100000 as the check_petition admission cap", async () => {
    expect(await admissionStatuses("100000", 3, 3)).toEqual([200, 200, 200]);
  });

  it("honors a small check_petition admission cap", async () => {
    expect(await admissionStatuses("1", 2, 1)).toEqual([200, 503]);
  });

  it.each(["abc", "0", "-5", "NaN", "1e309", "1.5"])("uses the default admission cap for %s", async (value) => {
    expect(await admissionStatuses(value, 3, 2)).toEqual([200, 200, 503]);
  });

  it.each([
    ["100000", 200],
    ["Infinity", 503],
  ] as const)("uses the expected session cap for %j", async (value, expected) => {
    vi.stubEnv("MCP_MAX_SESSIONS", value);
    const MCP_HEADERS = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
    const init = {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } },
    };
    const made = createApp({ allowedOrigin: "https://po-checker.chadwicklabs.com" });
    closers.push(() => made.close());
    const server = await new Promise<Server>((resolve) => {
      const s = made.app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    for (let client = 1; client <= 101; client++) {
      const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers: { ...MCP_HEADERS, "X-Forwarded-For": `198.51.100.${client}` },
        body: JSON.stringify(init),
      });
      await response.text();
      expect(response.status).toBe(client <= 100 ? 200 : expected);
    }
    await made.closeAllSessions();
  });
});
