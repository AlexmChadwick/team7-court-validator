import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { blankIncident } from "../domain/petition";
import { C } from "../domain/citations";
import { fictionalAnswers } from "./fictional-answers";
import { CONTINUED_NOTE, NON_ATTACHMENT_FIELDS, cleanAttachmentHeading, fillPo0100, layoutGroup, printable, wrapLines } from "./po0100-fill";
import { checkAnswers, checkedPetition } from "./po0100-check";
import { PO0100_LAYOUT } from "./po0100-layout";
import { measureHelveticaWidth } from "./po0100-metrics";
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

  it("drops raw blanks from attachment headings", () => {
    expect(cleanAttachmentHeading("Paragraph 9, evict line: which is located at: ____")).toBe(
      "Paragraph 9, evict line: which is located at",
    );
    expect(cleanAttachmentHeading("Signature block: ____ PETITIONER (Type or print name)")).toBe(
      "Signature block: PETITIONER (Type or print name)",
    );
    expect(cleanAttachmentHeading("Caption: IN THE ____ COURT")).toBe("Caption: IN THE COURT");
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

describe("stress tests: field overflow and non-attachment fields", () => {
  it("fits Marion Superior Court 16 by shrinking to 6pt without an attachment page", async () => {
    const answers = fictionalAnswers();
    answers.extras.courtName = "Marion Superior Court 16";
    const filled = await fillPo0100(BLANK, answers);
    expect(filled.overflowed).toEqual([]);
    expect(filled.attachmentPages).toBe(0);
    const form = (await PDFDocument.load(filled.bytes)).getForm();
    expect(form.getTextField("CourtName").getText()).toBe("Marion Superior Court 16");
    expect(checkAnswers(answers).some((f) => f.ruleId === "court-name-overflow")).toBe(false);
  });

  it("warns as must-fix when a court name cannot fit even at 6pt, and never sends it to an attachment", async () => {
    const answers = fictionalAnswers();
    answers.extras.courtName = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";
    const flags = checkAnswers(answers);
    const overflowFlag = flags.find((f) => f.ruleId === "court-name-overflow");
    expect(overflowFlag).toBeDefined();
    expect(overflowFlag?.severity).toBe("likely-denial");
    expect(stepsForFinding(overflowFlag!.ruleId, overflowFlag!.formSection)).toEqual(["court"]);

    const filled = await fillPo0100(BLANK, answers);
    expect(filled.attachmentPages).toBe(0);
    expect(filled.overflowed).not.toContain("Caption: IN THE COURT");
    const form = (await PDFDocument.load(filled.bytes)).getForm();
    const courtVal = form.getTextField("CourtName").getText() ?? "";
    expect(courtVal).not.toContain(CONTINUED_NOTE);
    expect(courtVal.length).toBeGreaterThan(5);
  });

  it("warns as must-fix when petitioner or respondent names cannot fit even at 6pt", async () => {
    const answers = fictionalAnswers();
    answers.petition.petitionerName = "Bartholomew Alexander-Montgomery The Third Of The Great Fictional County In Indiana Junior";
    answers.petition.respondentName = "Constantine Maximillian Theophilus-Winterbottom Of Bloomington In The State Of Indiana";
    const flags = checkAnswers(answers);
    expect(flags.find((f) => f.ruleId === "petitioner-name-overflow")?.severity).toBe("likely-denial");
    expect(flags.find((f) => f.ruleId === "respondent-name-overflow")?.severity).toBe("likely-denial");

    const filled = await fillPo0100(BLANK, answers);
    expect(filled.attachmentPages).toBe(0);
    const form = (await PDFDocument.load(filled.bytes)).getForm();
    expect(form.getTextField("PetitionerName").getText()).not.toContain(CONTINUED_NOTE);
    expect(form.getTextField("RespondentName").getText()).not.toContain(CONTINUED_NOTE);
  });

  it("never draws any note wider than its field", () => {
    const layout = layoutGroup("Avery followed me everywhere", [30], measure, true);
    for (const line of layout.lines) {
      expect(measure(line, layout.size)).toBeLessThanOrEqual(30);
    }
  });

  it("warns on the step when text contains characters Helvetica cannot print", () => {
    const answers = fictionalAnswers();
    answers.petition.petitionerName = "Nguyễn Thị Minh Khai";
    answers.petition.respondentName = "Łukasz Żółć 王小明 😀";
    const flags = checkAnswers(answers);
    const flag = flags.find((f) => f.ruleId === "unprinted-characters-people");
    expect(flag).toBeDefined();
    expect(stepsForFinding(flag!.ruleId, flag!.formSection)).toEqual(["people"]);
    for (const char of ["ễ", "ị", "Ł", "Ż", "王", "小", "明", "😀"]) {
      expect(flag?.title).toContain(char);
    }
  });
});

describe("stress: every one-line field with very long text", () => {
  const LONG = "Wolfeschlegelsteinhausenbergerdorff ".repeat(6).trim();

  function longAnswers() {
    const answers = fictionalAnswers();
    answers.extras.courtName = LONG;
    answers.petition.county = LONG;
    answers.petition.petitionerName = LONG;
    answers.petition.respondentName = LONG;
    answers.petition.respondentAge = LONG;
    answers.extras.signName = LONG;
    answers.extras.lifetimeOffense = true;
    answers.extras.offenseCauseNumber = LONG;
    answers.extras.offenseCourt = LONG;
    answers.extras.offenseState = LONG;
    answers.extras.offenseConvictionDate = LONG;
    answers.petition.relief = [...answers.petition.relief, "reimburse", "other-costs"] as typeof answers.petition.relief;
    for (const key of ["medical", "counseling", "shelter", "repair"] as const) answers.extras[key] = { on: true, amount: LONG };
    answers.extras.otherCostsAmount = LONG;
    answers.petition.incidents[0].date = LONG;
    answers.petition.incidents[0].timeOfDay = LONG;
    return answers;
  }

  it("raises a must-fix finding for each one, tied to a step", () => {
    const flags = checkAnswers(longAnswers()).filter((flag) => /-overflow/.test(flag.ruleId));
    const rules = new Set(flags.map((flag) => flag.ruleId));
    for (const rule of [
      "court-name-overflow",
      "county-overflow",
      "petitioner-name-overflow",
      "respondent-name-overflow",
      "respondent-age-overflow",
      "sign-name-overflow",
      "offense-overflow",
      "amount-overflow",
      "incident-date-overflow",
      "incident-time-overflow",
    ]) {
      expect(rules.has(rule), rule).toBe(true);
    }
    for (const flag of flags) {
      expect(flag.severity).toBe("likely-denial");
      expect(stepsForFinding(flag.ruleId, flag.formSection).length, flag.id).toBe(1);
    }
    expect(new Set(flags.map((flag) => flag.id)).size).toBe(flags.length);
  });

  it("never moves those fields to an attachment, never draws a note, and never exceeds the field", async () => {
    const filled = await fillPo0100(BLANK, longAnswers());
    expect(filled.overflowed).toEqual([]);
    expect(filled.attachmentPages).toBe(0);
    const form = (await PDFDocument.load(filled.bytes)).getForm();
    for (const name of NON_ATTACHMENT_FIELDS) {
      const layout = PO0100_LAYOUT.find((field) => field.name === name);
      if (!layout || name === "PagesAttached") continue;
      const text = form.getTextField(name).getText() ?? "";
      expect(text, name).not.toContain("continued");
      expect(measureHelveticaWidth(text, 6), name).toBeLessThanOrEqual(layout.w - 4);
    }
  });

  it("does not raise them for short text, and the real court name fits", () => {
    const rules = checkAnswers(fictionalAnswers()).map((flag) => flag.ruleId);
    expect(rules.filter((rule) => /-overflow/.test(rule))).toEqual([]);
  });
});

describe("unprinted characters on every step that takes text", () => {
  it("warns on the relationship, safety, home, and hearing steps too", () => {
    const answers = fictionalAnswers();
    answers.petition.relationshipDetail = "Łukasz";
    answers.extras.otherSafety = "王小明";
    answers.extras.vehicle = "Nguyễn";
    answers.extras.weapons = ["Żółć"];
    const flags = checkAnswers(answers);
    const steps = (rule: string) => {
      const flag = flags.find((item) => item.ruleId === rule);
      return flag ? stepsForFinding(flag.ruleId, flag.formSection) : [];
    };
    expect(steps("unprinted-characters-relationship")).toEqual(["relationship"]);
    expect(steps("unprinted-characters-safety")).toEqual(["safety"]);
    expect(steps("unprinted-characters-home")).toEqual(["home"]);
    expect(steps("unprinted-characters-hearing")).toEqual(["hearing"]);
  });
});
