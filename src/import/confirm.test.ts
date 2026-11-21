import { describe, expect, it } from "vitest";
import type { ReadField } from "./fields";
import {
  confirmSections,
  fieldWarning,
  flaggedNames,
  needsCheck,
  nextFieldToCheck,
  pendingCheckCount,
  sourceTag,
} from "./confirm";

function field(name: string, value: string, confidence: ReadField["confidence"], source: ReadField["source"] = "ocr"): ReadField {
  return { name, label: name, value, source, confidence };
}

describe("flagged-first confirm order", () => {
  const readings: ReadField[] = [
    field("PetitionerName", "Jordan Testcase", "high", "form-field"),
    field("RespondentName", "", "none", "missing"),
    field("County", "Marion", "low", "ocr"),
    field("Inc1Date", "May 3, 2026", "medium", "ai"),
    field("GroundStalking", "yes", "high", "form-field"),
  ];

  it("flags low confidence and empty required fields", () => {
    expect(needsCheck(readings[0]!)).toBe(false);
    expect(needsCheck(readings[1]!)).toBe(true);
    expect(needsCheck(readings[2]!)).toBe(true);
    expect(flaggedNames(readings)).toEqual(["PetitionerName", "RespondentName", "County"].filter((name) =>
      readings.some((item) => item.name === name && needsCheck(item)),
    ));
    expect(flaggedNames(readings)).toEqual(["RespondentName", "County"]);
  });

  it("puts flagged fields in Check these first, then the form sections without repeating them", () => {
    const sections = confirmSections(readings);
    expect(sections[0]?.id).toBe("check-first");
    expect(sections[0]?.title).toBe("Check these first");
    expect(sections[0]?.status).toBe("2 to check");
    expect(sections[0]?.fields.map((item) => item.name)).toEqual(["RespondentName", "County"]);
    const later = sections.flatMap((section) => section.fields.map((item) => item.name));
    expect(later.filter((name) => name === "County")).toEqual(["County"]);
    expect(sections.find((section) => section.id === "caption")?.fields.map((item) => item.name)).toEqual(["PetitionerName"]);
  });

  it("keeps an originally empty required field under Check these first after the typist starts filling it", () => {
    const current = readings.map((item) =>
      item.name === "RespondentName" ? { ...item, value: "A" } : item,
    );
    const sections = confirmSections(current, { flagFrom: readings, confirmed: new Set() });
    expect(sections[0]?.id).toBe("check-first");
    expect(sections[0]?.fields.map((item) => item.name)).toEqual(["RespondentName", "County"]);
    expect(sections[0]?.fields.find((item) => item.name === "RespondentName")?.value).toBe("A");
    const ticked = confirmSections(current, { flagFrom: readings, confirmed: new Set(["RespondentName"]) });
    expect(ticked[0]?.fields.map((item) => item.name)).toEqual(["RespondentName", "County"]);
    expect(ticked[0]?.title).toBe("Check these first");
    expect(ticked[0]?.status).toBe("1 to check");
  });

  it("keeps a Looks-right row under Check these first so the checkbox is not remounted", () => {
    const ticked = confirmSections(readings, { flagFrom: readings, confirmed: new Set(["County"]) });
    expect(ticked[0]?.fields.map((item) => item.name)).toEqual(["RespondentName", "County"]);
    expect(ticked[0]?.title).toBe("Check these first");
    expect(ticked[0]?.status).toBe("1 to check");
    expect(ticked.find((section) => section.id === "caption")?.fields.map((item) => item.name)).toEqual(["PetitionerName"]);
  });

  it("counts pending checks and moves to the next flagged field", () => {
    const confirmed = new Set<string>(["County"]);
    expect(pendingCheckCount(readings, confirmed)).toBe(1);
    expect(nextFieldToCheck(readings, confirmed)).toBe("RespondentName");
    expect(nextFieldToCheck(readings, new Set(), "RespondentName")).toBe("County");
    expect(nextFieldToCheck(readings, new Set(), "County")).toBe("RespondentName");
    expect(nextFieldToCheck(readings, new Set(["RespondentName", "County"]))).toBeUndefined();
  });

  it("labels the source in plain words and describes the warning", () => {
    expect(sourceTag("form-field")).toBe("Typed form");
    expect(sourceTag("text")).toBe("Typed form");
    expect(sourceTag("ocr")).toBe("OCR");
    expect(sourceTag("ai")).toBe("AI reader");
    expect(fieldWarning(field("County", "Marion", "low"))).toMatch(/Low confidence/);
    expect(fieldWarning(field("PetitionerName", "", "none", "missing"))).toMatch(/required field is empty/);
  });
});
