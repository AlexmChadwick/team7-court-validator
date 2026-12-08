import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FOOTER_LINKS } from "../components/Shell";
import { FieldFindingsProvider, TextField } from "../components/fields";
import type { Flag } from "../domain/types";
import { FORM_STEPS, fieldForFinding, stepsForFinding } from "../form/steps";
import { fictionalAnswers } from "../form/fictional-answers";
import { checkAnswers } from "../form/po0100-check";
import { FindingList } from "./form-finish";
import { CasesStep, GroundsStep } from "./form-steps";
import { FORM_TITLE, stepDocumentTitle, stopEnterSubmit } from "./FormPage";

function key(name: string, tag: string) {
  const preventDefault = vi.fn();
  stopEnterSubmit({ key: name, target: { tagName: tag } as unknown as EventTarget, preventDefault });
  return preventDefault;
}

describe("Enter in the guided form", () => {
  it("is blocked in one-line fields and the county list, so only Continue moves on", () => {
    expect(key("Enter", "INPUT")).toHaveBeenCalled();
    expect(key("Enter", "SELECT")).toHaveBeenCalled();
  });
  it("still adds a line break in a textarea, still presses buttons, and ignores other keys", () => {
    expect(key("Enter", "TEXTAREA")).not.toHaveBeenCalled();
    expect(key("Enter", "BUTTON")).not.toHaveBeenCalled();
    expect(key("a", "INPUT")).not.toHaveBeenCalled();
  });
});

describe("names", () => {
  it("the page title matches the footer link to the form", () => {
    expect(FOOTER_LINKS.find((link) => link.to === "/check")?.label).toBe(FORM_TITLE);
  });
  it("no step is called what the /upload page is called", () => {
    for (const step of FORM_STEPS) expect(step.title).not.toBe("Check your petition");
    expect(FORM_STEPS.find((step) => step.id === "check")?.title).toBe("Review your answers");
  });
  it("the document title names the current step", () => {
    const titles = FORM_STEPS.map((_, index) => stepDocumentTitle(index));
    expect(new Set(titles).size).toBe(FORM_STEPS.length);
    expect(titles[0]).toBe("Which county's court will get it? (step 1 of 14) · Fill out your petition");
    expect(titles[1]).toBe("You and the respondent (step 2 of 14) · Fill out your petition");
    expect(titles[12]).toContain("Review your answers");
  });
});

describe("findings tied to questions", () => {
  it("marks the question invalid and points it at the finding card", () => {
    const html = renderToStaticMarkup(
      <FieldFindingsProvider value={new Map([["court-name", ["court-name-overflow"]]])}>
        <TextField id="court-name" label="Name" hint="Hint" value="" onChange={() => undefined} />
        <TextField id="county-name" label="Other" value="" onChange={() => undefined} />
      </FieldFindingsProvider>,
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="court-name-hint flag-court-name-overflow"');
    expect(html.match(/aria-invalid/g)).toHaveLength(1);
  });

  it("links a checkbox group finding to its fieldset, keeping the hint, and leaves untouched groups alone", () => {
    const answers = fictionalAnswers();
    const props = { petition: answers.petition, extras: answers.extras, update: () => undefined, updateExtras: () => undefined };
    const tied = renderToStaticMarkup(
      <FieldFindingsProvider value={new Map([["grounds-group", ["no-ground"]]])}>
        <GroundsStep {...props} />
      </FieldFindingsProvider>,
    );
    expect(tied).toMatch(/<fieldset id="grounds-group"[^>]*aria-describedby="\S+ flag-no-ground"/);
    expect(tied).not.toContain("aria-invalid");
    const quiet = renderToStaticMarkup(<GroundsStep {...props} />);
    expect(quiet).not.toContain("flag-no-ground");
    expect(quiet).not.toContain("aria-invalid");
  });

  it("gives each yes/no group an id so findings link to it and keep working describedby", () => {
    const answers = fictionalAnswers();
    const props = { petition: answers.petition, extras: answers.extras, update: () => undefined, updateExtras: () => undefined };
    const tied = renderToStaticMarkup(
      <FieldFindingsProvider value={new Map([["other-case-group", ["related-case-missing"]]])}>
        <CasesStep {...props} />
      </FieldFindingsProvider>,
    );
    expect(tied).toMatch(/<fieldset id="other-case-group"[^>]*aria-describedby="flag-related-case-missing"/);
    expect(tied).toMatch(/<fieldset id="school-group"/);
    expect(fieldForFinding({ ruleId: "related-case-missing", id: "related-case-missing" })).toBe("other-case-group");
  });

  it("names the question for incident findings by their incident id", () => {
    expect(fieldForFinding({ ruleId: "vague-place", id: "vague-place:inc-7" })).toBe("inc-7-place");
    expect(fieldForFinding({ ruleId: "incident-date-overflow", id: "incident-date-overflow:inc-7" })).toBe("inc-7-date");
    expect(fieldForFinding({ ruleId: "court-name-overflow", id: "court-name-overflow" })).toBe("court-name");
    expect(fieldForFinding({ ruleId: "amount-overflow", id: "amount-overflow:OtherCostsAmount" })).toBe("other-costs-amount");
    expect(fieldForFinding({ ruleId: "offense-overflow", id: "offense-overflow:OffenseCourt" })).toBe("offense-court");
    expect(fieldForFinding({ ruleId: "relief-none", id: "relief-none" })).toBeUndefined();
  });

  it("shows a Go to this question link on each finding that has a step", () => {
    const answers = fictionalAnswers();
    answers.extras.courtName = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";
    const flags: Flag[] = checkAnswers(answers).filter((flag) => stepsForFinding(flag.ruleId, flag.formSection).length > 0);
    expect(flags.length).toBeGreaterThan(0);
    const html = renderToStaticMarkup(<FindingList flags={flags} onGoToQuestion={() => undefined} />);
    expect(html.match(/Go to this question/g)).toHaveLength(flags.length);
    expect(html).toContain('href="/check"');
    expect(html).not.toContain('href="#court-name"');
    expect((html.match(/href="\/check"/g) ?? []).length).toBe(flags.length);
    expect((html.match(/aria-describedby="/g) ?? []).length).toBeGreaterThanOrEqual(flags.length);
    expect(html).toContain('id="flag-court-name-overflow"');
    expect(renderToStaticMarkup(<FindingList flags={flags} />)).not.toContain("Go to this question");
  });
});
