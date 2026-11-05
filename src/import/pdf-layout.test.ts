import { describe, expect, it } from "vitest";
import { fieldEntryValue, fillBlanks, MAX_CANVAS_PIXELS, renderScale } from "./pdf-read";

describe("text typed over a printed blank line", () => {
  it("puts typed text into the underscores it covers", () => {
    const line = "________________________________________,";
    expect(fillBlanks([{ x: 90, str: line, width: 250 }, { x: 95, str: "Jordan Example", width: 70 }])).toBe("Jordan Example,");
    expect(
      fillBlanks([
        { x: 90, str: "COUNTY OF ___________ )", width: 140 },
        { x: 150, str: "MARION", width: 40 },
      ]),
    ).toBe("COUNTY OF MARION )");
  });

  it("picks the blank nearest the typed text when a line has two", () => {
    const host = { x: 306, str: "IN THE ______________ COURT_____", width: 190 };
    expect(fillBlanks([host, { x: 340, str: "LAKE SUPERIOR", width: 70 }])).toBe("IN THE LAKE SUPERIOR COURT_____");
  });

  it("keeps a check mark readable on its item letter", () => {
    expect(fillBlanks([{ x: 126, str: "___c.", width: 20 }, { x: 128, str: "X", width: 6 }])).toBe("X c.");
  });

  it("leaves text beside a line, and lines without typing, alone", () => {
    expect(fillBlanks([{ x: 90, str: "DATE:", width: 30 }, { x: 130, str: "10/30/2026", width: 50 }])).toBe("DATE: 10/30/2026");
    expect(fillBlanks([{ x: 90, str: "___ a. I am", width: 60 }])).toBe("___ a. I am");
  });
});

describe("form field values from pdf.js", () => {
  it("reads the widget value, not the parent field that only lists its kids", () => {
    expect(fieldEntryValue([{ kidIds: ["2R"], type: "" }, { value: "Jordan Testcase", type: "text" }])).toBe("Jordan Testcase");
  });

  it("turns check box states into yes and no", () => {
    expect(fieldEntryValue([{ kidIds: ["2R"] }, { value: "Yes", type: "checkbox", exportValues: "Yes" }])).toBe("yes");
    expect(fieldEntryValue([{ value: "Off", type: "checkbox" }])).toBe("no");
  });

  it("finds the selected button in a radio group", () => {
    expect(fieldEntryValue([{ kidIds: [] }, { value: "", type: "radiobutton" }, { value: "Choice2", type: "radiobutton" }])).toBe("Choice2");
  });

  it("keeps an empty field as present but blank", () => {
    expect(fieldEntryValue([{ kidIds: ["2R"] }])).toBe("");
    expect(fieldEntryValue([])).toBeNull();
  });
});

describe("rendering a page for OCR", () => {
  it("uses 2x for a letter page", () => {
    expect(renderScale(612, 792)).toBe(2);
  });

  it("stays under the iOS Safari canvas limit for a poster-size page", () => {
    const scale = renderScale(5000, 6500);
    expect(scale).toBeLessThan(2);
    expect(Math.ceil(5000 * scale) * Math.ceil(6500 * scale)).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
  });
});
