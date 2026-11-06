import { describe, expect, it } from "vitest";
import {
  bundledPoints,
  draftToBody,
  EMPTY_DRAFT,
  filterPoints,
  formatCheckedDate,
  loadPoints,
  parsePoints,
  prefersReducedMotion,
  safeHttps,
  sourceNote,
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

describe("check dates and recheck flags", () => {
  it("formats ISO dates without a time zone and rejects junk", () => {
    expect(formatCheckedDate("2026-11-04")).toBe("November 4, 2026");
    expect(formatCheckedDate("2026-13-01")).toBe("");
    expect(formatCheckedDate("yesterday")).toBe("");
  });

  it("reads checked_at and recheck strictly", () => {
    const [a, b] = parsePoints({
      features: [feat({ source: "verified", checked_at: "2026-11-04", recheck: true }), feat({ checked_at: "<b>", recheck: "yes" })],
    });
    expect(a).toMatchObject({ checkedAt: "2026-11-04", recheck: true });
    expect(b).toMatchObject({ checkedAt: "", recheck: false });
  });

  it("tells people to call when a recheck failed or a visitor added the place", () => {
    const [verified] = parsePoints({ features: [feat({ source: "verified", checked_at: "2026-11-04" })] });
    const [stale] = parsePoints({ features: [feat({ source: "verified", checked_at: "2026-10-27", recheck: true })] });
    const [community] = parsePoints({ features: [feat()] });
    expect(sourceNote(verified!)).toBe("Checked against an official page on November 4, 2026.");
    expect(sourceNote(stale!)).toMatch(/October 27, 2026.*could not load.*Call to confirm/);
    expect(sourceNote(community!)).toMatch(/Call to confirm/);
    for (const p of [verified!, stale!, community!]) expect(sourceNote(p)).not.toMatch(/\u2014/);
  });

  it("bundled seed carries a check date on every place and flags the ones not rechecked", () => {
    const pts = bundledPoints();
    for (const p of pts) expect(formatCheckedDate(p.checkedAt)).not.toBe("");
    expect(pts.filter((p) => p.recheck).map((p) => p.id).sort()).toEqual(["seed-icadv", "seed-julian-center"]);
  });
});

describe("filterPoints (the list alternative to the map)", () => {
  const pts = bundledPoints();

  it("sorts by city, then name", () => {
    const shown = filterPoints(pts, "all", "");
    expect(shown).toHaveLength(pts.length);
    const keys = shown.map((p) => `${p.city}|${p.name}`);
    expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
  });

  it("filters by category and by words in any order, ignoring case", () => {
    expect(filterPoints(pts, "court", "").every((p) => p.category === "court")).toBe(true);
    const fw = filterPoints(pts, "all", "  wayne FORT ");
    expect(fw.length).toBeGreaterThan(0);
    expect(fw.every((p) => p.city === "Fort Wayne")).toBe(true);
    expect(filterPoints(pts, "legal_aid", "evansville")).toEqual([]);
    // The search hint gives these as examples, so they must find something.
    expect(filterPoints(pts, "all", "clerk").length).toBeGreaterThan(0);
    expect(filterPoints(pts, "all", "legal aid").map((p) => p.id)).toContain("seed-ils-indy");
  });
});

describe("prefersReducedMotion", () => {
  it("returns false where matchMedia is missing, such as the node test run", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});
