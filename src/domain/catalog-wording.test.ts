import { describe, expect, it } from "vitest";
import { RULE_CATALOG, TRUTH_NOTE } from "./catalog";

describe("rule catalog plain wording", () => {
  it("explains perjury instead of saying affirm", () => {
    expect(TRUTH_NOTE).not.toContain("affirm");
    expect(TRUTH_NOTE).toContain("lying can be a crime");
  });

  it("does not show the developer word heuristic on any card or table row", () => {
    for (const entry of RULE_CATALOG) {
      expect(`${entry.title} ${entry.when} ${entry.indianaRule}`).not.toMatch(/heuristic/i);
    }
  });
});
