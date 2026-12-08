import { describe, expect, it } from "vitest";
import cases from "./fixtures/qa476/cases.json";
import { scrubBeforeSend } from "./scrub";

describe("QA-476 inverted gate: unseen names, nicknames, plates and streets hold the body back", () => {
  for (const [group, texts] of Object.entries(cases.held)) {
    for (const text of texts) {
      it(`${group}: ${text.slice(0, 60)}`, () => {
        expect(scrubBeforeSend(text, []).holdBack).toBe(true);
      });
    }
  }
});

describe("QA-476 ordinary narratives are still sent", () => {
  for (const text of cases.sent) {
    it(text.slice(0, 60), () => {
      const result = scrubBeforeSend(text, []);
      expect({ hold: result.holdBack, unsafe: result.unsafe }).toEqual({ hold: false, unsafe: [] });
    });
  }
});
