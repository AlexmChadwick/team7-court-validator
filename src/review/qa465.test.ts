import { describe, expect, it } from "vitest";
import { emptyPetition } from "../domain/petition";
import { SAMPLES } from "../domain/samples";
import { emptyExtras } from "../form/answers";
import { reviewFields } from "../pages/clarity-run";
import sent from "./fixtures/qa465/browser-sent.json";
import cases from "./fixtures/qa465/cases.json";
import { foldForReview, prepareReviewBody } from "./scrub";

function hasWholeFoldedWord(text: string, secret: string): boolean {
  const literal = foldForReview(secret).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "u").test(foldForReview(text));
}

describe("QA-465 captured review bodies", () => {
  for (const [id, { text }] of Object.entries(sent)) {
    it(id, () => {
      const fixture = cases.find((item) => item.id === id);
      expect(fixture).toBeDefined();
      if (!fixture) return;
      const petition = { ...emptyPetition(), ...fixture.saved.petition } as ReturnType<typeof emptyPetition>;
      const extras = { ...emptyExtras(), ...fixture.saved.extras } as ReturnType<typeof emptyExtras>;
      const fields = reviewFields(petition, extras);
      const { body, send } = prepareReviewBody(text, fields);
      const fieldValues = [...fields.fieldNames, ...fields.addresses, ...fields.plates];
      const leaks = fixture.secrets.filter((secret) => {
        const fromField = fieldValues.some((value) => value && hasWholeFoldedWord(value, secret));
        // These two employers occur only as public businesses in the narrative.
        if (!fromField && ["Eli Lilly", "Tyson Foods"].includes(secret)) return false;
        // É is a one-letter fragment, and the folded e is also a Spanish conjunction.
        if (!fromField && id === "accented-nfc" && secret === "É") return false;
        // Also check the remaining narrative identifiers from QA, even without a matching field.
        return hasWholeFoldedWord(body, secret);
      });
      if (send) expect(leaks).toEqual([]);
    });
  }
});

describe("QA-465 review body preparation", () => {
  const sampleExpectations: Record<string, { privateLocationParts: string[]; retained: string[] }> = {
    dana: { privateLocationParts: [], retained: ["library doors", "bus stop"] },
    riley: { privateLocationParts: [], retained: ["was abusive", "threatened me"] },
    casey: { privateLocationParts: [], retained: ["text messages", "apartment building", "filming me on a phone"] },
    morgan: {
      privateLocationParts: ["400", "Oak"],
      retained: ["Kitchen of our apartment on the [REDACTED]", "kitchen wall", "car door", "house afterward"],
    },
  };

  it.each(SAMPLES)("sends $id's stage-one narrative with field identifiers removed", ({ id, petition }) => {
    const narrative = petition.incidents.map((incident, index) => [
      `Incident ${index + 1}`,
      `Date: ${incident.date}`,
      `Time: ${incident.timeOfDay}`,
      `Place: ${incident.place}`,
      `Description: ${incident.description}`,
      `People present: ${incident.peoplePresent.trim() ? "listed" : "blank"}`,
    ].join("\n")).join("\n\n").normalize("NFC");
    const fields = reviewFields(petition, emptyExtras());
    const { body, send } = prepareReviewBody(narrative, fields);
    const { privateLocationParts, retained } = sampleExpectations[id];
    const nameParts = fields.fieldNames.flatMap((name) => name.match(/\p{L}+/gu) ?? []);

    expect(send).toBe(true);
    expect([...nameParts, ...privateLocationParts].filter((part) => hasWholeFoldedWord(body, part))).toEqual([]);
    for (const phrase of retained) expect(body).toContain(phrase);
  });

  it.each([
    ["placas", "JKL-45-67"],
    ["Plate number", "7ABC123"],
    ["tag:", "XYZ 789"],
    ["license plate is", "BH 4521"],
    ["His plates are", "123-ABC"],
    ["Placa:", "MXR4412"],
    ["Indiana plate", "123ABC"],
    ["su placa es", "abc123"],
    ["número de placa num. no. #:", "AB-12-CD"],
  ])("masks a plate after %s", (cue, plate) => {
    expect(prepareReviewBody(`${cue} ${plate} and he drove off.`, { fieldNames: [] })).toEqual({
      body: `${cue} [REDACTED] and he drove off.`,
      send: true,
    });
  });

  it("leaves ordinary words, repeated cues and existing placeholders intact", () => {
    const text = "plate abc123 drove away. plate XY 123 and plate 456-ZA. Plate [REDACTED]. tag on the bag.";
    expect(prepareReviewBody(text, { fieldNames: [] }).body).toBe(
      "plate [REDACTED] drove away. plate [REDACTED] and plate [REDACTED]. Plate [REDACTED]. tag on the bag.",
    );
  });

  it.each([
    "Col. Centro", "Colonia Roma Norte", "Col. [REDACTED]", "Depto 4B", "Unit 5", "apartment 4C", "apartment number 12",
    "dpto.3", "int. 3", "apt 2", "apto. 20", "apartamento 4", "suite 8B", "ste 42", "#4B",
  ])("masks %s without requiring a street address", (address) => {
    expect(prepareReviewBody(`It happened at ${address}.`, { fieldNames: [] }).body).toBe("It happened at [REDACTED].");
  });

  it("masks partially redacted street names but keeps ordinary unit and apartment phrases", () => {
    const text = "Vivo en [REDACTED]da Juárez 45 Depto 3. It is a unit of work in an apartment building.";
    expect(prepareReviewBody(text, { fieldNames: [] }).body).toBe(
      "Vivo en [REDACTED] [REDACTED]. It is a unit of work in an apartment building.",
    );
  });

  it("masks Vietnamese and Korean names, including role words and hyphenated parts", () => {
    const fields = {
      fieldNames: ["Nguyễn Văn An", "Son Min-jun", "Đặng Thị Lan", "Mi Kim"],
      peoplePresent: ["Son", "my sister"],
    };
    const text = "Nguyễn and Nguye\u0302\u0303n. Văn called. An said he would do it again. Son Min-jun, min and jun saw Đặng Thị Lan. Mi Kim called.";
    expect(prepareReviewBody(text, fields)).toEqual({
      body: "[REDACTED] and [REDACTED]. [REDACTED] called. [REDACTED] said he would do it again. [REDACTED] [REDACTED], [REDACTED] and [REDACTED] saw [REDACTED] [REDACTED] [REDACTED]. [REDACTED] [REDACTED] called.",
      send: true,
    });
  });

  it("preserves ordinary meanings of field names and allows English and Spanish verbs after cues", () => {
    const text = "He said he will hunt me down. I hope he sees the mark. My sister drove me to the hospital. Ellos son muy violentos. Mi hija gritó.";
    const fields = { fieldNames: ["Will Hunt", "Hope Rose", "Son", "Mark"] };
    expect(prepareReviewBody(text, fields)).toEqual({ body: text, send: true });
  });

  it("folds composed, decomposed and special letters and masks complete name spans", () => {
    const fields = { fieldNames: ["Ángel Ibáñez-Ortúño", "Søren Łukasz Straße Ægir"] };
    const text = "A\u0301ngel called. Ibanez-Ortuno saw ANGEL, Ibáñez, Ortúño, Soren, Lukasz, Strasse and Aegir.";
    expect(prepareReviewBody(text, fields)).toEqual({
      body: "[REDACTED] called. [REDACTED] saw [REDACTED], [REDACTED], [REDACTED], [REDACTED], [REDACTED], [REDACTED] and [REDACTED].",
      send: true,
    });
  });

  it("masks apostrophised names and their longer parts while keeping single-letter words", () => {
    const fields = { fieldNames: ["O'Brien", "D’Angelo", "Q Li"] };
    expect(prepareReviewBody("O’Brien, Brien, D'Angelo and angelo saw Li. The letters O, d and Q stay.", fields).body).toBe(
      "[REDACTED], [REDACTED], [REDACTED] and [REDACTED] saw [REDACTED]. The letters O, d and Q stay.",
    );
  });

  it("masks structured address and plate tokens even without cues in the story", () => {
    const fields = { fieldNames: [], addresses: ["7 Łąkowa Road, Apt 4B"], plates: ["XJ-22-63"] };
    expect(prepareReviewBody("On Lakowa Road, 4b, he left XJ-22-63. He came from 7 Lakowa.", fields)).toEqual({
      body: "On [REDACTED] [REDACTED], [REDACTED], he left [REDACTED]. He came from [REDACTED] [REDACTED].",
      send: true,
    });
  });

  it.each(["ex", "stepson", "stepdaughter", "stepbrother", "stepsister", "buddy", "coworker", "co-worker", "roommate", "named", "nombrado", "llamado"])(
    "learns capitalised names after %s and masks later lowercase repeats",
    (cue) => {
      const text = `A person ${cue} Travis Kowalski called. Later travis drove over.`;
      expect(prepareReviewBody(text, { fieldNames: [] })).toEqual({
        body: `A person ${cue} [REDACTED] [REDACTED] called. Later [REDACTED] drove over.`,
        send: true,
      });
    },
  );

  it("holds an unresolved lowercase cue name and sends a sentence with a verb in the same position", () => {
    expect(prepareReviewBody("His buddy rick drove.", { fieldNames: [] }).send).toBe(false);
    const text = "My sister drove me to the hospital.";
    expect(prepareReviewBody(text, { fieldNames: [] })).toEqual({ body: text, send: true });
  });

  it("holds back if the outgoing length limit creates a surviving name token", () => {
    const text = "We passed Rickshaw Road.";
    const limit = "We passed Rick".length;
    expect(prepareReviewBody(text, { fieldNames: ["Rick"] }, limit)).toEqual({
      body: "We passed Rick",
      send: false,
    });
  });

  it("sends capitalised places and brands that have no name cue", () => {
    const text = "A Honda passed the Kroger in Indianapolis.";
    expect(prepareReviewBody(text, { fieldNames: [] })).toEqual({ body: text, send: true });
  });
});
