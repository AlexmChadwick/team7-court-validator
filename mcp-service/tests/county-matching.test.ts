import { describe, expect, it } from "vitest";
import { executeFindResources, normalizeCounty } from "../src/tools/find-resources";

const feature = (props: Record<string, unknown>) => ({
  id: String(props.name),
  geometry: { type: "Point", coordinates: [-86.1, 39.7] },
  properties: { category: "other", ...props },
});
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

// Shaped like the seed directory: street and city names that look like counties.
const directory = {
  features: [
    feature({ name: "Allen County Clerk", city: "Fort Wayne", address: "1 W Superior St, Fort Wayne, IN 46802" }),
    feature({ name: "YWCA Northeast Indiana", city: "Fort Wayne", address: "1313 W Washington Center Rd, Fort Wayne, IN 46825" }),
    feature({ name: "Indiana Legal Services, Indianapolis office", city: "Indianapolis", address: "1200 Madison Ave, Suite 300, Indianapolis, IN 46225" }),
    feature({ name: "Marion County Clerk", city: "Indianapolis", address: "200 E Washington St, Indianapolis, IN 46204" }),
    feature({ name: "Middle Way House", city: "Bloomington", address: "338 S Washington St, Bloomington, IN 47401", notes: "Outreach in Owen, Greene, and Martin counties." }),
    feature({ name: "Monroe County Legal Help", city: "Bloomington", address: "1 Main St, Bloomington, IN" }),
    feature({ name: "Marion City Help Desk", city: "Marion", address: "10 Monroe St, Marion, IN" }),
    feature({ name: "Adams Office", city: "Monroe", address: "5 Main St, Monroe, IN" }),
    feature({ name: "Mishawaka Clinic", city: "Mishawaka", address: "1 Lake St, Mishawaka, IN" }),
    feature({ name: "Michigan City Office", city: "Michigan City", address: "2 Main St, Michigan City, IN" }),
    feature({ name: "Smalltown Office", city: "Smalltown", address: "1 Wayne St, Smalltown, IN", notes: "Serves Wayne County and Fayette County." }),
    feature({ name: "Elsewhere Office", city: "Elsewhere", address: "9 Main St, Elsewhere, IN", notes: "Serves Clay, Parke and Vermillion counties." }),
  ],
};
const run = (input: Record<string, string>) =>
  executeFindResources(input, { mapServiceUrl: "http://county-test-b48", fetchFn: async () => json(directory) });
const names = async (input: Record<string, string>) => (await run(input)).resources.map((r) => r.name).sort();

describe("find_resources county text fallback", () => {
  it("Wayne does not match Fort Wayne, but does match a county named in the notes", async () => {
    expect(await names({ county: "Wayne" })).toEqual(["Smalltown Office"]);
  });
  it("Madison does not match 1200 Madison Ave", async () => {
    expect(await names({ county: "Madison" })).toEqual([]);
  });
  it("Washington does not match Washington St or Washington Center Rd", async () => {
    expect(await names({ county: "Washington" })).toEqual([]);
  });
  it("Marion returns Indianapolis entries and not Marion city", async () => {
    expect(await names({ county: "Marion" })).toEqual(["Indiana Legal Services, Indianapolis office", "Marion County Clerk"]);
  });
  it("Monroe keeps the Bloomington entries and drops Monroe St and the city of Monroe", async () => {
    expect(await names({ county: "Monroe" })).toEqual(["Middle Way House", "Monroe County Legal Help"]);
  });
  it("Lake does not match Lake St, and Grant matches the Marion city entries by the map", async () => {
    expect(await names({ county: "Lake" })).toEqual([]);
    expect(await names({ county: "Grant" })).toEqual(["Marion City Help Desk"]);
  });
  it("reads a list of counties in the notes of an unknown city", async () => {
    expect(await names({ county: "Parke" })).toEqual(["Elsewhere Office"]);
    expect(await names({ county: "Clay" })).toEqual(["Elsewhere Office"]);
    expect(await names({ county: "Fayette" })).toEqual(["Smalltown Office"]);
    expect(await names({ county: "Owen" })).toEqual(["Middle Way House"]);
  });
});

describe("find_resources county normalization", () => {
  it("folds Saint, De Kalb, La Porte and La Grange", () => {
    expect(normalizeCounty("Saint Joseph")).toBe(normalizeCounty("St. Joseph County"));
    expect(normalizeCounty("St Joseph")).toBe("st joseph");
    expect(normalizeCounty("De Kalb County")).toBe("dekalb");
    expect(normalizeCounty("La Porte")).toBe("laporte");
    expect(normalizeCounty("La Grange")).toBe("lagrange");
  });
  it("Saint Joseph and La Porte find their cities", async () => {
    expect(await names({ county: "Saint Joseph" })).toEqual(["Mishawaka Clinic"]);
    expect(await names({ county: "La Porte" })).toEqual(["Michigan City Office"]);
  });
  it("a city entered as Ft. Wayne maps to Allen", async () => {
    const fetchFn = async () => json({ features: [feature({ name: "Typed City", city: "Ft. Wayne", address: "1 Main St" })] });
    const r = await executeFindResources({ county: "Allen" }, { mapServiceUrl: "http://county-test-ft", fetchFn });
    expect(r.count).toBe(1);
  });
  it('county: "County" matches nothing instead of returning every resource', async () => {
    for (const county of ["County", " county ", "."]) {
      expect((await run({ county })).count).toBe(0);
    }
  });
  it("a county field is authoritative over a conflicting city or notes", async () => {
    const fetchFn = async () =>
      json({ features: [feature({ name: "Tagged", city: "Bloomington", county: "Greene County", notes: "Serves Monroe County." })] });
    const opts = { mapServiceUrl: "http://county-test-own", fetchFn };
    expect((await executeFindResources({ county: "Monroe" }, opts)).count).toBe(0);
    expect((await executeFindResources({ county: "Greene" }, opts)).count).toBe(1);
  });
  it("does not choke on a huge note without the word counties", async () => {
    const fetchFn = async () => json({ features: [feature({ name: "Big", city: "Nowhere", notes: "a, ".repeat(200_000) })] });
    const started = Date.now();
    await executeFindResources({ county: "Wayne" }, { mapServiceUrl: "http://county-test-big", fetchFn });
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
