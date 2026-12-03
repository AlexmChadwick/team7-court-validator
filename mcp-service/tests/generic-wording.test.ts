import { describe, expect, it } from "vitest";
import { executeCheckPetition } from "../src/tools/check-petition";
import { fictionalAnswers } from "../../src/form/fictional-answers";

describe("check_petition: generic wording and repeated text (1.1.9)", () => {
  it("names a label and filler in an incident, with a fix, as worth checking", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description += " Needless to say, he is a narcissist.";
    const result = await executeCheckPetition({ ...answers, detail: "full" });
    const finding = result.findings?.find((item) => item.ruleId === "generic-wording");
    expect(finding?.severity).toBe("worth-checking");
    expect(finding?.message).toContain("has wording a reader cannot check.");
    expect(finding?.whatYouCanAdd).toContain("is a label, not a fact.");
    expect(finding?.whatYouCanAdd).toContain("adds words but no facts.");
  });

  it("names a sentence pasted into two incidents", async () => {
    const answers = fictionalAnswers();
    for (const incident of answers.petition.incidents) incident.description += " I did not sleep at home for a week after that.";
    const result = await executeCheckPetition({ ...answers, detail: "full" });
    expect(result.findings?.map((item) => item.ruleId)).toContain("repeated-text");
  });

  it("stays quiet on the fictional sample answers", async () => {
    const result = await executeCheckPetition({ ...fictionalAnswers(), detail: "full" });
    const ids = result.findings?.map((item) => item.ruleId) ?? [];
    expect(ids).not.toContain("generic-wording");
    expect(ids).not.toContain("repeated-text");
  });
});
