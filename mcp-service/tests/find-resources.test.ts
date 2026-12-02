import { describe, expect, it, vi } from "vitest";
import { executeFindResources, fetchMapPoints } from "../src/tools/find-resources";

const feature = (props: Record<string, unknown>) => ({
  id: "x",
  geometry: { type: "Point", coordinates: [-86.1, 39.7] },
  properties: { name: "Fictional Legal Aid", category: "legal_aid", city: "Exampleville", ...props },
});
const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" }, ...init });

describe("find_resources talks to map-service only, safely", () => {
  it("caches points for repeated calls and shares an in-flight request", async () => {
    let resolve!: (response: Response) => void;
    const fetchFn = vi.fn(() => new Promise<Response>((done) => { resolve = done; }));
    const first = fetchMapPoints("http://cache-test", 1000, fetchFn);
    const second = fetchMapPoints("http://cache-test", 1000, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    resolve(json({ features: [feature({})] }));
    expect(await first).toEqual(await second);
    await fetchMapPoints("http://cache-test", 1000, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
  it("does not put the internal address or URL in an error", async () => {
    const fetchFn = async () => {
      throw new Error("connect ECONNREFUSED 10.20.30.40:8080 at http://po-map:8080/api/map/points.geojson");
    };
    const result = await executeFindResources({}, { mapServiceUrl: "http://po-map:8080", fetchFn });
    expect(result.error).toContain("Unable to reach map-service");
    expect(result.error).toContain("ECONNREFUSED");
    for (const secret of ["10.20.30.40", "po-map", "http://", "8080"]) expect(result.error).not.toContain(secret);
  });

  it("reports a timeout as a timeout, with no URL", async () => {
    const fetchFn = (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => {
        init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "TimeoutError")));
      });
    const started = Date.now();
    const result = await executeFindResources({}, { mapServiceUrl: "http://po-map:8080", timeoutMs: 50, fetchFn });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.error).toMatch(/timed out/);
    expect(result.error).not.toContain("po-map");
  });

  it("does not follow redirects", async () => {
    const fetchFn = vi.fn(async (_u: unknown, _i?: RequestInit) => json({ features: [] }));
    await executeFindResources({}, { fetchFn });
    expect(fetchFn.mock.calls[0][1]?.redirect).toBe("error");
  });

  it("refuses a response larger than the cap", async () => {
    const big = { features: [feature({ notes: "x".repeat(3 * 1024 * 1024) })] };
    const result = await executeFindResources({}, { fetchFn: async () => json(big) });
    expect(result.error).toBeDefined();
    expect(result.count).toBe(0);
  });

  it("an HTTP error status is reported by number only", async () => {
    const result = await executeFindResources({}, { mapServiceUrl: "http://po-map:8080", fetchFn: async () => new Response("secret body", { status: 502 }) });
    expect(result.error).toContain("502");
    expect(result.error).not.toContain("secret");
    expect(result.error).not.toContain("po-map");
  });

  it("keeps only http and https websites", async () => {
    const body = { features: [feature({ website: "javascript:alert(1)" }), feature({ website: "https://example.org" })] };
    const result = await executeFindResources({}, { fetchFn: async () => json(body) });
    expect(result.resources.map((r) => r.website)).toEqual(["", "https://example.org"]);
  });

  it("rejects a map service URL that is not http or https", async () => {
    await expect(fetchMapPoints("file:///etc/passwd", 100, async () => json({ features: [] }))).rejects.toThrow();
  });

  it("bounds the search terms", async () => {
    await expect(executeFindResources({ query: "x".repeat(500) }, { fetchFn: async () => json({ features: [] }) })).rejects.toThrow();
  });
});

describe("find_resources county matching", () => {
  const directory = {
    features: [
      feature({ name: "Middle Way House, administrative office", category: "advocacy", city: "Bloomington", address: "338 S Washington St, Bloomington, IN 47401", notes: "Outreach in Owen, Greene, and Martin counties." }),
      feature({ name: "Allen County Clerk", category: "court", city: "Fort Wayne", address: "1 W Superior St, Fort Wayne, IN 46802" }),
      feature({ name: "Vanderburgh Superior Court", category: "court", city: "Evansville", address: "825 Sycamore St, Evansville, IN 47708" }),
      feature({ name: "Indiana Legal Services", category: "legal_aid", city: "Bloomington", address: "1 Main St, Bloomington, IN" }),
      feature({ name: "Marion Clerk", category: "court", city: "Indianapolis", address: "200 E Washington St, Indianapolis, IN" }),
    ],
  };
  const run = (input: Record<string, string>) =>
    executeFindResources(input, { mapServiceUrl: "http://county-test", fetchFn: async () => json(directory) });
  const names = (r: { resources: { name: string }[] }) => r.resources.map((x) => x.name).sort();

  it("finds Monroe County entries by city even when the text never says Monroe", async () => {
    for (const county of ["Monroe", "monroe", "Monroe County", " MONROE county "]) {
      const r = await run({ county });
      expect(names(r)).toEqual(["Indiana Legal Services", "Middle Way House, administrative office"]);
    }
  });
  it("narrows Monroe by category", async () => {
    expect(names(await run({ county: "Monroe", category: "advocacy" }))).toEqual(["Middle Way House, administrative office"]);
    expect(names(await run({ county: "Monroe", category: "court" }))).toEqual([]);
  });
  it("still finds counties named in the entry, and counties whose city has another name", async () => {
    expect(names(await run({ county: "Allen" }))).toEqual(["Allen County Clerk"]);
    expect(names(await run({ county: "Vanderburgh County" }))).toEqual(["Vanderburgh Superior Court"]);
    expect(names(await run({ county: "Marion" }))).toEqual(["Marion Clerk"]);
  });
  it("matches a county named in the notes and does not leak other counties", async () => {
    expect(names(await run({ county: "Owen" }))).toEqual(["Middle Way House, administrative office"]);
    expect(await run({ county: "Lake" })).toMatchObject({
      resources: [],
      count: 0,
      hint: expect.stringContaining("may have no matching entries"),
    });
  });
  it("uses a city name as a search term", async () => {
    expect(await run({ query: "Gary" })).toMatchObject({ resources: [], count: 0 });
    expect(names(await run({ query: "Bloomington" }))).toEqual([
      "Indiana Legal Services",
      "Middle Way House, administrative office",
    ]);
  });
  it("uses a county field from map-service when present", async () => {
    const fetchFn = async () => json({ features: [feature({ name: "Tagged", city: "Nowhere", county: "Greene County" })] });
    const r = await executeFindResources({ county: "greene" }, { mapServiceUrl: "http://county-test2", fetchFn });
    expect(r.count).toBe(1);
    expect(r.resources[0]).not.toHaveProperty("county");
  });
});
