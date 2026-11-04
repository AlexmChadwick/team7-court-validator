import { describe, expect, it } from "vitest";
import { review } from "../domain/engine";
import { morganPetition } from "../domain/samples";
import type { Petition } from "../domain/types";
import { aiReviewText, formChoicesBlock, mergeAiFindings, REVIEW_MAX_CHARS } from "./findings";
import type { ClaritySuggestion } from "./review";

const TODAY = new Date(2026, 5, 1, 12);

function finding(over: Partial<ClaritySuggestion>): ClaritySuggestion {
  return {
    issue: "Issue",
    why: "Why.",
    questionToAskYourself: "What happened?",
    severity: "worth-checking",
    incident: 1,
    category: "vague",
    source: "clarity",
    ...over,
  };
}

describe("AI review payload", () => {
  it("lists checked boxes with fixed labels and no typed text", () => {
    const petition = structuredClone(morganPetition);
    const block = formChoicesBlock(petition);
    expect(block.startsWith("Checked on the form:")).toBe(true);
    expect(block).toContain(`Number of incidents listed: ${petition.incidents.length}`);
    expect(block).not.toContain(petition.petitionerName);
    expect(block).not.toContain(petition.respondentName);
    for (const incident of petition.incidents) {
      if (incident.description) expect(block).not.toContain(incident.description);
    }
  });

  it("says when nothing is checked", () => {
    const petition: Petition = { ...structuredClone(morganPetition), grounds: [], acts: [], relief: [], relationship: "", knowledge: "" };
    expect(formChoicesBlock(petition)).toContain("(nothing checked)");
  });

  it("caps the text at the service limit", () => {
    const text = aiReviewText(structuredClone(morganPetition), "x".repeat(20_000));
    expect(text.length).toBe(REVIEW_MAX_CHARS);
    expect(text.startsWith("Checked on the form:")).toBe(true);
  });
});

describe("merging AI findings with rule flags", () => {
  it("drops an AI finding when a rule card covers the same incident and category", () => {
    const petition = structuredClone(morganPetition);
    petition.incidents[0] = { ...petition.incidents[0]!, place: "" };
    const flags = review(petition, { today: TODAY });
    expect(flags.some((flag) => flag.ruleId === "vague-place")).toBe(true);
    const merged = mergeAiFindings(flags, [finding({ category: "where", incident: 1 })], petition);
    expect(merged.shown).toEqual([]);
    expect(merged.duplicates).toBe(1);
  });

  it("drops an AI date finding when the impossible-date card covers that incident", () => {
    const petition = structuredClone(morganPetition);
    petition.incidents[0] = { ...petition.incidents[0]!, date: "02/30/2026" };
    const flags = review(petition, { today: TODAY });
    expect(flags.some((flag) => flag.ruleId === "invalid-date")).toBe(true);
    const merged = mergeAiFindings(flags, [finding({ category: "when", incident: 1 })], petition);
    expect(merged.shown).toEqual([]);
    expect(merged.duplicates).toBe(1);
  });

  it("keeps an AI finding about a different incident than the rule card", () => {
    const petition = structuredClone(morganPetition);
    petition.incidents[0] = { ...petition.incidents[0]!, place: "" };
    const flags = review(petition, { today: TODAY });
    const other = finding({ category: "where", incident: 2 });
    const merged = mergeAiFindings(flags, [other], petition);
    expect(merged.shown).toEqual([other]);
  });

  it("keeps categories no rule covers, removes repeats, and puts missing details first", () => {
    const petition = structuredClone(morganPetition);
    const flags = review(petition, { today: TODAY });
    const a = finding({ category: "inconsistency", incident: 0 });
    const b = finding({ category: "what", incident: 2, severity: "likely-issue" });
    const merged = mergeAiFindings(flags, [a, b, { ...b, issue: "Same again" }], petition);
    expect(merged.shown).toEqual([b, a]);
    expect(merged.duplicates).toBe(1);
  });
});
