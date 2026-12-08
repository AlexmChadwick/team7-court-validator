import { describe, expect, it } from "vitest";
import sent from "./fixtures/qa464-browser-sent.json";
import names from "./fixtures/qa464-names.json";
import { maskFormNames, scrubBeforeSend, withoutRoleWords } from "./scrub";

type Sent = Record<string, { text: string; leaked: string[] }>;
const bodies = sent as Sent;

/** A leak counts only as a whole word, so "li" inside "listed" or "ng" inside "goes" is not a leak. */
function leaksWord(text: string, secret: string): boolean {
  const esc = secret.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, "iu").test(text);
}

describe("pre-send scrub on the bodies QA-464 captured at 1ecb3db", () => {
  for (const fixture of names) {
    it(`${fixture.id}: none of QA's leaked items or fixture secrets remain`, () => {
      const before = bodies[fixture.id];
      const result = scrubBeforeSend(before.text, fixture.names);
      // QA-465 holds back an unknown lowercase cue name instead of learning it globally.
      if (fixture.id === "en-names-only-in-description") {
        expect(result.holdBack).toBe(true);
        return;
      }
      const after = result.text;
      const leaked = before.leaked.filter((s) => leaksWord(after, s));
      const secrets = fixture.secrets.filter((s) => leaksWord(after, s));
      expect({ leaked, secrets }).toEqual({ leaked: [], secrets: [] });
    });
  }
});

describe("pre-send scrub rules", () => {
  it("masks short names of any length with Unicode word edges", () => {
    expect(maskFormNames("Bo pushed me. li said no. Al and Ty saw it.", ["Bo Li", "Al Ng", "Ty"])).toBe(
      "[REDACTED] pushed me. [REDACTED] said no. [REDACTED] and [REDACTED] saw it.",
    );
  });

  it("does not mask a short name inside a longer word", () => {
    expect(maskFormNames("People present: listed. He goes on.", ["Bo Li", "Al Ng"])).toBe(
      "People present: listed. He goes on.",
    );
  });

  it("matches accented names with or without accents", () => {
    expect(maskFormNames("Ñúñez and Nunez and Núñez", ["José Ñúñez-García"])).toBe(
      "[REDACTED] and [REDACTED] and [REDACTED]",
    );
  });

  it("masks Spanish street addresses", () => {
    expect(scrubBeforeSend("Vivo en Avenida Juárez 45 Depto 3.", []).text).toBe("Vivo en [REDACTED].");
    expect(scrubBeforeSend("Llegó a Calle 5 de Mayo 123 borracho.", []).text).toBe("Llegó a [REDACTED] borracho.");
    expect(scrubBeforeSend("Carrera 7 # 45-10 y Colonia Roma 12", []).text).not.toMatch(/\d/);
  });

  it("masks licence plates after plate, placa and tag", () => {
    expect(scrubBeforeSend("Honda with plate ABC1234 (Indiana plate 123ABC). Su placa es XYZ 789.", []).text).toBe(
      "Honda with plate [REDACTED] (Indiana plate [REDACTED]). Su placa es [REDACTED].",
    );
  });

  it("masks capitalised cue names and holds back unresolved lowercase names", () => {
    const text = "Kevin's brother darnell brooks and his girlfriend Shaniqua. Mrs. Brenda said. He goes by Bobby.";
    const out = scrubBeforeSend(text, []);
    // A lowercase cue name is now held back instead of being learned and masked globally.
    expect(out.holdBack).toBe(true);
    for (const name of ["Shaniqua", "Brenda", "Bobby"]) expect(out.text).not.toContain(name);
  });

  it("leaves ordinary sentences after those words alone", () => {
    const text = "My brother said he was sorry. The respondent is my spouse. He yelled that he would kill me.";
    // Role words are now stripped only from people present, never from a name field.
    expect(scrubBeforeSend(text, { fieldNames: [], peoplePresent: ["my son"] }).text).toBe(text);
  });
});

describe("role words in the known-name list", () => {
  it("drops lowercase or possessive-led roles only from people present", () => {
    expect(withoutRoleWords(["my neighbor Tom Whitaker", "my son", "mi hija Sofía", "Jordan Ellis", "Son Min-jun", "his Sister Mae", "Mi Kim"])).toEqual([
      "Tom Whitaker",
      "Sofía",
      "Jordan Ellis",
      "Son Min-jun",
      "Mae",
      "Mi Kim",
    ]);
  });
});
