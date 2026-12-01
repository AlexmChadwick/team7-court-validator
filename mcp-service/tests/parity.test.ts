import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EVAL_CASES, EVAL_TODAY } from "../../src/domain/eval-set";
import { SAMPLES } from "../../src/domain/samples";
import type { Flag } from "../../src/domain/types";
import { emptyExtras, type FormAnswers } from "../../src/form/answers";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { checkAnswers } from "../../src/form/po0100-check";
import { redactAnswers } from "../src/redact";
import { executeCheckPetition } from "../src/tools/check-petition";

// The web app runs checkAnswers on the answers. The tool must say the same thing for the same
// answers. The only permitted difference is that free text is redacted first.

function expected(flags: Flag[]) {
  return flags.map((f) => ({
    id: f.id,
    ruleId: f.ruleId,
    severity: f.severity,
    title: f.title,
    message: f.plainLanguage,
    citations: f.citations.map((c) => ({ document: c.document, location: c.location, quote: c.quote })),
    whatYouCanAdd: f.whatYouCanAdd,
    formSection: f.formSection,
    question: f.question,
  }));
}

async function actual(input: unknown) {
  const withDetail =
    input !== null && typeof input === "object" && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>), detail: "full" }
      : input;
  const out = await executeCheckPetition(withDetail);
  return (out.findings ?? []).map(({ citation: _citation, ...rest }) => rest);
}

const answerSets: Array<{ name: string; answers: FormAnswers }> = [
  { name: "fictionalAnswers", answers: fictionalAnswers() },
  ...SAMPLES.map((s) => ({ name: `sample ${s.id}`, answers: { petition: s.petition, extras: emptyExtras() } })),
  ...EVAL_CASES.map((c) => ({ name: `eval ${c.id}`, answers: { petition: c.petition, extras: emptyExtras() } })),
];

describe("check_petition matches the app's checks", () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(EVAL_TODAY);
  });
  afterAll(() => vi.useRealTimers());

  it("covers a meaningful number of answer sets", () => {
    expect(answerSets.length).toBeGreaterThan(30);
  });

  for (const { name, answers } of answerSets) {
    it(`same findings as checkAnswers on the redacted answers: ${name}`, async () => {
      const redacted = await redactAnswers(structuredClone(answers));
      expect(await actual(structuredClone(answers))).toEqual(expected(checkAnswers(redacted)));
    });
  }

  it("is byte for byte the app's output where redaction changes nothing", async () => {
    let identical = 0;
    for (const { name, answers } of answerSets) {
      const redacted = await redactAnswers(structuredClone(answers));
      if (JSON.stringify(redacted) !== JSON.stringify(answers)) continue;
      identical += 1;
      expect(await actual(structuredClone(answers)), name).toEqual(expected(checkAnswers(answers)));
    }
    expect(identical).toBeGreaterThan(20);
  });

  it("gives the same result in all three input shapes", async () => {
    const answers = fictionalAnswers();
    const wrapped = await actual({ answers: structuredClone(answers) });
    const split = await actual(structuredClone(answers));
    const bare = await actual(structuredClone(answers.petition));
    expect(wrapped).toEqual(split);
    expect(wrapped.length).toBeGreaterThan(0);
    // A bare petition has no extras, so only the extras-free checks are comparable.
    const noExtras = await actual({ petition: structuredClone(answers.petition) });
    expect(bare).toEqual(noExtras);
  });

  it("does not change the flags by adding the redaction step (same rule ids as the engine alone)", async () => {
    const sample = SAMPLES[0].petition;
    const direct = checkAnswers({ petition: structuredClone(sample), extras: emptyExtras() }).map((f) => f.ruleId);
    const viaTool = (await actual(structuredClone(sample))).map((f) => f.ruleId);
    expect(viaTool).toEqual(direct);
  });
});
