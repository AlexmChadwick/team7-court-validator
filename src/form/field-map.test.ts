import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fieldMapMarkdown } from "./field-map";
import { FIELD_INFO, NOT_A_FIELD, fieldInfo } from "./po0100-catalog";
import { PO0100_LAYOUT } from "./po0100-layout";
import { FORM_STEPS } from "./steps";

const DOC = "docs/po0100-field-map.md";

describe("PO-0100 field map", () => {
  if (process.env.UPDATE_FIELD_MAP === "1") writeFileSync(DOC, fieldMapMarkdown());

  it("matches the layout and catalog", () => {
    expect(readFileSync(DOC, "utf8")).toBe(fieldMapMarkdown());
  });

  it("maps every field to a question, or says why not", () => {
    const steps = new Set<string>(FORM_STEPS.map((step) => step.id));
    for (const field of PO0100_LAYOUT) {
      const info = fieldInfo(field.name);
      expect(info.paper.length, field.name).toBeGreaterThan(5);
      if (info.step === null) expect(info.reason, field.name).toBeTruthy();
      else {
        expect(steps.has(info.step), field.name).toBe(true);
        expect(info.question, field.name).toBeTruthy();
      }
    }
    for (const item of NOT_A_FIELD) expect(item.reason.length).toBeGreaterThan(20);
  });

  it("has no catalog entry without a field", () => {
    const names = new Set(PO0100_LAYOUT.map((field) => field.name));
    for (const name of Object.keys(FIELD_INFO)) expect(names.has(name), name).toBe(true);
  });

  it("lists every field name in the doc", () => {
    const doc = fieldMapMarkdown();
    for (const field of PO0100_LAYOUT) expect(doc).toContain(`\`${field.name}\``);
  });

  it("uses printed line widths for Inc2Place, Inc3Place, and weapons overlays", () => {
    const layout = new Map(PO0100_LAYOUT.map((f) => [f.name, f]));
    expect(layout.get("Inc2Place")?.w).toBe(156.1);
    expect(layout.get("Inc3Place")?.w).toBe(156.1);
    for (let i = 1; i <= 5; i++) {
      expect(layout.get(`Weapon${i}`)?.w).toBe(216);
    }
    expect(layout.get("Weapon6")?.w).toBe(216.6);
  });
});
