import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { review } from "./engine";
import { findSlop, repeatedSentences } from "./slop";
import { hasSpecificAct } from "./text";

// QA-20261119-454 regressions.

const base = fictionalAnswers().petition;

function ids(description: string, override: Record<string, unknown> = {}) {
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
  return review(petition, { today: new Date("2026-12-03") }).map((flag) => flag.ruleId);
}
const kinds = (description: string) => findSlop(description, { hasAct: hasSpecificAct(description) }).map((hit) => hit.kind);

describe("finding 4: withheld notes are never asked to be filled in", () => {
  const act = "He shoved me into the wall.";
  it.each(["Name left out for safety", "Name intentionally omitted", "Withheld", "[nombre omitido por seguridad]", "Nombre omitido por seguridad", "(name private)", "(nombre confidencial)", "Name is not disclosed for safety"])(
    "%s",
    (marker) => {
      const found = ids(act, { peoplePresent: marker, presence: "i-was-there" });
      expect(found).not.toContain("self-not-listed");
      expect(kinds(`${act} ${marker}`)).not.toContain("template");
    },
  );
  it("real template blanks stay flagged", () => {
    expect(kinds(`${act} [insert name]`)).toContain("template");
    expect(kinds(`${act} [fill in name]`)).toContain("template");
  });
});

describe("finding 5: filler inside attributed speech is left alone; the filer's own filler is not", () => {
  it.each([
    "He pinned my wrists. He hissed that to be honest I deserved worse.",
    "He grabbed me by the hair. He muttered: to be honest nobody will believe you.",
    "He grabbed me by the hair. He muttered to be honest nobody will believe you.",
    "He grabbed me by the hair. He said there was no one here. To be honest, nobody will believe you, he spat.",
    "Me agarró del pelo. Me susurró que, to be honest, nadie me creería.",
    "Me agarró del pelo. Me advirtió que, para ser sincero, nadie me creería.",
  ])("%s", (line) => {
    expect(kinds(line)).not.toContain("filler");
  });
  it.each([
    "He grabbed me by the hair. To be honest, I could not see the door from where I stood.",
    "Me agarró del pelo. Es importante señalar que no podía ver la puerta.",
    "Me agarró del pelo. Cabe destacar que no podía ver la puerta.",
  ])("%s", (line) => {
    expect(kinds(line)).toContain("filler");
  });
});

describe("finding 10: repeated sentences", () => {
  const twice = (sentence: string) => repeatedSentences([`${sentence} ${sentence}`]).length > 0;
  it("ordinary sentences repeat even with a speech-like noun or verb", () => {
    expect(twice("El mensaje de error apareció de nuevo en mi pantalla.")).toBe(true);
    expect(twice("El reloj dice que son las cuatro de la tarde.")).toBe(true);
  });
  it("reported speech is skipped", () => {
    expect(twice("He hissed that no one would ever believe me.")).toBe(false);
    expect(twice("Me hubiera dicho que nadie me iba a creer nunca.")).toBe(false);
    expect(twice("Me mandó un mensaje que decía que me iba a matar.")).toBe(false);
    expect(twice("Él dice que nadie me va a creer nunca.")).toBe(false);
  });
});

describe("QA-459 field answers and template priority", () => {
  const act = "He shoved me into the wall.";
  const omissionPairs = [
    ["Name not provided for privacy", "Nombre no proporcionado por privacidad"],
    ["[withholding identity]", "[ocultando la identidad]"],
    ["Names omitted for safety", "Nombres omitidos por seguridad"],
    ["I prefer not to put their name down for safety", "Prefiero no poner su nombre por seguridad"],
    ["[name withheld for safety]", "[nombre omitido por seguridad]"],
  ];

  it.each(omissionPairs)("accepts %s / %s in People, Place, and the description", (...notes) => {
    for (const note of notes) {
      for (const fields of [
        { peoplePresent: note, place: note },
        { peoplePresent: "", description: `${act} ${note}.` },
      ]) {
        const result = ids(fields.description ?? act, { presence: "i-was-there", ...fields });
        expect(result.filter((id) => ["self-not-listed", "witnesses-blank", "thin-place", "vague-place", "generic-wording"].includes(id))).toEqual([]);
      }
    }
  });

  it.each([
    ["<insert name for safety officer>", "[inserte el nombre]"],
    ["<insert the address for safety officer>", "[rellene la dirección]"],
    ["[date]", "{insertar la fecha}"],
  ])("recognizes template blanks %s / %s in their fields", (...blanks) => {
    for (const blank of blanks) {
      expect(ids(act, { peoplePresent: blank })).toEqual(expect.arrayContaining(["witnesses-blank", "generic-wording"]));
      expect(ids(act, { place: blank })).toContain("vague-place");
      expect(ids(act, { date: blank })).toContain("vague-time");
      expect(kinds(`${act} ${blank}`)).toEqual(["template"]);
    }
  });

  it("asks about a truly empty People field after a positive disclosure", () => {
    expect(ids(`${act} Name disclosed.`, { peoplePresent: "" })).toContain("witnesses-blank");
  });

  it("accepts actual text alongside a placeholder without requesting full names", () => {
    const found = ids(act, { peoplePresent: "A neighbor [insert name]", place: "Home [insert city]" });
    expect(found).toContain("generic-wording");
    expect(found).not.toContain("witnesses-blank");
    expect(found).not.toContain("vague-place");
  });
});

describe("QA-459 attribution", () => {
  it.each([
    ["Sam hissed that to be honest I deserved worse.", "Adrián masculló que, en resumen, nadie me iba a creer."],
    ["Carlos murmured that, to be honest, nobody would believe me.", "Carlos murmuró que, para ser sincero, nadie me creería."],
    ["He whispered to be honest nobody would believe you.", "Susurró para ser sincero nadie te va a creer."],
    ["He said that, to be honest, nobody would believe me.", "Dijo que, to be honest, nadie me iba a creer."],
  ])("leaves attributed filler alone: %s / %s", (...lines) => {
    for (const line of lines) expect(kinds(line)).not.toContain("filler");
  });

  it.each([
    ["That being said, I was still worried.", "Dicho esto, todavía estaba preocupada."],
    ["To be honest I was worried because he noticed that my keys were missing.", "Para ser sincera, estaba preocupada porque notó que me faltaban las llaves."],
  ])("keeps the filer's own filler: %s / %s", (...lines) => {
    for (const line of lines) expect(kinds(line)).toContain("filler");
  });

  it.each([
    ["Carlos says that nobody will ever believe me.", "Carlos dice que nadie me va a creer nunca."],
    ["My ex says that nobody will ever believe me.", "Mi expareja dice que nadie me va a creer nunca."],
    ["He hissed nobody would ever believe me anyway.", "Masculló que nadie me iba a creer nunca."],
  ])("skips repeated attribution: %s / %s", (...lines) => {
    for (const line of lines) expect(repeatedSentences([`${line} ${line}`])).toEqual([]);
  });

  it.each([
    ["He moved that chair to the other side of the room.", "Movió esa silla al otro lado de la habitación."],
    ["The error message appeared on my screen again.", "El mensaje de error apareció de nuevo en mi pantalla."],
    ["The alarm clock says it is four in the morning.", "El reloj dice que son las cuatro de la mañana."],
  ])("keeps ordinary repeats: %s / %s", (...lines) => {
    for (const line of lines) expect(repeatedSentences([`${line} ${line}`])).toHaveLength(1);
  });
});
