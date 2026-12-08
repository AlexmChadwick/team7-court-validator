import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { review } from "./engine";
import { checkFix } from "./wording";

describe("fill-flow fix lines (QA-464 finding 8)", () => {
  it("shows the engine's advice for a filler phrase, not the fixed toxic/all the time line", () => {
    const { petition } = fictionalAnswers();
    petition.incidents[0].description = "It is important to note that he pushed me into the wall on March 3. Needless to say I am scared.";
    const flag = review(petition).find((f) => f.ruleId === "generic-wording");
    expect(flag).toBeDefined();
    const fix = checkFix(flag!);
    expect(fix).toContain("It is important to note that");
    expect(fix).not.toContain("toxic");
  });

  it("keeps the fixed line for rules whose advice does not depend on the text", () => {
    expect(checkFix({ ruleId: "witnesses-blank", question: "q", whatYouCanAdd: "engine advice" })).toBe(
      "List everyone who was there, including you if you were.",
    );
  });
});
