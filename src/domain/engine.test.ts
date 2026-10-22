import { describe, expect, it } from "vitest";
import { RULE_CATALOG } from "./catalog";
import { INDIANA_COUNTIES } from "./counties";
import { EVAL_CASES } from "./eval-set";
import { review, ruleIds } from "./engine";
import { GLOSSARY } from "./glossary";
import { classifyActs, classifyDate, classifyPlace } from "./text";

function setOf(ids: string[]): Set<string> {
  return new Set(ids);
}

describe("classifiers", () => {
  it("treats a month, day, and year as a specific date", () => {
    expect(classifyDate("March 3, 2026")).toBe("specific");
    expect(classifyDate("3/3/2026")).toBe("specific");
    expect(classifyDate("yesterday")).toBe("specific");
  });

  it("treats a month and year as partial and a blank as missing", () => {
    expect(classifyDate("March 2026")).toBe("partial");
    expect(classifyDate("")).toBe("missing");
    expect(classifyDate("unknown")).toBe("missing");
  });

  it("separates a missing place from a thin place", () => {
    expect(classifyPlace("around")).toBe("missing");
    expect(classifyPlace("home")).toBe("thin");
    expect(classifyPlace("Bus stop in front of the public library in Indianapolis")).toBe("ok");
  });

  it("flags vague wording and keeps a concrete sentence", () => {
    expect(classifyActs("He was abusive and threatened me.")).toBe("vague");
    expect(classifyActs("He hit me at the park.")).toBe("thin");
    expect(
      classifyActs(
        "He followed me from the library doors to the bus stop and stood close behind me for several minutes. I was frightened and asked him to leave me alone.",
      ),
    ).toBe("ok");
  });
});

describe("evaluation set", () => {
  it.each(EVAL_CASES.map((item) => [item.id, item] as const))(
    "%s matches the expected flags",
    (_id, item) => {
      const ids = ruleIds(review(item.petition));
      if (item.exact) {
        expect(setOf(ids)).toEqual(setOf(item.exact));
      }
      for (const ruleId of item.includes ?? []) {
        expect(ids, `${item.id} should include ${ruleId}`).toContain(ruleId);
      }
      for (const ruleId of item.excludes ?? []) {
        expect(ids, `${item.id} should not include ${ruleId}`).not.toContain(ruleId);
      }
    },
  );

  it("covers every catalog rule at least once", () => {
    const seen = new Set<string>();
    for (const item of EVAL_CASES) {
      for (const ruleId of ruleIds(review(item.petition))) {
        seen.add(ruleId);
      }
    }
    const missing = RULE_CATALOG.map((rule) => rule.ruleId).filter((ruleId) => !seen.has(ruleId));
    expect(missing).toEqual([]);
  });
});

describe("citations", () => {
  it("gives every flag a source document, location, and quote", () => {
    for (const item of EVAL_CASES) {
      for (const flag of review(item.petition)) {
        expect(flag.citations.length).toBeGreaterThan(0);
        for (const citation of flag.citations) {
          expect(citation.document.length).toBeGreaterThan(8);
          expect(citation.location.length).toBeGreaterThan(0);
          expect(citation.quote.length).toBeGreaterThan(12);
          expect(citation.quote).not.toContain("…");
          expect(citation.quote).not.toContain("...");
        }
        expect(flag.plainLanguage.length).toBeGreaterThan(20);
        expect(flag.whatYouCanAdd.toLowerCase()).toContain("only add what really happened");
      }
    }
  });

  it("uses only catalog severities", () => {
    for (const rule of RULE_CATALOG) {
      expect(["likely-denial", "worth-checking", "info"]).toContain(rule.severity);
      expect(rule.citations[0]?.quote.length).toBeGreaterThan(12);
    }
  });

  it("keeps glossary terms sourced", () => {
    expect(GLOSSARY.length).toBeGreaterThan(8);
    for (const term of GLOSSARY) {
      expect(term.plain.length).toBeGreaterThan(40);
      expect(term.citation.quote.length).toBeGreaterThan(12);
      expect(term.citation.document.length).toBeGreaterThan(8);
    }
  });
});

describe("counties", () => {
  it("lists 92 unique Indiana counties", () => {
    expect(new Set(INDIANA_COUNTIES).size).toBe(92);
    expect(INDIANA_COUNTIES).toContain("Marion");
    expect(INDIANA_COUNTIES).toContain("St. Joseph");
  });
});
