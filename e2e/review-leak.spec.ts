import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

/**
 * QA-465, QA-470 and QA-476: what reaches /api/review. Every case seeds saved answers, intercepts /api/review, and checks
 * two things against the frozen record in e2e/fixtures/review-bodies.json:
 *  - held-back cases make no request at all and show the note;
 *  - sent cases send exactly the frozen body, byte for byte, and no QA secret (names from fields or the
 *    description, plates, address parts, phones) appears in it as a whole word, accent and case folded.
 * Run with FREEZE_REVIEW_BODIES=1 to write the record after a reviewed change to the scrub. The record must be read
 * and checked by hand before it is committed: it is the list of exact bytes the review may receive.
 */
type Case = { id: string; secrets: string[]; mustKeep?: string[]; saved: unknown };
type Frozen = Record<string, { sent: false } | { sent: true; body: string }>;

const root = process.cwd();
const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8"));
/**
 * QA-476: the held-back groups, the sentences that must still be sent, and the field-name cases, all as saved answers
 * built from the same base petition as "en-basic". Held cases freeze as "no request"; sent cases freeze their exact body.
 */
function qa476Cases(base: Case[]): Case[] {
  const qa476 = read("src/review/fixtures/qa476/cases.json") as {
    held: Record<string, string[]>;
    sent: string[];
    fields: { id: string; respondentName: string; description: string; secrets: string[] }[];
  };
  const template = base.find((item) => item.id === "en-basic")!.saved as any;
  const build = (id: string, description: string, secrets: string[], respondentName?: string): Case => {
    const saved = structuredClone(template);
    saved.petition.incidents = [{ ...saved.petition.incidents[0], description, peoplePresent: "" }];
    // Neutral names, so a name in a QA sentence is not masked by a form field and the gate itself is what holds it.
    saved.petition.respondentName = respondentName ?? "Roy Gilbert";
    saved.extras = { ...saved.extras, familyNames: "", residenceOwners: "", schoolName: "" };
    return { id, secrets, saved };
  };
  return [
    ...Object.entries(qa476.held).flatMap(([group, texts]) => texts.map((text, i) => build(`qa476-held-${group}-${i + 1}`, text, []))),
    ...qa476.sent.map((text, i) => build(`qa476-sent-${i + 1}`, text, [])),
    ...qa476.fields.map((item) => build(`qa476-field-${item.id}`, item.description, item.secrets, item.respondentName)),
  ];
}

const BASE_CASES: Case[] = [
  ...(read("src/review/fixtures/qa465/cases.json") as Case[]),
  ...(read("src/review/fixtures/qa470/fixtures-wide.json") as Case[]),
];
const CASES: Case[] = [...BASE_CASES, ...qa476Cases(BASE_CASES)];
const FROZEN_FILE = join(root, "e2e/fixtures/review-bodies.json");
const FREEZE = process.env.FREEZE_REVIEW_BODIES === "1";
const frozen: Frozen = existsSync(FROZEN_FILE) ? JSON.parse(readFileSync(FROZEN_FILE, "utf8")) : {};

const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * Name parts that are also ordinary words ("will", "hope", "la", the conjunction "e") are kept in lowercase on
 * purpose (QA-465 finding 6), so for them only the capitalised form counts as the name. Accents are still folded.
 */
const ORDINARY = new Set(["will", "hunt", "hope", "rose", "son", "an", "la", "las", "los", "el", "de", "del", "mi", "su", "o", "e", "y", "may", "mark", "grace", "faith", "joy"]);
const unaccent = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "");

/** A secret as a whole word or phrase, folded, so "Ángel" also catches "angel" and "ANGEL". */
function present(body: string, secret: string): boolean {
  const caseMatters = ORDINARY.has(fold(secret)) || [...secret].length === 1;
  const [needle, hay] = caseMatters ? [unaccent(secret), unaccent(body)] : [fold(secret), fold(body)];
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escape(needle)}(?![\\p{L}\\p{N}])`, "u").test(hay);
}

const HELD_NOTE = /didn.t run, because we couldn.t be sure every name and address/;

async function capture(page: Page, saved: unknown): Promise<{ bodies: string[]; held: boolean }> {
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
  const note = page.getByText(HELD_NOTE).first();
  await expect
    .poll(async () => bodies.length > 0 || (await note.isVisible().catch(() => false)), { timeout: 200_000, intervals: [500] })
    .toBe(true);
  // A request a moment after the note would still be a leak path.
  await page.waitForTimeout(1000);
  return { bodies, held: await note.isVisible().catch(() => false) };
}

const record: Frozen = {};

for (const item of CASES) {
  test(`review body: ${item.id}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const { bodies, held } = await capture(page, item.saved);
    expect(bodies.length, "at most one request").toBeLessThanOrEqual(1);
    const text = bodies.length ? (JSON.parse(bodies[0]).text as string) : null;
    if (text !== null) {
      const leaked = item.secrets.filter((secret) => present(text, secret));
      expect(leaked, `secrets in the body:\n${text}`).toEqual([]);
    } else {
      expect(held, "no request, so the held-back note shows").toBe(true);
    }
    if (FREEZE) {
      if (info.project.name === "chromium") record[item.id] = text === null ? { sent: false } : { sent: true, body: text };
      return;
    }
    const expected = frozen[item.id];
    expect(expected, `no frozen record for ${item.id}`).toBeDefined();
    if (expected.sent) expect(text).toBe(expected.body);
    else expect(bodies).toEqual([]);
  });
}

test("review body: a description-only lowercase name after a cue makes no request", async ({ page }) => {
  test.setTimeout(240_000);
  const base = CASES.find((item) => item.id === "en-basic")!.saved as any;
  const saved = structuredClone(base);
  saved.petition.incidents = [
    { ...saved.petition.incidents[0], description: "He pushed me against the wall and screamed at me. His buddy rick drove away fast and my sister called the police." },
  ];
  const { bodies, held } = await capture(page, saved);
  expect(bodies).toEqual([]);
  expect(held).toBe(true);
});

test.afterAll(() => {
  if (!FREEZE || Object.keys(record).length === 0) return;
  const merged = existsSync(FROZEN_FILE) ? { ...JSON.parse(readFileSync(FROZEN_FILE, "utf8")), ...record } : record;
  const ordered = Object.fromEntries(CASES.map((item) => [item.id, merged[item.id]]).filter(([, value]) => value));
  writeFileSync(FROZEN_FILE, `${JSON.stringify(ordered, null, 2)}\n`);
});
