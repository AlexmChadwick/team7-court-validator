import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { review } from "./engine";
import { findSlop, repeatedSentences } from "./slop";
import { classifyActs, hasSpecificAct } from "./text";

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

describe("finding 1: a concrete act next to a label gets no vague, thin or label card", () => {
  const pairs: [string, string][] = [
    ["He is abusive. He shut the car door on my fingers.", "Es abusivo. Me cerró la puerta del carro en los dedos y me golpeó."],
    ["He is abusive. He held my head under water until I could not breathe.", "Es abusivo. Me ahogó con una almohada hasta que no podía respirar."],
    ["He is abusive. He held a pillow over my face until I passed out.", "Es abusivo. Me ahogo con una almohada."],
    ["He is abusive. He bent my fingers backward until I cried.", "Es abusivo. Me casheteó frente a sus amigos."],
    ["He is abusive. He has yelled in my ear.", "Es abusivo. Me ha gritado al oído."],
    ["He is abusive. He yelled in my ear.", "Es abusivo. Me ha gritado al oido."],
    ["He is abusive. He swears at me.", "Es abusivo. Me insulta."],
    ["He is abusive. He rammed his car into mine outside the school.", "Es abusivo. Me gritará al oído si vuelvo."],
    ["He threatened me. He said I would never see my daughter again.", "Me amenazó. Me dijo que nunca iba a volver a ver a mi hija."],
  ];
  it.each(pairs)("%s / %s", (english, spanish) => {
    for (const line of [english, spanish]) {
      expect(hasSpecificAct(line), line).toBe(true);
      const found = ids(line);
      expect(found, line).not.toContain("vague-acts");
      expect(found, line).not.toContain("thin-acts");
      expect(kinds(line), line).not.toContain("label");
    }
  });

  it("a label-only threat nudges the same in both languages", () => {
    for (const line of ["He threatened me.", "Me amenazó.", "Me amenazo."]) {
      expect(hasSpecificAct(line), line).toBe(false);
      expect(classifyActs(line), line).toBe("vague");
    }
  });
});

describe("finding 2: idiom removal keeps literal acts", () => {
  it.each([
    "He is abusive. He drew a knife as I tried to leave.",
    "He is abusive. He stabbed me in the back. The wound needed stitches.",
    "Es abusivo. Tiró la basura hacia mí.",
    "Es abusivo. Tira la basura hacia mí.",
    "Es abusivo. golpea a ana con el puño cerrado.",
    "Es abusivo. GOLPEA A ANA CON EL PUÑO CERRADO.",
    "Es abusivo. Golpea a Ana con el puño cerrado.",
    "Es abusivo. Patea la silla hasta romperla.",
  ])("%s", (line) => {
    expect(hasSpecificAct(line)).toBe(true);
    expect(kinds(line)).not.toContain("label");
  });

  it("drawing a picture of a weapon and a later unrelated body part stay figurative", () => {
    expect(hasSpecificAct("He drew a picture of a knife in his notebook.")).toBe(false);
    expect(hasSpecificAct("He drew a knife in his notebook.")).toBe(false);
    expect(hasSpecificAct("He beat me at checkers last night, and my arm was sore from work.")).toBe(false);
    expect(hasSpecificAct("He pinched the dough with his fingers.")).toBe(false);
    expect(hasSpecificAct("He stabbed me in the back. Then we went home.")).toBe(false);
  });
});

describe("finding 3: neutral errands keep the label card, in both paths", () => {
  const lead = "He is abusive. This is a pattern of abuse. It happens all the time. ";
  const tail = " This has been my life for years and years and I cannot take it anymore at all.";
  it.each([
    "He hit the store for milk.",
    "He hit the brakes hard on the way to work.",
    "He followed the recipe and baked a cake.",
    "He called the grocery store to check the opening hours.",
    "He texted the electrician.",
    "He ran into me at the supermarket.",
    "He cut my grass as a favor.",
    "He cuts our grass as a favor.",
    "He opens my kitchen window for ventilation.",
    "He sent my sister a birthday card.",
    "He knocks on the front door to announce himself.",
    "He drove past the store to catch the bus.",
  ])("%s", (line) => {
    expect(hasSpecificAct(line)).toBe(false);
    expect(kinds(lead + line + tail)).toContain("label");
  });

  it("the same verbs aimed at a person still count", () => {
    for (const line of [
      "He texted me 40 times.",
      "He followed my car home.",
      "He called my mother and threatened her.",
      "He knocked me down.",
      "He drove by my house all night.",
      "Me llamó 40 veces.",
      "He took my paycheck and my ID.",
      "Avery stood across the street from my building for about an hour and took pictures of my window.",
      "Avery was waiting next to my car when I arrived for work.",
    ]) {
      expect(hasSpecificAct(line) || !kinds(`${lead}${line}${tail}`).includes("label"), line).toBe(true);
    }
  });
});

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
