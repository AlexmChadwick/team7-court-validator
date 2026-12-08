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

describe("QA-476 field names in any case", () => {
  for (const item of cases.fields) {
    it(item.id, () => {
      const result = scrubBeforeSend(item.description, [item.respondentName]);
      for (const secret of item.secrets) expect(result.text.toLowerCase()).not.toContain(secret.toLowerCase());
      expect(result.holdBack).toBe(false);
    });
  }

  it("masks a lowercase de la o and an apostrophe-less O'Neil with exact bodies", () => {
    expect(scrubBeforeSend("de la o me empujó. luego o me dijo que se fuera.", ["José De La O"]).text)
      .toBe("[REDACTED] me empujó. luego o me dijo que se fuera.");
    expect(scrubBeforeSend("oneil called 911.", ["Jean-Pierre O'Neil"]).text).toBe("[REDACTED] called 911.");
  });

  it("does not mask the ordinary words of a name tail when they stand alone", () => {
    expect(scrubBeforeSend("Me dijo que de la casa saliera.", ["Ana de la Cruz"]).text).toBe("Me dijo que de la casa saliera.");
  });
});

describe("QA-476 role words and the chase cue", () => {
  it("keeps role words", () => {
    const text = "My son screamed and my daughter ran outside. Mi hijo lloró y mi hija gritó.";
    expect(scrubBeforeSend(text, []).text).toBe(text);
  });

  it("holds back my brother chase", () => {
    expect(scrubBeforeSend("my brother chase saw it. my friend chase called 911.", []).holdBack).toBe(true);
    expect(scrubBeforeSend("He will chase me and I know my brother can help.", []).holdBack).toBe(false);
  });
});
