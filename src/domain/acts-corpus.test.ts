import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { pairs } from "./__fixtures__/pairs";
import { review } from "./engine";
import { hasSpecificAct } from "./text";

const actCards = new Set(["vague-acts", "thin-acts", "generic-wording"]);
const enNarrative = "He is abusive and toxic. There is a pattern of abuse and coercive control. I feel miserable. This has happened for years and years and the situation feels horrible all the time. I want the court to know what life has been like in recent years.";
const esNarrative = "Es abusivo y tóxico. Hay un patrón de abuso y control coercitivo. Me siento miserable. Esto ha pasado desde hace años y años y toda esta situación se siente horrible todo el tiempo. Quiero que el tribunal sepa cómo ha sido mi vida durante todos estos años.";

function cards(description: string) {
  const petition = fictionalAnswers().petition;
  petition.incidents = [{ ...petition.incidents[0], description }];
  return review(petition, { today: new Date("2026-12-03") })
    .filter(({ ruleId }) => actCards.has(ruleId));
}

describe("bilingual act and wording cards", () => {
  it.each(pairs)("$expect · $en / $es", ({ en, es, expect: decision }) => {
    for (const [short, narrative] of [[en, enNarrative], [es, esNarrative]]) {
      const silent = decision === "silent";
      expect(hasSpecificAct(short), short).toBe(silent);
      const shortCards = cards(short);
      const longCards = cards(`${narrative} ${short}`);
      expect(shortCards.map(({ ruleId }) => ruleId), short).toEqual(silent ? [] : ["vague-acts"]);
      expect(longCards.map(({ ruleId }) => ruleId), short).toEqual(silent ? [] : ["generic-wording"]);
      if (!silent) {
        expect(shortCards[0]?.whatYouCanAdd, short).toContain("Write what the person did or said.");
        expect(longCards[0]?.whatYouCanAdd, short).toContain("Say what the person did or said");
      }
    }
  });
});
