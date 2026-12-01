import { describe, expect, it } from "vitest";
import { attachBoxes, boxFromPdfRect, boxesForValue, normalizeBox, unionBoxes, type WordBox } from "./boxes";
import type { ReadField } from "./fields";

describe("normalized boxes", () => {
  it("clamps and drops empty or non-finite boxes", () => {
    expect(normalizeBox(-0.2, 0.9, 0.5, 0.5, 0)).toEqual({ page: 0, x: 0, y: 0.9, w: 0.5, h: 0.1 });
    expect(normalizeBox(0.2, 0.2, 0, 0.1, 0)).toBeUndefined();
    expect(normalizeBox(0, 0, Number.NaN, 0.1, 0)).toBeUndefined();
  });

  it("converts a PDF bottom-left rect to a top-left fraction", () => {
    expect(boxFromPdfRect([50, 100, 150, 140], 200, 200, 1)).toEqual({
      page: 1,
      x: 0.25,
      y: 0.3,
      w: 0.5,
      h: 0.2,
    });
  });

  it("unions boxes on the same page", () => {
    const box = unionBoxes([
      { page: 0, x: 0.1, y: 0.2, w: 0.1, h: 0.1 },
      { page: 0, x: 0.15, y: 0.22, w: 0.2, h: 0.05 },
    ]);
    expect(box).toEqual({ page: 0, x: 0.1, y: 0.2, w: 0.25, h: 0.1 });
  });
});

describe("matching words to field values", () => {
  const words: WordBox[] = [
    { text: "Jordan", confidence: 90, x: 0.1, y: 0.2, w: 0.2, h: 0.03, page: 0 },
    { text: "Testcase", confidence: 88, x: 0.31, y: 0.2, w: 0.25, h: 0.03, page: 0 },
    { text: "yes", confidence: 80, x: 0.1, y: 0.8, w: 0.05, h: 0.02, page: 0 },
  ];

  it("unions word boxes that make up a name", () => {
    const box = boxesForValue("Jordan Testcase", words, 0);
    expect(box).toEqual({ page: 0, x: 0.1, y: 0.2, w: 0.46, h: 0.03 });
  });

  it("does not match short generic values like yes", () => {
    expect(boxesForValue("yes", words, 0)).toBeUndefined();
  });

  it("prefers a named box over word matching, and keeps an existing box", () => {
    const readings: ReadField[] = [
      { name: "PetitionerName", label: "Petitioner (Your Name)", value: "Jordan Testcase", source: "ocr", confidence: "low" },
      { name: "County", label: "County", value: "Marion", source: "form-field", confidence: "high", box: { page: 0, x: 0.5, y: 0.5, w: 0.2, h: 0.02 } },
    ];
    const out = attachBoxes(readings, words, [{ name: "PetitionerName", page: 0, x: 0.05, y: 0.18, w: 0.6, h: 0.06 }]);
    expect(out[0]?.box).toEqual({ page: 0, x: 0.05, y: 0.18, w: 0.6, h: 0.06 });
    expect(out[1]?.box).toEqual({ page: 0, x: 0.5, y: 0.5, w: 0.2, h: 0.02 });
  });
});
