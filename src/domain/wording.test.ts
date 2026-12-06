import { describe, expect, it } from "vitest";
import { RULE_ANSWER } from "../form/placement";
import { RULE_CATALOG } from "./catalog";
import { CHECK_WORDS, checkFix, checkTitle } from "./wording";

const ALL_RULES = Object.keys(RULE_ANSWER);
/** Words from the paper form that the fill-out screens never use. */
const FORM_WORDS = /\b(paragraph|ground|relief|respondent|petitioner|ex parte)\b/i;

describe("check wording", () => {
  it("covers every rule the checks can raise, and nothing else", () => {
    expect(ALL_RULES.filter((id) => !(id in CHECK_WORDS))).toEqual([]);
    expect(Object.keys(CHECK_WORDS).filter((id) => !ALL_RULES.includes(id))).toEqual([]);
    expect(RULE_CATALOG.every((rule) => rule.ruleId in CHECK_WORDS)).toBe(true);
  });

  it.each(Object.entries(CHECK_WORDS))("%s: titles are short, in sentence case, with no closing period", (_id, words) => {
    for (const title of [words.fill, words.upload]) {
      expect(title.length, title).toBeLessThanOrEqual(62);
      expect(title[0], title).toMatch(/[A-Z0-9“]/);
      expect(title, title).not.toMatch(/[.:]$/);
    }
  });

  it.each(Object.entries(CHECK_WORDS))("%s: the fill-out wording uses the screens' words, not the form's", (_id, words) => {
    expect(words.fill).not.toMatch(FORM_WORDS);
    expect(words.fix).not.toMatch(FORM_WORDS);
  });

  it.each(Object.entries(CHECK_WORDS))("%s: says what to do in one or two sentences", (_id, words) => {
    expect(words.fix).toMatch(/[.!?]$/);
    expect(words.fix.split(/(?<=[.!?])\s/).length).toBeLessThanOrEqual(2);
  });

  it("keeps a check's own words when it has no entry here", () => {
    const flag = { ruleId: "unprinted-characters", title: "These characters won’t print on the form: ☺", question: "Can you replace them?" };
    expect(checkTitle(flag, "fill")).toBe(flag.title);
    expect(checkFix(flag)).toBe(flag.question);
  });
});
