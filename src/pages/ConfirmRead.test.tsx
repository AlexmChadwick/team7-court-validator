import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ReadField } from "../import/fields";
import { ConfirmRead } from "./ConfirmRead";
import { LOOKS_RIGHT_LABEL, RUN_CHECK_LABEL } from "../import/confirm";

const readings: ReadField[] = [
  {
    name: "PetitionerName",
    label: "Petitioner (Your Name)",
    value: "Jordan Testcase",
    source: "form-field",
    confidence: "high",
    box: { page: 0, x: 0.1, y: 0.2, w: 0.4, h: 0.04 },
  },
  {
    name: "RespondentName",
    label: "Respondent (Person to be Restrained)",
    value: "",
    source: "missing",
    confidence: "none",
  },
  {
    name: "County",
    label: "County",
    value: "Maron",
    source: "ocr",
    confidence: "low",
    box: { page: 0, x: 0.1, y: 0.5, w: 0.2, h: 0.03 },
  },
];

describe("ConfirmRead audit layout", () => {
  const html = renderToStaticMarkup(
    <ConfirmRead fileName="petition.pdf" pages={[{ url: "blob:page-1" }]} readings={readings} onRun={() => undefined} />,
  );

  it("shows the page image and the field list side by side", () => {
    expect(html).toContain("Check what we read");
    expect(html).toContain("File: petition.pdf");
    expect(html).toContain('data-testid="confirm-page"');
    expect(html).toContain('data-testid="confirm-columns"');
    expect(html).toContain("lg:grid-cols-2");
    expect(html).toContain("blob:page-1");
    expect(html).toContain('data-testid="confirm-box-PetitionerName"');
    expect(html).toContain('data-testid="confirm-box-County"');
  });

  it("lists flagged fields first with a counter, source tags, and looks-right checks", () => {
    const first = html.indexOf("Check these first");
    const caption = html.indexOf("Caption and names");
    const respondentRow = html.indexOf("data-testid=\"confirm-row-RespondentName\"");
    const countyRow = html.indexOf("data-testid=\"confirm-row-County\"");
    expect(first).toBeGreaterThan(-1);
    expect(caption).toBeGreaterThan(first);
    expect(respondentRow).toBeGreaterThan(first);
    expect(respondentRow).toBeLessThan(caption);
    expect(countyRow).toBeGreaterThan(first);
    expect(countyRow).toBeLessThan(caption);
    expect(html).toContain("Typed form");
    expect(html).toContain("OCR");
    expect(html).toContain("low");
    expect(html).toContain(LOOKS_RIGHT_LABEL);
    expect(html).toContain(RUN_CHECK_LABEL);
    expect(html).toMatch(/2 low-confidence or empty required fields have not been marked/);
    expect(html).toContain('aria-describedby="confirm-field-County-warning"');
    expect(html).toContain('aria-describedby="confirm-field-RespondentName-warning"');
    expect(html).toContain('<span role="status">(2 to check)</span>');
  });
});
