import { describe, expect, it } from "vitest";
import { review, ruleIds } from "./engine";
import { morganPetition } from "./samples";
import {
  classifyActs,
  classifyDate,
  classifyPlace,
  describesAct,
  hasFear,
  hasHarmWords,
  hasProtectedActivity,
  hasSecondhandCue,
  hasSpecificAct,
  hasTimeOfDay,
  parseIncidentDate,
} from "./text";
import type { Petition } from "./types";

const TODAY = new Date(2026, 9, 30, 12); // October 30, 2026

function basePetition(): Petition {
  return structuredClone(morganPetition);
}

describe("stress-test: varied date formats", () => {
  it.each([
    ["12 de octubre de 2026", "2026-10-12"],
    ["12 de octubre del 2026", "2026-10-12"],
    ["12 de octubre, 2026", "2026-10-12"],
    ["octubre 12, 2026", "2026-10-12"],
    ["15 de enero de 2026", "2026-01-15"],
    ["14 de febrero de 2026", "2026-02-14"],
    ["10 de abril 2026", "2026-04-10"],
    ["15 de mayo de 2026", "2026-05-15"],
    ["el 4 de julio de 2026", "2026-07-04"],
    ["20 de agosto de 2026", "2026-08-20"],
    ["10 de septiembre de 2026", "2026-09-10"],
    ["10 de setiembre de 2026", "2026-09-10"],
    ["25 de noviembre de 2025", "2025-11-25"],
    ["20 de diciembre 2025", "2025-12-20"],
  ])("parses Spanish date %s to %s and classifies as specific", (raw, expectedIso) => {
    const parsed = parseIncidentDate(raw);
    expect(parsed, `parseIncidentDate("${raw}")`).not.toBeNull();
    expect(parsed?.toISOString().slice(0, 10)).toBe(expectedIso);
    expect(classifyDate(raw)).toBe("specific");
  });

  it.each([
    ["Oct 14, 26", "2026-10-14"],
    ["October 14, 26", "2026-10-14"],
    ["14 Oct 26", "2026-10-14"],
    ["March 3, 26", "2026-03-03"],
    ["3 March 26", "2026-03-03"],
  ])("parses 2-digit year with month name %s to %s and classifies as specific", (raw, expectedIso) => {
    const parsed = parseIncidentDate(raw);
    expect(parsed, `parseIncidentDate("${raw}")`).not.toBeNull();
    expect(parsed?.toISOString().slice(0, 10)).toBe(expectedIso);
    expect(classifyDate(raw)).toBe("specific");
  });

  it.each([
    ["14th of October 2026", "2026-10-14"],
    ["October the 14th, 2026", "2026-10-14"],
    ["3rd of March 2026", "2026-03-03"],
    ["1st of May 2026", "2026-05-01"],
    ["2nd of April, 2026", "2026-04-02"],
  ])("parses ordinal date with connectors %s to %s", (raw, expectedIso) => {
    const parsed = parseIncidentDate(raw);
    expect(parsed, `parseIncidentDate("${raw}")`).not.toBeNull();
    expect(parsed?.toISOString().slice(0, 10)).toBe(expectedIso);
    expect(classifyDate(raw)).toBe("specific");
  });

  it.each([
    ["Monday, October 12, 2026", "2026-10-12"],
    ["Friday, 10/16/2026", "2026-10-16"],
    ["el lunes 12 de octubre de 2026", "2026-10-12"],
    ["On or about 10/14/2026", "2026-10-14"],
    ["Around October 14, 2026", "2026-10-14"],
    ["Approx. 10/14/2026", "2026-10-14"],
  ])("parses dates with day-of-week and approximate words %s", (raw, expectedIso) => {
    const parsed = parseIncidentDate(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.toISOString().slice(0, 10)).toBe(expectedIso);
    expect(classifyDate(raw)).toBe("specific");
  });

  it.each([
    "10/14",
    "10-14",
    "04/02",
    "4/2",
    "October 14",
    "Oct. 14",
    "14 de octubre",
    "12 de enero",
  ])("classifies month and day without year %s as partial date", (raw) => {
    expect(classifyDate(raw)).toBe("partial");
  });

  it.each([
    "ayer",
    "anoche",
    "antier",
    "la semana pasada",
    "el mes pasado",
    "hace unos dias",
    "hace unos días",
    "hace 2 semanas",
    "hace tres dias",
    "este fin de semana",
    "last summer",
    "this past spring",
    "last winter",
  ])("classifies relative date and season %s as partial date", (raw) => {
    expect(classifyDate(raw)).toBe("partial");
  });

  it.each([
    "no se",
    "no sé",
    "desconocido",
    "desconocida",
    "no me acuerdo",
    "no recuerdo",
    "no estoy segura",
    "no estoy seguro",
    "muchas veces",
    "varias veces",
    "varias ocasiones",
    "todos los dias",
    "todos los días",
    "todo el tiempo",
    "por meses",
    "por años",
  ])("classifies Spanish missing and frequency phrases %s as missing date", (raw) => {
    expect(classifyDate(raw)).toBe("missing");
  });

  it.each([
    "30 de febrero de 2026",
    "febrero 30, 2026",
    "31 de abril de 2026",
    "02/30/26",
  ])("classifies impossible calendar date %s as invalid", (raw) => {
    expect(classifyDate(raw)).toBe("invalid");
  });

  it("flags future date for Spanish date after today", () => {
    const p = basePetition();
    p.incidents[0] = { ...p.incidents[0], date: "12 de diciembre de 2026" };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).toContain("future-date");
  });

  it("flags old incidents when all dates in Spanish are older than 180 days", () => {
    const p = basePetition();
    p.incidents = p.incidents.map((inc) => ({ ...inc, date: "15 de enero de 2025" }));
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).toContain("old-incidents");
  });

  it("flags same-day incidents even when dates are formatted differently", () => {
    const p = basePetition();
    p.incidents[0] = { ...p.incidents[0], date: "10/14/2026" };
    p.incidents[1] = {
      ...p.incidents[1],
      date: "October 14, 2026",
      description: "He showed up again in the evening.",
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).toContain("same-day-incidents");
  });

  it("flags duplicate incidents when date formats differ but calendar day and text match", () => {
    const p = basePetition();
    p.incidents[0] = { ...p.incidents[0], date: "10/14/2026", description: "Pushed me against the wall." };
    p.incidents[1] = { ...p.incidents[1], date: "October 14, 2026", description: "Pushed me against the wall." };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).toContain("duplicate-incident");
  });
});

describe("stress-test: misspellings", () => {
  it.each([
    "He chocked me until I could not breathe.",
    "He stragled me on the kitchen floor.",
    "He threatend to kill me if I told anyone.",
    "He threatned me with a weapon.",
    "He grabed my arm and pulled me.",
    "He slaped my face twice.",
    "He punchd me in the ribs.",
    "He draged me out of the bedroom.",
    "He had a knif in his hand.",
    "He was weilding a wepon outside my door.",
  ])("recognizes misspelled physical harm act: %s", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).toBe("ok");
    expect(hasHarmWords(text)).toBe(true);
  });

  it.each([
    "He folowed me all the way to my car.",
    "He mesaged me 40 times after I blocked him.",
    "He was yeling and screeming at me.",
  ])("recognizes misspelled non-harm contact or verbal act: %s", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).toBe("ok");
  });

  it.each([
    "I was terified and could not sleep.",
    "It was a scarry situation and I was skared.",
    "I was frigtened for my safety.",
    "He made me feel intimadated.",
  ])("recognizes misspelled fear words: %s", (text) => {
    expect(hasFear(text)).toBe(true);
  });

  it("does not flag acts-not-described when an act contains common typos", () => {
    expect(describesAct("caused-harm", "He chocked me")).toBe(true);
    expect(describesAct("threatened-harm", "He threatend to kill me")).toBe(true);
    expect(describesAct("stalking", "He folowed me home")).toBe(true);
    const p = basePetition();
    p.acts = ["caused-harm", "threatened-harm", "stalking"];
    p.incidents[0] = {
      ...p.incidents[0],
      description: "He chocked me and threatend to kill me. Then he folowed me home.",
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("acts-not-described");
  });
});

describe("stress-test: Spanish and Spanish-English mixing", () => {
  it.each([
    "El me golpeó en la cara y me empujó contra la pared.",
    "He me pegó in the kitchen and amenazó con matarme.",
    "Me ahorcó con las dos manos y no me dejaba respirar.",
    "Me pateó en las piernas cuando estaba en el suelo.",
    "Me amenazó con un cuchillo y rompió mi teléfono.",
    "Me jaló el pelo y me escupió en la cara.",
  ])("recognizes bilingual physical harm acts: %s", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).toBe("ok");
    expect(hasHarmWords(text)).toBe(true);
  });

  it.each([
    "He was following me and me siguió hasta mi trabajo.",
    "Se presentó en mi casa sin permiso y vigiló afuera.",
    "Me mandó más de 50 mensajes y me llamó muchas veces.",
  ])("recognizes bilingual stalking and contact acts: %s", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).toBe("ok");
  });

  it.each([
    "Tenía mucho miedo y no podía dormir.",
    "Estaba muy asustada por lo que me dijo.",
    "Me sentí amenazada y con mucho temor.",
    "Estaba aterrorizada de que regresara.",
    "No me sentía segura en mi propia casa.",
    "Sentí pánico cuando lo vi afuera.",
    "Temía por mi vida y la de mis hijos.",
  ])("recognizes Spanish fear statements: %s", (text) => {
    expect(hasFear(text)).toBe(true);
  });

  it("does not raise dv-acts-unclear when DV incident is described in Spanish", () => {
    const p = basePetition();
    p.grounds = ["domestic"];
    p.acts = [];
    p.relationship = "spouse";
    p.incidents[0] = {
      ...p.incidents[0],
      description: "El me pegó y me empujó en la cocina y amenazó con matarme.",
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("dv-acts-unclear");
  });

  it("does not raise stalking-fear when fear is stated in Spanish", () => {
    const p = basePetition();
    p.grounds = ["stalking"];
    p.acts = ["stalking"];
    p.relationship = "not-family";
    p.incidents = [
      {
        ...p.incidents[0],
        description: "Me siguió desde el supermercado hasta mi casa y tenía mucho miedo.",
      },
      {
        ...p.incidents[1],
        description: "Se estacionó afuera de mi trabajo. No me sentía segura al salir.",
      },
    ];
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("stalking-fear");
  });

  it("flags vague-acts when Spanish text uses only vague conclusory phrasing", () => {
    expect(classifyActs("El era muy abusivo y violento conmigo todo el tiempo.")).toBe("vague");
  });

  it("does not treat violating an order as a sex offense", () => {
    const text = "Violó la orden al enviar mensajes después de la audiencia.";
    expect(describesAct("forced-sex", text)).toBe(false);
    expect(describesAct("sex-offense", text)).toBe(false);
    expect(hasHarmWords(text)).toBe(false);
  });

  it("still recognizes an explicit Spanish rape statement", () => {
    const text = "Me violó en el dormitorio.";
    expect(describesAct("forced-sex", text)).toBe(true);
    expect(describesAct("sex-offense", text)).toBe(true);
    expect(hasHarmWords(text)).toBe(true);
  });

  it.each([
    "mi casa",
    "su casa",
    "mi trabajo",
    "su trabajo",
    "el estacionamiento",
    "en la calle",
    "el apartamento",
  ])("classifies generic Spanish place %s as thin place", (place) => {
    expect(classifyPlace(place)).toBe("thin");
  });

  it.each([
    "en la tarde",
    "en la noche",
    "por la mañana",
    "al mediodía",
    "en la madrugada",
  ])("recognizes Spanish time of day: %s", (timeText) => {
    expect(hasTimeOfDay(timeText)).toBe(true);
  });
});

describe("stress-test: run-on text and multiple incidents in one paragraph", () => {
  it("does not flag protected activity when petitioner reports calling police in run-on text", () => {
    const text =
      "he grabbed my arm and pushed me against the wall then I ran to the bathroom and he broke the door and then I called the police";
    expect(hasProtectedActivity(text)).toBe(false);
  });

  it("flags protected activity when respondent calls police in run-on sentence after petitioner called", () => {
    const text =
      "I called the police because he broke my window and then later he called the police on me to intimidate me";
    expect(hasProtectedActivity(text)).toBe(true);
  });

  it("flags protected activity when respondent sues or files in Spanish in run-on narrative", () => {
    const text =
      "El me amenazó y luego me demandó en la corte y pidió la custodia de los niños";
    expect(hasProtectedActivity(text)).toBe(true);
  });

  it("properly evaluates multiple acts in a single incident paragraph", () => {
    const p = basePetition();
    p.acts = ["caused-harm", "threatened-harm", "stalking"];
    p.incidents[0] = {
      ...p.incidents[0],
      description:
        "On March 3 he slapped me and punched me in the eye then on March 15 he followed me to my job and threatened to kill me and he kept watching my house",
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("acts-not-described");
    expect(flags).not.toContain("vague-acts");
  });
});

describe("stress-test: witnesses described loosely", () => {
  it.each([
    "Me and my sister",
    "My mom and me",
    "Yo y mi hermana",
    "Mi mamá y yo",
    "Mi mama y yo",
    "Yo misma",
    "La peticionaria",
    "Just the two of us",
    "Both of us",
    "Just us",
    "The two of us",
    "Nosotros dos",
    "Solo yo",
  ])("does not flag self-not-listed when petitioner lists self loosely: %s", (witnessText) => {
    const p = basePetition();
    p.petitionerName = "Maria Elena Santos";
    p.incidents = [
      {
        ...p.incidents[0],
        presence: "i-was-there",
        peoplePresent: witnessText,
      },
    ];
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("self-not-listed");
  });

  it.each([
    "My mother told me he was parked outside watching the windows while I was at work.",
    "A coworker told me he showed up looking for me at the front desk.",
    "My daughter told me he knocked on the window late at night.",
    "My sister told me he came looking for me at home.",
    "I heard that he was trying to find out where I live.",
    "Mi vecina me dijo que él estuvo rondando la casa mientras yo no estaba.",
    "Alguien me dijo que me estaba siguiendo después del trabajo.",
    "Me enteré después de que fue a mi trabajo a preguntar por mí.",
    "No estuve presente cuando rompió la cerca.",
    "No vi lo que pasó pero mi vecina me llamó.",
  ])("flags secondhand-unsure when incident description contains loose secondhand cues without affidavit", (desc) => {
    expect(hasSecondhandCue(desc)).toBe(true);
    const p = basePetition();
    p.incidents[0] = {
      ...p.incidents[0],
      presence: "i-was-there",
      description: desc,
      affidavit: false,
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).toContain("secondhand-unsure");
  });

  it.each([
    "Me dijo que me iba a matar y me empujó contra la pared.",
    "Estaba muy asustada por lo que me dijo.",
    "The police were not there yet when he hit me again.",
    "My sister said stop, and he pushed me down the stairs.",
    "I didn't see him coming until he grabbed my wrist.",
    "I was walking to my car and I didn't see him behind me.",
    "No lo vi venir hasta que me empujó contra la puerta.",
    "Estaba oscuro y no lo vi hasta que me pegó.",
    "No lo vi.",
    "Yo no lo vi venir.",
    "My sister saw him hit me and called the police while I ran outside.",
    "My neighbor saw him push me from the porch.",
  ])("does not read a firsthand account as secondhand: %s", (desc) => {
    expect(hasSecondhandCue(desc)).toBe(false);
  });

  it.each(["María-Elena and my sister", "Maria Elena-Peña", "Peña and a neighbor"])(
    "matches hyphenated and accented petitioner names as whole tokens: %s",
    (witnessText) => {
      const p = basePetition();
      p.petitionerName = "María-Elena Peña";
      p.incidents = [{ ...p.incidents[0], presence: "i-was-there", peoplePresent: witnessText }];
      expect(ruleIds(review(p, { today: TODAY }))).not.toContain("self-not-listed");
    },
  );

  it("does not match a petitioner name inside a longer witness name", () => {
    const p = basePetition();
    p.petitionerName = "Ann Li";
    p.incidents = [{ ...p.incidents[0], presence: "i-was-there", peoplePresent: "Joanne Lin" }];
    expect(ruleIds(review(p, { today: TODAY }))).toContain("self-not-listed");
  });
});

describe("stress-test: party name matching with accents", () => {
  it("does not flag name-mismatch when names differ only by accent marks", () => {
    const p = basePetition();
    p.petitionerName = "María Elena Peña";
    p.formDetails = {
      signName: "Maria Elena Pena",
      signDate: "10/14/2026",
    };
    const flags = ruleIds(review(p, { today: TODAY }));
    expect(flags).not.toContain("name-mismatch");
  });
});

describe("stress-test: accented Spanish phrases", () => {
  it("reads accented and plain spellings the same way", () => {
    expect(classifyDate("No sé")).toBe("missing");
    expect(classifyPlace("por ahí")).toBe("missing");
    expect(classifyPlace("en algún lugar")).toBe("missing");
    const vague = "Él se portó mal conmigo muchas veces durante la semana pasada y no me gustó nada de eso";
    expect(classifyActs(vague)).toBe("vague");
    expect(classifyActs(vague.replace("portó", "porto"))).toBe("vague");
  });
});
