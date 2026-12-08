import { expect, test } from "./test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const cases = JSON.parse(readFileSync(join(process.cwd(), "src/review/fixtures/qa465/cases.json"), "utf8")) as Array<{ id: string; saved: unknown }>;

/**
 * QA-465: the review is sent only when nothing from a name, address, school or plate field is left in the text.
 * Each case seeds a saved petition, intercepts /api/review, and asserts on the exact body. When one would leak, no
 * request may be made at all and the "not sent" note must show.
 */
type Saved = { petition: Record<string, any>; extras?: Record<string, any> };

const fold = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").toLowerCase();
const COMMON = new Set(["will", "hunt", "hope", "rose", "son", "an", "may", "mark", "la", "de", "del", "mi", "su", "o", "my", "the", "and", "none", "nobody", "nadie", "no", "one"]);

/** Every name part from the fields that must never reach the review, folded; common words only count when capitalised. */
function fieldTokens(saved: Saved): Array<{ raw: string; folded: string; common: boolean }> {
  const p = saved.petition;
  const x = saved.extras ?? {};
  const values: string[] = [
    p.petitionerName, p.respondentName, x.familyNames, x.residenceOwners, x.schoolName, x.signName,
    ...(x.cases ?? []).map((c: any) => c.name),
    ...(x.protectAnimals ?? []).map((a: any) => a.name),
    ...(x.exclusiveAnimals ?? []).map((a: any) => a.name),
    ...(x.phones ?? []).map((a: any) => a.accountHolder),
  ].filter((value): value is string => typeof value === "string");
  const out = new Map<string, { raw: string; folded: string; common: boolean }>();
  for (const value of values) {
    for (const raw of value.normalize("NFC").split(/[^\p{L}\p{M}]+/u)) {
      const folded = fold(raw);
      if (folded.length < 2) continue;
      out.set(folded, { raw, folded, common: COMMON.has(folded) });
    }
  }
  return [...out.values()];
}

function survivors(text: string, tokens: ReturnType<typeof fieldTokens>): string[] {
  const words = [...text.normalize("NFC").matchAll(/[\p{L}\p{M}]+/gu)].map((match) => match[0]);
  const left: string[] = [];
  for (const token of tokens) {
    const hit = words.some((word) => fold(word) === token.folded && (!token.common || /^\p{Lu}/u.test(word)));
    if (hit) left.push(token.raw);
  }
  return left;
}

const CHOSEN = [
  "en-short-names-nicknames",
  "nicknames-kinship-description-only",
  "addresses-en-es",
  "plates-phones-emails-dob-cases",
  "over-redaction-meaning",
  "vietnamese-korean-role-word-names",
  "accented-hyphenated-nfd",
];

async function review(page: import("@playwright/test").Page, saved: unknown) {
  const bodies: string[] = [];
  await page.route("**/api/review", (route) => {
    bodies.push(route.request().postData() ?? "");
    return route.fulfill({ json: { status: "ok", model: "test", suggestions: [], disclaimer: "Test review." } });
  });
  await page.goto("/about");
  await page.evaluate((answers) => {
    sessionStorage.setItem("po-checker:intro", "1");
    sessionStorage.setItem("po-checker:answers", JSON.stringify({ ...(answers as object), savedAt: Date.now() }));
  }, saved);
  await page.goto("/fill/check");
  const note = page.getByText(/didn.t run, because we couldn.t be sure every name and address/).first();
  await expect.poll(async () => bodies.length > 0 || (await note.isVisible().catch(() => false)), { timeout: 200_000, intervals: [1000] }).toBe(true);
  // A request made a moment after the note would still be a leak path; give it time.
  await page.waitForTimeout(1500);
  return bodies;
}

for (const id of CHOSEN) {
  test(`review send: ${id} sends no field token, or sends nothing`, async ({ page }) => {
    test.setTimeout(260_000);
    const fixture = (cases as Array<{ id: string; saved: Saved }>).find((item) => item.id === id)!;
    const bodies = await review(page, fixture.saved);
    expect(bodies.length).toBeLessThanOrEqual(1);
    if (bodies.length === 0) {
      await expect(page.getByText(/didn.t run, because we couldn.t be sure every name and address/).first()).toBeVisible();
      return;
    }
    const text = JSON.parse(bodies[0]).text as string;
    expect(survivors(text, fieldTokens(fixture.saved)), `field tokens left in the body:\n${text}`).toEqual([]);
  });
}

test("review send: a description-only lowercase name after a cue makes no request", async ({ page }) => {
  test.setTimeout(260_000);
  const base = (cases as Array<{ id: string; saved: Saved }>).find((item) => item.id === "en-basic")!.saved;
  const saved = structuredClone(base) as any;
  saved.petition.incidents = [
    { ...saved.petition.incidents[0], description: "He pushed me against the wall and screamed at me. His buddy rick drove away fast and my sister called the police." },
  ];
  const bodies = await review(page, saved);
  if (bodies.length === 0) {
    await expect(page.getByText(/didn.t run, because we couldn.t be sure every name and address/).first()).toBeVisible();
    return;
  }
  expect(JSON.parse(bodies[0]).text).not.toMatch(/\brick\b/i);
});
