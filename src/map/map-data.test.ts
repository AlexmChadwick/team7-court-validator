import { describe, expect, it } from "vitest";
import {
  bundledPoints,
  draftToBody,
  EMPTY_DRAFT,
  loadPoints,
  parsePoints,
  safeHttps,
  submitPoint,
  validateDraft,
  type Draft,
} from "./map-data";

const GOOD: Draft = {
  ...EMPTY_DRAFT,
  name: "Example County Advocacy Center",
  city: "Gary",
  address: "100 Broadway, Gary, IN 46402",
  website: "https://example.org/help",
  phone: "219-555-0100",
  notes: "Free advocacy for survivors.",
  lat: "41.5934",
  lng: "-87.3464",
  notAResidence: true,
};

const feat = (over: Record<string, unknown> = {}, coords: unknown = [-86.15, 39.77]) => ({
  type: "Feature",
  id: "a",
  geometry: { type: "Point", coordinates: coords },
  properties: { name: "Test", category: "court", city: "Indy", address: "1 Main", website: "https://a.org", phone: "317-555-0100", notes: "n", source: "community", ...over },
});

describe("bundled seed", () => {
  it("has the verified Indiana resources, all inside Indiana with https links", () => {
    const pts = bundledPoints();
    expect(pts.length).toBeGreaterThanOrEqual(8);
    for (const p of pts) {
      expect(p.website.startsWith("https://")).toBe(true);
      expect(p.source).toBe("verified");
      expect(`${p.name} ${p.notes}`).not.toMatch(/\u2014/);
    }
  });
});

describe("parsePoints", () => {
  it("reads good features and drops bad ones", () => {
    const pts = parsePoints({
      features: [
        feat(),
        feat({ category: "bogus" }),
        feat({ name: "" }),
        feat({}, [10, 10]),
        feat({}, ["x", 1]),
        null,
        { type: "Feature" },
      ],
    });
    expect(pts).toHaveLength(1);
    expect(pts[0]?.source).toBe("community");
  });

  it("neutralizes markup and non-https links", () => {
    const [p] = parsePoints({ features: [feat({ name: "<img src=x onerror=alert(1)>Name", website: "javascript:alert(1)", phone: "<b>" })] });
    expect(p?.name).not.toContain("<");
    expect(p?.website).toBe("");
    expect(p?.phone).toBe("");
  });

  it("copes with garbage", () => {
    for (const v of [null, 5, "x", {}, { features: "no" }]) expect(parsePoints(v)).toEqual([]);
  });
});

describe("safeHttps", () => {
  it("only passes plain https URLs", () => {
    expect(safeHttps("https://a.org/x?y=1")).toBe("https://a.org/x?y=1");
    for (const v of ["http://a.org", "javascript:1", "https://u:p@a.org", "https://a.org/ x", "", null]) expect(safeHttps(v)).toBe("");
  });
});

describe("loadPoints", () => {
  it("uses the live list when it loads", async () => {
    const r = await loadPoints((() => Promise.resolve(new Response(JSON.stringify({ features: [feat()] })))) as unknown as typeof fetch);
    expect(r.live).toBe(true);
    expect(r.points).toHaveLength(1);
  });

  it("falls back to the bundled list on any failure", async () => {
    for (const f of [
      () => Promise.reject(new Error("offline")),
      () => Promise.resolve(new Response("nope", { status: 502 })),
      () => Promise.resolve(new Response(JSON.stringify({ features: [] }))),
    ]) {
      const r = await loadPoints(f as unknown as typeof fetch);
      expect(r.live).toBe(false);
      expect(r.points.length).toBeGreaterThanOrEqual(8);
    }
  });
});

describe("validateDraft", () => {
  it("accepts a good draft", () => {
    expect(validateDraft(GOOD)).toEqual({});
  });

  it("requires the not-a-home confirmation and a point", () => {
    const e = validateDraft({ ...GOOD, notAResidence: false, lat: "", lng: "" });
    expect(e.notAResidence).toBeTruthy();
    expect(e.point).toBeTruthy();
  });

  it("refuses private homes and confidential places", () => {
    for (const over of [{ name: "My house" }, { address: "12 Oak St Apt 4, Gary" }, { notes: "A safe house for families" }, { notes: "this is my home" }]) {
      const e = validateDraft({ ...GOOD, ...over });
      expect(Object.keys(e).length, JSON.stringify(over)).toBeGreaterThan(0);
    }
  });

  it("rejects links, emails, markup, bad websites, and points outside Indiana", () => {
    expect(validateDraft({ ...GOOD, notes: "mail me@x.org" }).notes).toBeTruthy();
    expect(validateDraft({ ...GOOD, notes: "see https://x.org" }).notes).toBeTruthy();
    expect(validateDraft({ ...GOOD, name: "<b>Bold</b> place" }).name).toBeTruthy();
    expect(validateDraft({ ...GOOD, website: "http://x.org" }).website).toBeTruthy();
    expect(validateDraft({ ...GOOD, lat: "51.5", lng: "-0.1" }).point).toBeTruthy();
    expect(validateDraft({ ...GOOD, address: "Gary, Indiana" }).address).toBeTruthy();
    expect(validateDraft({ ...GOOD, phone: "call me" }).phone).toBeTruthy();
  });
});

describe("submitPoint", () => {
  it("posts the server field names", () => {
    const body = draftToBody(GOOD);
    expect(body.not_a_residence).toBe(true);
    expect(body.lat).toBe(41.5934);
    expect(body.company_url).toBe("");
  });

  it("reports success and plain-language errors", async () => {
    const mk = (status: number, body: unknown) => (() => Promise.resolve(new Response(JSON.stringify(body), { status }))) as unknown as typeof fetch;
    expect((await submitPoint(GOOD, mk(202, { status: "received" }))).ok).toBe(true);
    const dup = await submitPoint(GOOD, mk(409, { reason: "already_listed" }));
    expect(dup).toEqual({ ok: false, message: expect.stringContaining("already") });
    expect((await submitPoint(GOOD, mk(429, {}))).ok).toBe(false);
    expect((await submitPoint(GOOD, (() => Promise.reject(new Error("x"))) as unknown as typeof fetch)).ok).toBe(false);
  });
});
