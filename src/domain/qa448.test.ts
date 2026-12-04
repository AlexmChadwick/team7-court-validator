import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { review } from "./engine";
import { findSlop, repeatedSentences } from "./slop";
import { hasSpecificAct } from "./text";

const base = fictionalAnswers().petition;

function run(description: string, override: Record<string, unknown> = {}) {
  const petition = structuredClone(base);
  petition.incidents = [
    {
      ...structuredClone(petition.incidents[0]),
      id: "i0",
      date: "March 3, 2026",
      place: "In the living room of our house",
      description,
      ...override,
    },
  ];
  return review(petition, { today: new Date("2026-12-03") });
}
const ids = (description: string, override: Record<string, unknown> = {}) => run(description, override).map((flag) => flag.ruleId);
const text = (description: string, override: Record<string, unknown> = {}) =>
  run(description, override)
    .map((flag) => `${flag.plainLanguage} ${flag.whatYouCanAdd} ${flag.question}`)
    .join(" ");

describe("QA-448: withheld details are a choice, not a blank", () => {
  const act = "He shoved me into the laundry room wall.";
  const own = base.petitionerName;
  it.each(["[name withheld for safety]", "[name withheld: location to be determined]", "[address withheld; describe here if safe]", "[withheld for safety]"])(
    "%s never asks to fill it in",
    (marker) => {
      for (const override of [
        { description: `${act} I did not include the details here: ${marker}`, peoplePresent: own, presence: "i-was-there" },
        { description: act, peoplePresent: `${own}; witness ${marker}`, presence: "i-was-there" },
        { description: act, peoplePresent: marker, presence: "i-was-there" },
        { description: act, place: marker, peoplePresent: own, presence: "i-was-there" },
      ]) {
        const found = ids(override.description, override);
        expect(found).not.toContain("generic-wording");
        expect(found).not.toContain("self-not-listed");
        expect(found).not.toContain("vague-place");
        const words = text(override.description, override);
        expect(words).not.toContain("Put in the real detail");
        expect(words).not.toContain("Write the full name of each person");
      }
    },
  );

  it("still flags a real template blank", () => {
    expect(ids(`${act} [insert name]`)).toContain("generic-wording");
  });
});

describe("QA-448: reported words without quotation marks are testimony", () => {
  it.each([
    "He pinned my wrists. He warned me that to be honest he would hurt me again.",
    "He pulled my braid hard. His exact words were to be honest you deserve worse.",
    "He slapped my wrist. He said to be honest he would do it again.",
  ])("%j gets no cut advice", (description) => {
    expect(findSlop(description, { hasAct: hasSpecificAct(description) })).toEqual([]);
    expect(ids(description)).not.toContain("generic-wording");
  });

  it("still flags the filer's own filler", () => {
    expect(ids("He grabbed my arm. Furthermore, I was still shaking when my sister arrived.")).toContain("generic-wording");
  });
});

describe("QA-448: speech cues for repeated sentences", () => {
  const twice = (sentence: string) => repeatedSentences([`${sentence} ${sentence}`]);
  it.each([
    "Me gritó que iba a esperarme después del turno de noche.",
    "Me grito que iba a esperarme después del turno de noche.",
    "Me mando un mensaje que decia que vendria por mi.",
    "Me dice que me va a esperar en la salida del trabajo.",
    "Yo dije que no saldría con él después de lo que pasó.",
    "He swore he would come to my office when I was alone.",
  ])("skips reported speech %j", (sentence) => {
    expect(twice(sentence)).toEqual([]);
  });
  it.each([
    "Un grito muy fuerte se oyó desde el patio de atrás.",
    "La forma del dadaísta dice poco sobre aquel cuadro verde.",
    "Los niños tiraron los platos al suelo en el salón.",
  ])("still reports a repeated non-speech sentence %j", (sentence) => {
    expect(twice(sentence)).toHaveLength(1);
  });
});
