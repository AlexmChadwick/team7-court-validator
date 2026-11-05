import { describe, expect, it } from "vitest";
import { QUARTER_TURNS, readsUpright, turnOrder, TURNABLE_CONFIDENCE, UPRIGHT_CONFIDENCE } from "./ocr";

describe("turning sideways and upside-down scans", () => {
  it("tries the turn that worked on the last page first, then every other quarter turn once", () => {
    expect(turnOrder(0)).toEqual([...QUARTER_TURNS]);
    const order = turnOrder(Math.PI / 2);
    expect(order[0]).toBe(Math.PI / 2);
    expect([...order].sort()).toEqual([...QUARTER_TURNS].sort());
  });

  it("turns only a page that reads like sideways text", () => {
    const text = "a".repeat(200);
    expect(readsUpright({ text, confidence: UPRIGHT_CONFIDENCE + 25 })).toBe(true);
    // Measured on the Dana scan turned 90 and 180 degrees: 32 to 44.
    expect(readsUpright({ text, confidence: 38 })).toBe(false);
    // Random noise scores near 10 at every turn. Turning it only costs time.
    expect(readsUpright({ text, confidence: TURNABLE_CONFIDENCE - 11 })).toBe(true);
    // A blank page is not turned.
    expect(readsUpright({ text: " \n ", confidence: 38 })).toBe(true);
  });
});
