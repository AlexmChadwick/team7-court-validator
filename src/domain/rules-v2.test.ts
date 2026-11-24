import { describe, expect, it } from "vitest";
import { RULE_CATALOG } from "./catalog";
import { review, ruleIds } from "./engine";
import { RULE_QUESTIONS } from "./questions";
import { morganPetition } from "./samples";
import { classifyDate, parseIncidentDate } from "./text";
import type { Petition } from "./types";

const TODAY = new Date(2026, 9, 30, 12);

function withDates(dates: string[]): Petition {
  const next = structuredClone(morganPetition);
  next.incidents = next.incidents.map((incident, index) => ({ ...incident, date: dates[index] ?? incident.date }));
  return next;
}

describe("rule metadata", () => {
  it("gives every catalog rule a neutral question with no advice words", () => {
    for (const rule of RULE_CATALOG) {
      expect(RULE_QUESTIONS[rule.ruleId], rule.ruleId).toBeTruthy();
      expect(rule.question.endsWith("?"), rule.ruleId).toBe(true);
      expect(rule.question).not.toMatch(/\byou should\b|\badd (?:more|a|an) (?:fact|detail|incident)|will (?:be )?(?:granted|denied)/i);
      expect(rule.question).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("puts the question on each flag", () => {
    for (const flag of review(structuredClone(morganPetition), { today: TODAY })) {
      expect(flag.question.length).toBeGreaterThan(10);
    }
  });

  it("names a source for every new rule", () => {
    const fresh = [
      "old-incidents",
      "future-date",
      "acts-unchecked",
      "relief-none",
      "relief-detail-blank",
      "household-members",
      "relief-children-mismatch",
      "sign-and-date",
      "name-mismatch",
      "court-county",
      "confidential-form",
    ];
    for (const id of fresh) {
      const rule = RULE_CATALOG.find((entry) => entry.ruleId === id);
      expect(rule, id).toBeDefined();
      expect(rule?.citations.length, id).toBeGreaterThan(0);
    }
  });
});

describe("incident dates", () => {
  it("reads common date shapes and rejects vague ones", () => {
    expect(parseIncidentDate("April 2, 2026")?.toISOString().slice(0, 10)).toBe("2026-04-02");
    expect(parseIncidentDate("4/2/26")?.toISOString().slice(0, 10)).toBe("2026-04-02");
    expect(parseIncidentDate("2026-04-02")?.toISOString().slice(0, 10)).toBe("2026-04-02");
    expect(parseIncidentDate("2 April 2026")?.toISOString().slice(0, 10)).toBe("2026-04-02");
    expect(parseIncidentDate("last spring")).toBeNull();
    expect(parseIncidentDate("2/30/2026")).toBeNull();
  });

  it.each(["02/30/2026", "13/01/2026", "04/31/2026", "February 30, 2026", "2/29/2027", "2026-02-30"])("flags the impossible date %s", (date) => {
    expect(classifyDate(date)).toBe("invalid");
    const flags = review(withDates([date]), { today: TODAY });
    expect(ruleIds(flags)).toContain("invalid-date");
    expect(ruleIds(flags)).not.toContain("partial-date");
  });

  it.each([
    "March 3-5, 2026",
    "March 30-31, 2026",
    "March 3 or 4, 2026",
    "March 3rd, 2026",
    "Jan 1st 2026",
    "This morning, March 3, 2026",
    "2026/03/03",
  ])("does not call the real date %s impossible or partial", (date) => {
    expect(classifyDate(date)).toBe("specific");
    const flags = ruleIds(review(withDates([date]), { today: TODAY }));
    expect(flags).not.toContain("invalid-date");
    expect(flags).not.toContain("partial-date");
  });

  it.each([
    "yesterday",
    "last week",
    "a few days ago",
    "two days ago",
    "3 weeks ago",
    "last Friday",
    "last month",
    "the other day",
    "this past weekend",
    "tonight",
  ])("treats the relative date %s as partial", (date) => {
    expect(classifyDate(date)).toBe("partial");
    const flags = review(withDates([date]), { today: TODAY });
    expect(ruleIds(flags)).toContain("partial-date");
    expect(ruleIds(flags)).not.toContain("invalid-date");
  });

  it("flags only when every dated incident is over 180 days old", () => {
    expect(ruleIds(review(withDates(["March 1, 2026", "April 1, 2026"]), { today: TODAY }))).toContain("old-incidents");
    expect(ruleIds(review(withDates(["March 1, 2026", "October 1, 2026"]), { today: TODAY }))).not.toContain(
      "old-incidents",
    );
    expect(ruleIds(review(withDates(["May 10, 2026", "May 10, 2026"]), { today: TODAY }))).not.toContain(
      "old-incidents",
    );
  });

  it("flags a date after today and not today itself", () => {
    expect(ruleIds(review(withDates(["October 30, 2026"]), { today: TODAY }))).not.toContain("future-date");
    expect(ruleIds(review(withDates(["November 2, 2026"]), { today: TODAY }))).toContain("future-date");
  });
});

describe("relief and household details", () => {
  it("never asks for a residence address on the public form", () => {
    const petition = structuredClone(morganPetition);
    petition.relief = [...petition.relief, "evict", "possession-home"];
    petition.formDetails = { reliefDetails: {} };
    const flags = review(petition, { today: TODAY });
    expect(ruleIds(flags)).not.toContain("relief-detail-blank");
    expect(flags.map((flag) => flag.plainLanguage).join(" ")).not.toMatch(/write your (?:home )?address/i);
  });

  it("does not ask about household members when no family relief and nobody else is counted", () => {
    const petition = structuredClone(morganPetition);
    petition.protectedPeopleCount = "0";
    expect(ruleIds(review(petition, { today: TODAY }))).not.toContain("household-members");
  });
});

describe("court and county", () => {
  it("accepts a court line naming the same county, with any case and spacing", () => {
    const petition = structuredClone(morganPetition);
    petition.formDetails = { courtName: "monroe  circuit" };
    expect(ruleIds(review(petition, { today: TODAY }))).not.toContain("court-county");
  });

  it("matches the St. Joseph court name literally against the county line", () => {
    const base = structuredClone(morganPetition);
    base.county = "Marion";
    base.formDetails = { courtName: "St. Joseph County Superior Court" };
    expect(ruleIds(review(base, { today: TODAY }))).toContain("court-county");
    const same = structuredClone(morganPetition);
    same.county = "St. Joseph";
    same.formDetails = { courtName: "St. Joseph County Superior Court" };
    expect(ruleIds(review(same, { today: TODAY }))).not.toContain("court-county");
    // The period is literal, so "Stx Joseph" is not the St. Joseph county.
    const other = structuredClone(morganPetition);
    other.county = "Marion";
    other.formDetails = { courtName: "Stx Joseph Superior Court" };
    expect(ruleIds(review(other, { today: TODAY }))).not.toContain("court-county");
  });

  it("does not run court checks on the guided path, which has no court line", () => {
    expect(ruleIds(review(structuredClone(morganPetition), { today: TODAY }))).not.toContain("court-county");
  });
});
