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
