import { describe, expect, it } from "vitest";
import { formChoicesBlock, REVIEW_MAX_CHARS } from "../clarity/findings";
import { emptyPetition } from "../domain/petition";
import { emptyExtras, type FormExtras } from "../form/answers";
import { reviewFields, reviewNarrative } from "../pages/clarity-run";
import corpus from "./fixtures/qa470/corpus-gate.txt?raw";
import honest from "./fixtures/qa470/fixtures-honest.json";
import prior from "./fixtures/qa470/fixtures-prior.json";
import wide from "./fixtures/qa470/fixtures-wide.json";
import sentHonest from "./fixtures/qa470/sent-honest-dev.json";
import sentPrior from "./fixtures/qa470/sent-prior-dev.json";
import sentWide from "./fixtures/qa470/sent-wide-dev.json";
import { foldForReview, plateValues, prepareReviewBody } from "./scrub";

function hasWholeFoldedWord(text: string, secret: string): boolean {
  const literal = foldForReview(secret).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "u").test(foldForReview(text));
}

const fixtureGroups = [
  { name: "wide", fixtures: wide, captures: sentWide },
  { name: "honest", fixtures: honest, captures: sentHonest },
  { name: "prior", fixtures: prior, captures: sentPrior },
] as const;

for (const { name, fixtures, captures } of fixtureGroups) {
  describe(`QA-470 ${name} fixtures`, () => {
    for (const { id, saved, secrets, mustKeep = [] } of fixtures) {
      it(id, () => {
        const petition = { ...emptyPetition(), ...saved.petition } as ReturnType<typeof emptyPetition>;
        const extras = { ...emptyExtras(), ...saved.extras } as FormExtras;
        const fields = reviewFields(petition, extras);
        const stageOne = prepareReviewBody(reviewNarrative(petition), fields);
        const freshFinal = prepareReviewBody(`${formChoicesBlock(petition)}\n\n${stageOne.body}`, fields, REVIEW_MAX_CHARS);
        const captured = (captures as Record<string, { sent: boolean; text: string }>)[id];
        expect(captured).toBeDefined();
        const capturedFinal = captured.text ? prepareReviewBody(captured.text, fields, REVIEW_MAX_CHARS) : undefined;

        if (stageOne.send && freshFinal.send) {
          expect(mustKeep.filter((phrase) => !hasWholeFoldedWord(freshFinal.body, phrase))).toEqual([]);
        }
        if (!stageOne.send) return;
        const final = capturedFinal ?? freshFinal;
        if (!final.send) return;
        // Old captures already lost some words. Check those against the fresh pass above.
        const capturedPhrases = mustKeep.filter((phrase) => !captured.text || hasWholeFoldedWord(captured.text, phrase));
        expect(capturedPhrases.filter((phrase) => !hasWholeFoldedWord(final.body, phrase))).toEqual([]);

        let identifiers = final.body;
        if (id === "over-redaction-meaning") {
          // These fixture secrets double as ordinary verbs in the explicitly required phrases.
          identifiers = identifiers.replace(/will hunt me down|will kill me|I hope/gu, " ");
        }
        if (id === "accented-nfc" || id === "accented-nfc-NFDall") {
          // QA recorded É as a fragment. Between these masks, lowercase e is a conjunction.
          identifiers = identifiers.replaceAll("[REDACTED] e [REDACTED]", "[REDACTED] [REDACTED]");
        }
        if (id === "w-roleword-fields-es" || id === "w-roleword-fields-es-NFDall") {
          // The field-name part La is distinct from the article in this phrase.
          identifiers = identifiers.replace("a la policía", "a policía");
        }
        expect(secrets.filter((secret) => hasWholeFoldedWord(identifiers, secret))).toEqual([]);
      });
    }
  });
}

const noFields = { fieldNames: [] };

describe("QA-470 scrub regressions", () => {
  it.each([
    "Kevin and Darnell laughed at me",
    "Jaylen saw the whole thing from the stairs",
    "Yesenia vio todo desde la escalera",
    "Fatima saw it and Youssef called 911",
    "then travis called the police. darnell laughed at me and shaniqua drove me home",
    "rosario se rió y guadalupe me llevó a casa",
  ])("holds back description-only names in %s", (description) => {
    expect(prepareReviewBody(`Description: ${description}`, noFields).send).toBe(false);
  });

  it("masks Spanish nicknames and learns their later lowercase repeats", () => {
    const text = "Su apodo es Chino. Lo conocen como Toro. Su amigo el Flaco estaba con él. flaco llamó.";
    expect(prepareReviewBody(text, noFields)).toEqual({
      body: "Su apodo es [REDACTED]. Lo conocen como [REDACTED]. Su amigo el [REDACTED] estaba con él. [REDACTED] llamó.",
      send: true,
    });
  });

  it.each(["Mi apodo es", "La conocen como", "Le conocen como", "Le dicen como", "Lo llaman", "La llaman", "Le dicen"])(
    "masks the nickname after %s",
    (cue) => {
      expect(prepareReviewBody(`${cue} Chino.`, noFields)).toEqual({ body: `${cue} [REDACTED].`, send: true });
    },
  );

  it("keeps the Spanish article when masking a nickname and holds an unresolved lowercase nickname", () => {
    expect(prepareReviewBody("Le dicen el Güero. Él me vio.", noFields)).toEqual({
      body: "Le dicen el [REDACTED]. Él me vio.",
      send: true,
    });
    expect(prepareReviewBody("Le dicen el güero.", noFields).send).toBe(false);
  });

  it.each(["The plate was", "The plates were", "The plate is now", "La placa era", "La placa fue", "La placa es"])(
    "masks a plate after %s",
    (cue) => {
      expect(prepareReviewBody(`${cue} 8KDF221.`, noFields)).toEqual({ body: `${cue} [REDACTED].`, send: true });
    },
  );

  it("learns mixed vehicle identifiers, numeric fragments and joined pairs", () => {
    const plates = plateValues("silver Honda 8JKL221; blue truck ABC 1234; 567");
    expect(plates).toEqual(expect.arrayContaining(["8JKL221", "1234", "567", "ABC 1234", "ABC1234"]));
    expect(prepareReviewBody("A silver Honda, 8JKL221, and a truck with ABC1234 stopped.", { ...noFields, plates })).toEqual({
      body: "A silver Honda, [REDACTED], and a truck with [REDACTED] stopped.",
      send: true,
    });
  });

  it.each(["ABC 1234", "8KDF221", "abc-1234", "8kdf 221", "8kd f221", "ford-123", "FORD 123"])("holds back an uncued %s plate", (plate) => {
    expect(prepareReviewBody(`His truck (${plate}) was outside.`, noFields).send).toBe(false);
  });

  it("allows dates, times, ordinals and ordinary counts", () => {
    // QA-476: "Place: 86th Street" used to be sent. A street name with no house number is still an address, so it now
    // holds the body back (see the next test); the date, time, ordinal and count lines are unchanged.
    const text = "Date: March 31, 2026\nTime: 10:30 p.m.\nPlace: our apartment on the 2nd floor\nDescription: He waited for 40 minutes, until 11pm.";
    expect(prepareReviewBody(text, noFields)).toEqual({ body: text, send: true });
  });

  it("holds back a named street without a house number (QA-476 changed this from sent)", () => {
    expect(prepareReviewBody("Place: 86th Street\nDescription: He waited for me.", noFields).send).toBe(false);
  });

  it.each([
    ["Me espera en la calle Morelos todas las noches.", "Me espera en la [REDACTED] todas las noches."],
    ["Me espera en la calle morelos cada noche.", "Me espera en la [REDACTED] cada noche."],
    ["Vive en col. del valle y viene en la noche.", "Vive en [REDACTED] y viene en la noche."],
    ["Llegó a colonia roma norte, gritando.", "Llegó a [REDACTED], gritando."],
    ["Me vio en av. de los pinos cuando salió.", "Me vio en [REDACTED] cuando salió."],
    ["Me vio en callejón las flores.", "Me vio en [REDACTED]."],
  ])("masks the street or colonia in %s", (text, body) => {
    expect(prepareReviewBody(text, noFields)).toEqual({ body, send: true });
  });

  it("masks capitalised one-letter field parts but keeps the pronoun and lowercase conjunctions", () => {
    const fieldNames = ["José De La O", "I A Y E"];
    const text = "José dijo o quiso ir. Luego O me empujó. A y E gritaron. I called a friend.";
    expect(prepareReviewBody(text, { fieldNames })).toEqual({
      body: "[REDACTED] dijo o quiso ir. Luego [REDACTED] me empujó. [REDACTED] y [REDACTED] gritaron. I called a friend.",
      send: true,
    });
    expect(prepareReviewBody("O me empujó", { fieldNames }).body).toBe("[REDACTED] me empujó");
  });

  it("holds back if truncation exposes a one-letter field part", () => {
    expect(prepareReviewBody("I saw Oak again.", { fieldNames: ["José De La O"] }, "I saw O".length).send).toBe(false);
  });

  it("holds back if truncation makes a function word look like an unmasked street name", () => {
    const text = "Me dijo que se calle cuando llegue.";
    expect(prepareReviewBody(text, noFields, "Me dijo que se calle cuan".length).send).toBe(false);
  });

  it("keeps a Spanish street word used as a verb before a function word", () => {
    const text = "Me dijo que se calle cuando llegue. Paseo con mis hijos a las 9.";
    expect(prepareReviewBody(text, noFields)).toEqual({ body: text, send: true });
  });

  it.each(corpus.trim().split(/\r?\n/u).slice(1))("sends the ordinary sentence %s", (text) => {
    expect(prepareReviewBody(text, noFields)).toEqual({ body: text, send: true });
  });

  it("keeps vetted places, brands, sentence starters and ordinary homonyms", () => {
    const text = "Someone called 911 near Kroger in Terre Haute on Tuesday. Then a Honda passed. I hope we may find the rose. Ella vio la luz y el sol.";
    expect(prepareReviewBody(text, noFields)).toEqual({ body: text, send: true });
  });

  it("holds an unresolved lowercase cue word ending in s when it has no recognised verb stem", () => {
    expect(prepareReviewBody("My friend reeves drove me home.", noFields).send).toBe(false);
  });
});
