import { describe, expect, it } from "vitest";
import { PERJURY_PLAIN } from "./perjury-plain";

describe("PERJURY_PLAIN", () => {
  it("glosses the legal phrase in words an eighth grader can read", () => {
    expect(PERJURY_PLAIN).toContain("swear the facts are true");
    expect(PERJURY_PLAIN).toContain("lying can be a crime");
    expect(PERJURY_PLAIN).not.toContain("affirm");
  });
});
