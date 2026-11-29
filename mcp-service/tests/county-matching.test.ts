import { describe, expect, it } from "vitest";
import { executeFindResources, normalizeCounty } from "../src/tools/find-resources";

const feature = (props: Record<string, unknown>) => ({
  id: String(props.name),
  geometry: { type: "Point", coordinates: [-86.1, 39.7] },
  properties: { category: "other", ...props },
});
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
const search = (county: string, ...properties: Record<string, unknown>[]) =>
  executeFindResources({ county }, {
    mapServiceUrl: "http://county-test",
    fetchFn: async () => json({ features: properties.map(feature) }),
  });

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
    feature({ name: "Elsewhere Office", city: "Elsewhere", address: "9 Main St, Elsewhere, IN", notes: "Serves Clay, Parke & Vermillion counties." }),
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
  it("Lake does not match Lake St", async () => {
    expect(await names({ county: "Lake" })).toEqual([]);
  });
  it("reads a list of counties in the notes of an unknown city", async () => {
    expect(await names({ county: "Parke" })).toEqual(["Elsewhere Office"]);
    expect(await names({ county: "Clay" })).toEqual(["Elsewhere Office"]);
    expect(await names({ county: "Vermillion" })).toEqual(["Elsewhere Office"]);
    expect(await names({ county: "Fayette" })).toEqual(["Smalltown Office"]);
    expect(await names({ county: "Owen" })).toEqual(["Middle Way House"]);
    expect(await names({ county: "Martin" })).toEqual(["Middle Way House"]);
  });
  it.each([
    ["Marion", "Referrals to Marion County Clerk"],
    ["Monroe", "Not Monroe County"],
    ["Monroe", "Does not serve Monroe County"],
    ["Monroe", "We don't serve Monroe County"],
    ["Monroe", "Serves Allen and Monroe counties except for Monroe County"],
    ["Monroe", "Monroe County outreach unavailable outside Allen County"],
    ["Marion", "Serves Allen County and refers clients to Marion County Clerk"],
    ["Wayne", "Fort Wayne partner"],
  ])("requires affirmative coverage of %s in notes: %s", async (county, notes) => {
    const result = await search(county,
      { name: "Mapped Office", city: "Fort Wayne", address: "Fort Wayne, IN 46802", notes },
      { name: "Unmapped Office", city: "Elsewhere", notes },
    );
    expect(result.resources).toEqual([]);
  });
  it.each(["Not Monroe County", "Referrals to Monroe County Clerk"])("rejects an unmapped referral or negation in a name: %s", async (name) => {
    expect((await search("Monroe", { name, city: "Elsewhere" })).count).toBe(0);
  });
  it("matches No Cost Legal Aid of Monroe County in an unmapped city", async () => {
    const name = "No Cost Legal Aid of Monroe County";
    const result = await search("Monroe", { name, city: "Elsewhere", state: "IN" });
    expect(result.resources.map((resource) => resource.name)).toEqual([name]);
  });
  it.each([
    "Serves all of Monroe County",
    "Serving clients in Monroe County",
    "Free help for Monroe County residents",
    "Serves all of Monroe County except Ellettsville",
  ])("matches Monroe coverage in notes: %s", async (notes) => {
    const name = "Local Legal Aid";
    const result = await search("Monroe", { name, city: "Elsewhere", state: "IN", notes });
    expect(result.resources.map((resource) => resource.name)).toEqual([name]);
  });
  const nameCount = async (name: string, county = "Monroe") =>
    (await search(county, { name, city: "Elsewhere", state: "IN" })).count;
  const notesCount = async (notes: string, county = "Monroe") =>
    (await search(county, { name: "Local Legal Aid", city: "Elsewhere", state: "IN", notes })).count;
  it.each([
    "Not available in Monroe County",
    "Not serving all of Monroe County",
    "Does not serve clients in Monroe County",
    "No services for residents of Monroe County",
    "Not located in Monroe County",
    "No legal aid in Monroe County",
    "Not-Monroe County",
    "Not: Monroe County",
    "Not Serving: Monroe County",
    "No Monroe County",
    "Excluding Monroe County",
    "Legal aid not in Monroe County",
    "Cannot serve Monroe County",
  ])("rejects a name that negates the county after filler words: %s", async (name) => {
    expect(await nameCount(name)).toBe(0);
  });
  it.each([
    "No Cost Legal Aid of Monroe County",
    "No Fee Help in Monroe County",
    "Notable Aid of Monroe County",
  ])("keeps a name whose No is not a negation: %s", async (name) => {
    expect(await nameCount(name)).toBe(1);
  });
  it.each([
    "No Cost Legal Aid, Monroe and Owen counties",
    "No Cost Legal Aid for Monroe, Owen and Greene counties",
    "No Cost Legal Aid in Monroe, Owen counties",
  ])("matches a county list after a No Cost name: %s", async (name) => {
    expect(await nameCount(name)).toBe(1);
  });
  it.each([
    "Not Serving Monroe, Owen counties",
    "Not Monroe, Owen counties",
    "Free Legal Aid, Not for Monroe, Owen counties",
  ])("rejects a negated county list in a name, for every county in it: %s", async (name) => {
    expect(await nameCount(name)).toBe(0);
    expect(await nameCount(name, "Owen")).toBe(0);
  });
  it("keeps list counties that come before the negation", async () => {
    expect(await nameCount("Monroe, Owen, not Greene counties")).toBe(1);
    expect(await nameCount("Monroe, Owen, not Greene counties", "Greene")).toBe(0);
  });
  it.each([
    "Serves Monroe County, not Ellettsville",
    "Serves all of Monroe County, no exceptions",
    "Serves all of Monroe County without exception",
    "Serves all of Monroe County, can't help Greene",
    "Serves Owen County and all of Monroe County",
    "Serves clients in all of Monroe County",
    "Serves all residents in Monroe County",
    "Free help for all of Monroe County",
    "Free help for residents of Monroe County",
    "Serves all of Monroe except Ellettsville",
    "Serves Monroe County except for Monroe County Jail",
  ])("matches Monroe coverage in notes: %s", async (notes) => {
    expect(await notesCount(notes)).toBe(1);
  });
  it.each([
    "Serves all of Monroe County except Monroe County",
    "Serves Greene County except Monroe County",
    "Serves Monroe County, Owen County except Monroe County",
    "Serves all of Owen County except Monroe County",
    "Serves Owen County, not Monroe County",
    "Cannot serve Monroe County",
    "Unable to serve Monroe County",
    "Serves all of Monroe",
  ])("rejects Monroe coverage in notes: %s", async (notes) => {
    expect(await notesCount(notes)).toBe(0);
  });
  it("looks back 200 characters for the start of a county list", async () => {
    expect(await nameCount(`monroe, ${"x".repeat(190)} counties`)).toBe(1);
    expect(await nameCount(`monroe, ${"x".repeat(260)} counties`)).toBe(0);
  });
  it("uses the mapped county and affirmative notes, while ignoring a conflicting name", async () => {
    const entry = {
      name: "Marion County Referral Desk",
      city: "Fort Wayne",
      address: "Fort Wayne, IN 46802",
      notes: "Does not serve Monroe County. Outreach in St. Joseph County.",
    };
    expect((await search("Allen", entry)).count).toBe(1);
    expect((await search("Saint Joseph", entry)).count).toBe(1);
    expect((await search("Marion", entry)).count).toBe(0);
    expect((await search("Monroe", entry)).count).toBe(0);
  });
});

describe("find_resources city map", () => {
  it.each([
    ["Fort Wayne", "Allen"], ["Bloomington", "Monroe"], ["Indianapolis", "Marion"], ["Evansville", "Vanderburgh"],
  ])("maps the seed city %s to %s", async (city, county) => {
    expect((await search(county, { name: "Seed Office", city, address: `1 Main St, ${city}, IN 46802` })).count).toBe(1);
  });
  it.each([
    { city: "Fort Wayne", address: "Fort Wayne, MI 48001" },
    { city: "Fort Wayne", address: "1 Indiana Ave, Fort Wayne" },
    { city: "Fort Wayne, IN" },
    { city: "Fort Wayne", address: "Fort Wayne, IN 46802", state: "OH" },
  ])("requires Indiana address or state evidence for %j", async (entry) => {
    expect((await search("Allen", { name: "Generic Office", ...entry })).count).toBe(0);
  });
  it.each([
    { city: "Ft. Wayne, Indiana", state: " Indiana " },
    { city: "Fort Wayne, IN", address: "Fort Wayne, Indiana 46802-1234" },
  ])("folds an Indiana city suffix for %j", async (entry) => {
    const result = await search("Allen", { name: "Generic Office", ...entry });
    expect(result.count).toBe(1);
    expect(result.resources[0]).not.toHaveProperty("state");
  });
  it.each([
    ["Fishers", "Hamilton"], ["Franklin", "Johnson"], ["Madison", "Jefferson"], ["Greenwood", "Johnson"],
    ["Marion", "Grant"], ["Mishawaka", "Saint Joseph"], ["Michigan City", "La Porte"],
  ])("requires explicit county evidence for %s", async (city, county) => {
    const entry = { name: "Generic Office", city, state: "IN" };
    expect((await search(county, entry)).count).toBe(0);
    expect((await search(county, { ...entry, county })).count).toBe(1);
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
  it.each([
    "County of Monroe", "Monroe Co.", "Monroe Co", "Monroe, IN", "Monroe County, IN",
    "Monroe, Indiana", "\uFF2Donroe", "Monroe\u0301", "Mon\u200Broe", "Mo\u0144roe",
  ])("finds a normalized Monroe spelling: %s", async (county) => {
    expect(await names({ county })).toEqual(["Middle Way House", "Monroe County Legal Help"]);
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
  it("processes a 240-character county coverage note in under 25 ms", async () => {
    const notes = "Contact the office for hours before visiting. Call ahead for curbside pickup. " +
      "Serves Adams, Allen, Blackford, Clay, Delaware, Grant, Huntington, Jay, Madison, Marion, Knox, " +
      "Monroe, Owen, Parke, Randolph, Vermillion, Vigo and Wells counties.";
    expect(notes).toHaveLength(240);
    const options = {
      mapServiceUrl: "http://county-test-coverage",
      fetchFn: async () => json({ features: [feature({ name: "Regional Office", notes })] }),
    };
    await executeFindResources({}, options);
    const started = performance.now();
    const result = await executeFindResources({ county: "Wells" }, options);
    const elapsed = performance.now() - started;
    expect(result.resources.map((resource) => resource.name)).toEqual(["Regional Office"]);
    expect(elapsed).toBeLessThan(25);
    console.info(`County coverage timing: ${elapsed.toFixed(2)} ms`);
  });
});
