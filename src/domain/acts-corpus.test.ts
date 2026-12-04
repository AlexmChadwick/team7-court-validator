import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { AMBIGUOUS_BARE, FULL_CONTEXT, LABELLED_SPECIFIC, MUST_STAY_SPECIFIC, MUST_STAY_VAGUE } from "./__fixtures__/acts-corpus";
import { review } from "./engine";
import { classifyActs, hasSpecificAct } from "./text";

const base = fictionalAnswers().petition;

function ruleIds(description: string): string[] {
  const petition = structuredClone(base);
  petition.incidents = [
    { ...structuredClone(petition.incidents[0]), id: "i0", date: "March 3, 2026", place: "In the living room of our house", description },
  ];
  return review(petition, { today: new Date("2026-12-03") }).map((finding) => finding.ruleId);
}

const EN_LEAD = "He is a toxic narcissist and he is abusive, controlling, manipulative and dangerous, ";
const ES_LEAD = "Es un narcisista toxico, abusivo, controlador y manipulador, ";
const EN_TAIL = " and there is a pattern of abuse and coercive control, I live in a living hell, my life is miserable for years and years without end.";
const ES_TAIL = " y hay un patron de abuso y control coercitivo, vivo en un infierno, mi vida es miserable desde hace años y años sin fin.";

const lower = (line: string) => line.charAt(0).toLowerCase() + line.slice(1).replace(/\.$/, "");

describe("act corpus", () => {
  it("is large enough to mean something", () => {
    expect(MUST_STAY_SPECIFIC.length).toBeGreaterThan(300);
    expect(MUST_STAY_VAGUE.length).toBeGreaterThan(180);
    expect(new Set([...MUST_STAY_SPECIFIC, ...MUST_STAY_VAGUE]).size).toBe(MUST_STAY_SPECIFIC.length + MUST_STAY_VAGUE.length);
  });

  it.each(MUST_STAY_SPECIFIC.map((line) => [line]))("reads %j as an act", (line) => {
    expect(hasSpecificAct(line)).toBe(true);
    expect(classifyActs(line)).not.toBe("vague");
  });

  it.each(MUST_STAY_VAGUE.map((line) => [line]))("keeps %j vague", (line) => {
    expect(hasSpecificAct(line)).toBe(false);
  });

  it("every vague line, inside a 40-word label narrative, keeps the generic-wording or vague-acts card", () => {
    const missing: string[] = [];
    for (const line of MUST_STAY_VAGUE) {
      if (AMBIGUOUS_BARE.includes(line)) continue;
      const english = /\b(?:he|she|his|her|my|the|him|they)\b/i.test(line);
      for (const [lead, tail] of english ? [[EN_LEAD, EN_TAIL]] : [[EN_LEAD, EN_TAIL], [ES_LEAD, ES_TAIL]]) {
        const narrative = lead + lower(line) + tail;
        // English and Spanish narratives both must keep the card itself, not only read as having no act.
        // A vague-acts card asks for the act too, and replaces the label card when the narrative is short and vague.
        const ids = ruleIds(narrative);
        const kept = !hasSpecificAct(narrative) && (ids.includes("generic-wording") || ids.includes("vague-acts"));
        if (!kept) missing.push(`${line} (${lead.slice(0, 8)})`);
      }
    }
    expect(missing.slice(0, 40)).toEqual([]);
  });

  it.each(LABELLED_SPECIFIC.map((line) => [line]))("a label next to a real act is not told the act is vague: %j", (line) => {
    const ids = ruleIds(line);
    expect(ids).not.toContain("vague-acts");
    expect(ids).not.toContain("thin-acts");
  });

  it.each(FULL_CONTEXT.map((row) => [row.probe, row] as const))("%s full narrative keeps its card or its act", (_probe, row) => {
    expect(hasSpecificAct(row.text)).toBe(row.specific);
    const ids = ruleIds(row.text);
    if (row.specific) {
      expect(ids).not.toContain("generic-wording");
      expect(ids).not.toContain("vague-acts");
      expect(ids).not.toContain("thin-acts");
    } else {
      expect(ids).toContain("generic-wording");
    }
  });
});
