import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { blankIncident, emptyPetition } from "../domain/petition";
import { emptyExtras } from "../form/answers";
import { fictionalAnswers } from "../form/fictional-answers";
import { checkAnswers } from "../form/po0100-check";
import { PetitionProvider } from "../state/store";
import { DownloadStep, CheckStep, FILL_FAILED_MESSAGES, downloadDoneMessage } from "./form-finish";
import { CourtStep, IncidentsStep, PeopleStep, SignStep } from "./form-steps";
import { FORM_TITLE, FormPage } from "./FormPage";
import { PERJURY_PLAIN } from "./perjury-plain";
import { sourceLabel } from "./read-panel";

const noop = () => undefined;
const base = { petition: emptyPetition(), extras: emptyExtras(), update: noop, updateExtras: noop };

describe("IncidentsStep", () => {
  it("gives each Remove button an id so focus can be moved after removal", () => {
    const petition = { ...emptyPetition(), incidents: [blankIncident("inc-a"), blankIncident("inc-b")] };
    const html = renderToStaticMarkup(
      <IncidentsStep {...base} petition={petition} updateIncident={noop} addIncident={noop} removeIncident={noop} />,
    );
    expect(html).toContain('id="remove-inc-a"');
    expect(html).toContain('aria-label="Remove Incident 1"');
    expect(html).toContain('id="add-another-incident"');
  });
});

describe("step wording", () => {
  it("explains perjury once, in plain words", () => {
    const html = renderToStaticMarkup(<SignStep {...base} />);
    expect(html).toContain(PERJURY_PLAIN);
    expect(html.match(/penalties for perjury/g)).toHaveLength(1);
  });

  it("asks for real names now, and says the petition is public", () => {
    const html = renderToStaticMarkup(<PeopleStep {...base} />);
    expect(html).not.toMatch(/practice name/i);
    expect(html).toContain("public document");
    expect(html).toContain("PO-0104");
  });

  it("tells the person the court fills in the case number", () => {
    const html = renderToStaticMarkup(<CourtStep {...base} />);
    expect(html).toContain("Leave the case number, division, and room blank");
    expect(html).not.toContain("statute");
  });

  it("names a read source without the word OCR", () => {
    expect(sourceLabel("ocr")).toBe("Scanned picture");
    expect(sourceLabel("form-field")).toBe("Fillable form box");
  });
});

describe("check and download steps", () => {
  it("explains automatic AI review and redaction", () => {
    const answers = fictionalAnswers();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CheckStep answers={answers} flags={checkAnswers(answers)} />
      </MemoryRouter>,
    );
    expect(html).toContain("Open the printable results");
    expect(html).toContain("Checking the redacted text.");
    expect(html).toContain("Only a redacted copy of your answers goes to the AI reviewer automatically");
  });

  it("holds back the plain download while a must-fix finding is open", () => {
    const answers = { petition: emptyPetition(), extras: emptyExtras() };
    const html = renderToStaticMarkup(<DownloadStep answers={answers} flags={checkAnswers(answers)} onFix={noop} />);
    expect(html).toContain("Download anyway");
    expect(html).toContain("Go back and fix");
    expect(html).not.toContain("Download filled PO-0100");
    expect(html).toContain("this form is public");
  });

  it("offers the download when nothing must be fixed", () => {
    const answers = fictionalAnswers();
    const flags = checkAnswers(answers).filter((flag) => flag.severity !== "likely-denial");
    const html = renderToStaticMarkup(<DownloadStep answers={answers} flags={flags} onFix={noop} />);
    expect(html).toContain("Download filled PO-0100");
    expect(html).not.toContain("Download anyway");
  });

  it("splits the fill-failed message for blank PDF failure vs file generation failure", () => {
    expect(FILL_FAILED_MESSAGES.blank).toContain("blank official PDF failed to load");
    expect(FILL_FAILED_MESSAGES.create).toContain("browser failed to make the file");
  });

  it("formats the done message with must-fix count after Download anyway", () => {
    expect(downloadDoneMessage("PO-0100-petition.pdf", 0)).toBe(
      "Your filled PO-0100 is downloaded as PO-0100-petition.pdf.",
    );
    expect(downloadDoneMessage("PO-0100-petition.pdf", 1)).toBe(
      "Your filled PO-0100 is downloaded with 1 must-fix item not fixed as PO-0100-petition.pdf.",
    );
    expect(downloadDoneMessage("PO-0100-petition.pdf", 3)).toBe(
      "Your filled PO-0100 is downloaded with 3 must-fix items not fixed as PO-0100-petition.pdf.",
    );
  });
});

describe("FormPage", () => {
  it("shows the title, the progress, and the first step", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PetitionProvider>
          <FormPage />
        </PetitionProvider>
      </MemoryRouter>,
    );
    expect(html).toContain(`${FORM_TITLE} · Step 1 of 14`);
    expect(html).toContain("Which county&#x27;s court will get it?");
    expect(html).toContain("Checks for this step");
  });
});

describe("new copy", () => {
  it("has no em dashes, en dashes, or ellipses in comments or docs", () => {
    const files = [
      ...readdirSync("src/form").map((name) => `src/form/${name}`),
      "src/pages/FormPage.tsx",
      "src/pages/form-steps.tsx",
      "src/pages/form-nav.test.tsx",
      "src/lib/step-history.ts",
      "src/pages/form-finish.tsx",
      "src/pages/read-panel.tsx",
      "src/pages/clarity-run.tsx",
      "docs/po0100-field-map.md",
      "scripts/measure-po0100.mjs",
    ].filter((file) => /\.(tsx?|mjs|md)$/.test(file));
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text.includes("\u2014"), file).toBe(false);
      expect(text.includes("\u2013"), file).toBe(false);
      expect(text.includes("\u2026"), file).toBe(false);
      const prose = file.endsWith(".md") ? text : text.split("\n").filter((line) => /^\s*(\/\/|\/\*|\*)/.test(line)).join("\n");
      expect(prose.includes("..."), file).toBe(false);
    }
  });
});
