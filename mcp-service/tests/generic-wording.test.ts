import { describe, expect, it } from "vitest";
import { executeCheckPetition } from "../src/tools/check-petition";
import { fictionalAnswers } from "../../src/form/fictional-answers";

describe("check_petition: generic wording and repeated text (1.1.9)", () => {
  it("names a template blank in an incident, with a fix, as worth checking", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description += " On [insert date] he came back.";
    const result = await executeCheckPetition({ ...answers, detail: "full" });
    const finding = result.findings?.find((item) => item.ruleId === "generic-wording");
    expect(finding?.severity).toBe("worth-checking");
    expect(finding?.message).toContain("has wording a reader cannot check.");
    expect(finding?.whatYouCanAdd).toContain("looks like a blank from a template.");
  });

  it("leaves a label and filler alone when the incident already says what was done", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description += " He is a narcissist. He is violent.";
    const result = await executeCheckPetition({ ...answers, detail: "full" });
    expect(result.findings?.map((item) => item.ruleId)).not.toContain("generic-wording");
  });

  it("still names filler next to an act, and reads a present-tense act as an act", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description = "He chokes me and kicks me in the stomach. Needless to say, I was scared.";
    const result = await executeCheckPetition({ ...answers, detail: "full" });
    const ids = result.findings?.map((item) => item.ruleId) ?? [];
    expect(ids).toContain("generic-wording");
    expect(ids).not.toContain("vague-acts");
    expect(ids).not.toContain("thin-acts");
  });

  it("names a sentence pasted twice into one incident, and not a threat said in two incidents", async () => {
    const pasted = fictionalAnswers();
    pasted.petition.incidents[0].description += " I did not sleep at home for a week after that. I did not sleep at home for a week after that.";
    const once = await executeCheckPetition({ ...pasted, detail: "full" });
    expect(once.findings?.map((item) => item.ruleId)).toContain("repeated-text");

    const threat = fictionalAnswers();
    for (const incident of threat.petition.incidents) incident.description += " He said he would kill me if I called the police.";
    const twice = await executeCheckPetition({ ...threat, detail: "full" });
    expect(twice.findings?.map((item) => item.ruleId)).not.toContain("repeated-text");
  });

  it("stays quiet on the fictional sample answers", async () => {
    const result = await executeCheckPetition({ ...fictionalAnswers(), detail: "full" });
    const ids = result.findings?.map((item) => item.ruleId) ?? [];
    expect(ids).not.toContain("generic-wording");
    expect(ids).not.toContain("repeated-text");
  });
});
