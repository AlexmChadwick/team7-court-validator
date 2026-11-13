import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { blankIncident } from "../domain/petition";
import { C } from "../domain/citations";
import { fictionalAnswers } from "./fictional-answers";
import { CONTINUED_NOTE, fillPo0100, layoutGroup, printable, wrapLines } from "./po0100-fill";
import { checkAnswers, checkedPetition } from "./po0100-check";
import { PO0100_LAYOUT } from "./po0100-layout";
import { formValues } from "./po0100-values";
import { nextSteps, PUBLIC_REMINDER } from "./next-steps";
import { FORM_STEPS, stepsForFinding } from "./steps";

const BLANK = new Uint8Array(readFileSync("test/fixtures/po0100/po0100-blank.pdf"));
const measure = (text: string, size: number) => text.length * size * 0.5;

describe("layout", () => {
  it("puts every field on one of the 8 pages, inside the page, with a real size", () => {
    expect(PO0100_LAYOUT.length).toBe(184);
    const names = new Set<string>();
    for (const field of PO0100_LAYOUT) {
      expect(names.has(field.name), field.name).toBe(false);
      names.add(field.name);
      expect(field.page).toBeGreaterThanOrEqual(0);
      expect(field.page).toBeLessThan(8);
      expect(field.w, field.name).toBeGreaterThan(10);
      expect(field.x).toBeGreaterThanOrEqual(72);
      expect(field.x + field.w).toBeLessThanOrEqual(540);
      expect(field.y).toBeGreaterThan(60);
      expect(field.y + field.h).toBeLessThan(740);
    }
  });

  it("bundles the same blank official form the tests use", () => {
    expect(Buffer.compare(readFileSync("src/form/po0100-blank.pdf"), readFileSync("test/fixtures/po0100/po0100-blank.pdf"))).toBe(0);
  });
});

describe("wrapLines and layoutGroup", () => {
  it("wraps words across the lines of a group", () => {
    expect(wrapLines("one two three", [20, 20], 4, measure)).toEqual(["one two", "three"]);
    expect(wrapLines("one two three four five", [20], 4, measure)).toBeNull();
  });

  it("breaks a word longer than a line", () => {
    expect(wrapLines("abcdefghij", [10, 10, 10], 4, measure)).toEqual(["abcde", "fghij"]);
  });

  it("shrinks the text before it overflows, and marks an overflow", () => {
    expect(layoutGroup("a b c d e f", [26], measure).size).toBeLessThan(10);
    const over = layoutGroup("word ".repeat(80).trim(), [200, 200], measure);
    expect(over.overflow).toBe(true);
    expect(over.lines.join(" ")).toContain(CONTINUED_NOTE);
  });

  it("swaps characters the PDF font cannot print for a question mark", () => {
    const replaced = new Set<string>();
    expect(printable("Hi 😀 José", new Set([...("Hi José ")].map((c) => c.codePointAt(0) ?? 0)), replaced)).toBe("Hi ? José");
    expect([...replaced]).toEqual(["😀"]);
  });
});

describe("fillPo0100", () => {
  it("keeps the 8 pages of the form and adds no pages when everything fits", async () => {
    const filled = await fillPo0100(BLANK, fictionalAnswers());
    const doc = await PDFDocument.load(filled.bytes);
    expect(doc.getPageCount()).toBe(8);
    expect(filled.attachmentPages).toBe(0);
    expect(doc.getForm().getFields()).toHaveLength(PO0100_LAYOUT.length);
  });

  it("adds an Attachment 8a page for a 4th incident and checks its line", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents.push({ ...blankIncident("inc-4"), date: "March 20, 2026", place: "Fictional Park", description: "Avery shouted at me." });
    answers.extras.ownPagesAttached = "2";
    const filled = await fillPo0100(BLANK, answers);
    const doc = await PDFDocument.load(filled.bytes);
    expect(filled.attachmentPages).toBe(1);
    expect(doc.getPageCount()).toBe(9);
    expect(doc.getForm().getCheckBox("IncidentsAttachment8a").isChecked()).toBe(true);
    expect(doc.getForm().getTextField("PagesAttached").getText()).toBe("3");
  });

  it("moves a description too long for its lines to an attached page", async () => {
    const answers = fictionalAnswers();
    const first = answers.petition.incidents[0];
    if (first) first.description = "Avery followed me again and again. ".repeat(30);
    const filled = await fillPo0100(BLANK, answers);
    expect(filled.overflowed).toEqual(["Paragraph 8, Incident #1: Description of Incident (line 1)"]);
    expect(filled.attachmentPages).toBe(1);
  });

  it("leaves the case number, division, room, signature, and date blank", async () => {
    const filled = await fillPo0100(BLANK, fictionalAnswers());
    const form = (await PDFDocument.load(filled.bytes)).getForm();
    for (const name of ["CaseNumber", "CourtDivision", "CourtRoom", "CourtNumber"]) expect(form.getTextField(name).getText() ?? "").toBe("");
    const names = form.getFields().map((field) => field.getName());
    expect(names.some((name) => /signature|signdate/i.test(name))).toBe(false);
  });

  it("does not print the writing under a request that is not checked", () => {
    const answers = fictionalAnswers();
    answers.petition.relief = answers.petition.relief.filter((id) => id !== "possession-vehicle");
    expect(formValues(answers).text.Vehicle).toBeUndefined();
    expect(checkedPetition(answers).formDetails?.reliefDetails?.["possession-vehicle"]).toBe("");
  });
});

describe("checks on the answers", () => {
  it("checks the court name, signature block, and relief lines the form fills in", () => {
    const answers = fictionalAnswers();
    answers.extras.vehicle = "";
    answers.extras.courtName = "";
    const ids = checkAnswers(answers).map((flag) => flag.ruleId);
    expect(ids).toContain("relief-detail-blank");
    expect(ids).toContain("court-county");
    expect(ids).toContain("sign-and-date");
  });

  it("gives every finding of the sample a step to show on", () => {
    for (const flag of checkAnswers(fictionalAnswers())) {
      expect(stepsForFinding(flag.ruleId, flag.formSection).length, flag.ruleId).toBeGreaterThan(0);
    }
    expect(FORM_STEPS).toHaveLength(14);
  });
});

describe("what to do next", () => {
  it("cites an in-repo source for every line and never mentions a deadline it does not quote", () => {
    const answers = fictionalAnswers();
    answers.petition.knowledge = "both";
    const steps = [...PUBLIC_REMINDER, ...nextSteps(answers.petition)];
    const known = new Set<string>(Object.values(C).map((citation) => citation.quote));
    for (const step of steps) {
      expect(step.sources.length, step.id).toBeGreaterThan(0);
      expect(step.text).not.toMatch(/\u2014|\.\.\./);
      expect(step.text).not.toMatch(/\bdays?\b/);
    }
    expect(steps.some((step) => step.id === "affidavits")).toBe(true);
    expect(steps.flatMap((step) => step.sources).filter((source) => !known.has(source.quote))).toHaveLength(1);
  });

  it("says PO-0104 is separate and names the e-filing service", () => {
    const text = nextSteps(fictionalAnswers().petition).map((step) => step.text).join(" ");
    expect(text).toContain("PO-0104");
    expect(text).toContain("does not make");
    expect(text).toContain("E-Filing Service");
  });
});
