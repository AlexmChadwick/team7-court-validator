import { describe, expect, it } from "vitest";
import { RULE_CATALOG } from "../domain/catalog";
import { EVAL_CASES } from "../domain/eval-set";
import { SAMPLES } from "../domain/samples";
import { fictionalAnswers } from "./fictional-answers";
import { emptyPetition } from "../domain/petition";
import type { Incident, Petition } from "../domain/types";
import { emptyExtras, type FormAnswers, type FormExtras } from "./answers";
import {
  ANSWER_SECTION,
  RULE_ANSWER,
  UNPRINTED_RULE,
  UPLOAD_ONLY,
  checksAt,
  checksForFilling,
  checksForUpload,
  displayFor,
  placeCheck,
  toFixBySection,
  type PlacedCheck,
} from "./placement";

/** Rules the PDF checks raise in po0100-check.ts, outside the rule catalog. */
const FORM_FIT_RULES = [
  "court-name-overflow",
  "county-overflow",
  "petitioner-name-overflow",
  "respondent-name-overflow",
  "respondent-age-overflow",
  "sign-name-overflow",
  "offense-overflow",
  "amount-overflow",
  "incident-date-overflow",
  "incident-time-overflow",
];

/** Rules whose check id ends in an incident id (makeFlag's fourth argument in engine.ts, and fieldOverflowFlags). */
const PER_INCIDENT_RULES = [
  "vague-time",
  "partial-date",
  "invalid-date",
  "clock-time",
  "vague-place",
  "thin-place",
  "vague-acts",
  "generic-wording",
  "witnesses-blank",
  "self-not-listed",
  "incident-date-overflow",
  "incident-time-overflow",
];

/** Ten days ago, so the incident is neither old nor in the future whenever the tests run. */
const RECENT = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

function incident(patch: Partial<Incident> = {}): Incident {
  return {
    id: "inc-1",
    date: RECENT,
    timeOfDay: "around 9 p.m.",
    place: "the parking lot of my apartment building at 12 Elm Street, Bloomington",
    description:
      "He grabbed my arm, pushed me against my car, and said he would kill me if I called the police. My arm was bruised for a week.",
    peoplePresent: "Me and my neighbor",
    presence: "i-was-there",
    affidavit: false,
    ...patch,
  };
}

/** A petition with every answer the checks look for, so a test changes only what it is about. */
function answers(petition: Partial<Petition> = {}, extras: Partial<FormExtras> = {}): FormAnswers {
  return {
    petition: {
      ...emptyPetition(),
      petitionerName: "Jordan Ellis",
      respondentName: "Riley Morgan",
      respondentAge: "34",
      publicAddressComfort: "no",
      protectedPeopleCount: "0",
      relationship: "dating",
      grounds: ["domestic"],
      acts: ["threatened-harm", "caused-harm"],
      incidents: [incident()],
      relief: ["no-violence-me", "no-contact"],
      county: "Monroe",
      venuePetitionerLives: true,
      otherCase: "no",
      sameSchool: "no",
      knowledge: "personal",
      ...petition,
    },
    extras: { ...emptyExtras(), courtName: "Monroe Circuit Court", publicAddress: "PO Box 1", ...extras },
  };
}

function find(checks: PlacedCheck[], ruleId: string): PlacedCheck | undefined {
  return checks.find((check) => check.flag.ruleId === ruleId);
}

describe("every check has a place", () => {
  it("lists every rule in the catalog", () => {
    const missing = RULE_CATALOG.map((rule) => rule.ruleId).filter((id) => !(id in RULE_ANSWER));
    expect(missing).toEqual([]);
  });

  it("lists no rule that no longer exists", () => {
    const known = new Set([...RULE_CATALOG.map((rule) => rule.ruleId), ...FORM_FIT_RULES]);
    expect(Object.keys(RULE_ANSWER).filter((id) => !known.has(id))).toEqual([]);
  });

  it("puts a rule on one incident's answer only when its check names the incident", () => {
    const onIncident = Object.entries(RULE_ANSWER)
      .filter(([, answer]) => answer?.startsWith("incident."))
      .map(([ruleId]) => ruleId);
    expect(onIncident.sort()).toEqual([...PER_INCIDENT_RULES].sort());
  });

  it("refuses a rule it does not know, instead of dropping it", () => {
    expect(() => placeCheck({ id: "made-up-rule", ruleId: "made-up-rule" })).toThrow(/No place/);
  });

  it("gives every answer a section in the sidebar", () => {
    for (const answer of Object.values(RULE_ANSWER)) if (answer) expect(ANSWER_SECTION[answer]).toBeDefined();
  });
});

describe("how a check looks", () => {
  it("follows how much it matters", () => {
    expect(displayFor("likely-denial", "venue")).toBe("card");
    expect(displayFor("worth-checking", "venue")).toBe("line");
    expect(displayFor("info", "venue")).toBe("review");
  });

  it("keeps a general note off every answer", () => {
    expect(displayFor("likely-denial", null)).toBe("review");
  });
});

describe("a complete petition", () => {
  it("has nothing to fix under any answer", () => {
    const shown = checksForFilling(answers()).filter((check) => check.display !== "review");
    expect(shown.map((check) => check.flag.id)).toEqual([]);
  });
});

describe("checks land on the answer they are about", () => {
  it("a vague description sits under that incident's description, as a card", () => {
    const checks = checksForFilling(answers({ incidents: [incident(), incident({ id: "inc-2", description: "He was mean and scary." })] }));
    const vague = find(checks, "vague-acts");
    expect(vague).toMatchObject({ answer: "incident.description", incidentId: "inc-2", display: "card" });
    expect(checksAt(checks, "incident.description", "inc-2").map((c) => c.flag.ruleId)).toContain("vague-acts");
    expect(checksAt(checks, "incident.description", "inc-1").map((c) => c.flag.ruleId)).not.toContain("vague-acts");
  });

  it("a missing place sits under that incident's place", () => {
    const checks = checksForFilling(answers({ incidents: [incident({ place: "" })] }));
    expect(find(checks, "vague-place")).toMatchObject({ answer: "incident.place", incidentId: "inc-1", display: "card" });
  });

  it("no reason for the county sits under the county question, as a card", () => {
    const checks = checksForFilling(answers({ venuePetitionerLives: false }));
    expect(find(checks, "venue-not-met")).toMatchObject({ answer: "venue", display: "card" });
  });

  it("a blank name for the other person is one line under their name", () => {
    const checks = checksForFilling(answers({ respondentName: "" }));
    expect(find(checks, "respondent-name-missing")).toMatchObject({ answer: "respondentName", display: "line" });
  });

  it("the same name twice is under the other person's name", () => {
    const checks = checksForFilling(answers({ respondentName: "Jordan Ellis" }));
    expect(find(checks, "party-names-same")?.answer).toBe("respondentName");
  });

  it("no reason checked sits on the reasons question", () => {
    const checks = checksForFilling(answers({ grounds: [], acts: [] }));
    expect(find(checks, "no-ground")).toMatchObject({ answer: "grounds", display: "card" });
  });

  it("domestic violence with no family relationship sits on the relationship question", () => {
    const checks = checksForFilling(answers({ relationship: "not-family" }));
    expect(find(checks, "missing-family-relationship")).toMatchObject({ answer: "relationship", display: "card" });
  });

  it("a name too long for the form is a card under that name", () => {
    const checks = checksForFilling(answers({ petitionerName: "Jordan Ellis ".repeat(30).trim() }));
    expect(find(checks, "petitioner-name-overflow")).toMatchObject({ answer: "petitionerName", display: "card" });
  });
});

describe("characters the form can't print", () => {
  it("are flagged under the answer that has them, not the whole step", () => {
    const checks = checksForFilling(answers({ respondentName: "Riley Morgan 😀" }));
    const unprinted = checks.filter((check) => check.flag.ruleId === UNPRINTED_RULE);
    expect(unprinted.map((check) => check.answer)).toEqual(["respondentName"]);
    expect(unprinted[0]?.display).toBe("line");
  });

  it("name the incident when they are in an incident", () => {
    const checks = checksForFilling(answers({ incidents: [incident({ id: "inc-7", place: "Café → lot" })] }));
    const unprinted = checks.find((check) => check.flag.ruleId === UNPRINTED_RULE);
    expect(unprinted).toMatchObject({ answer: "incident.place", incidentId: "inc-7" });
  });
});

describe("checks the fill-out flow leaves out", () => {
  it("never shows checks about reading an uploaded file", () => {
    const checks = checksForFilling(answers({ formRecognized: false, readFieldNames: ["PetitionerName"] }));
    expect(checks.filter((check) => UPLOAD_ONLY.has(check.flag.ruleId))).toEqual([]);
  });

  it("doesn't ask for a date that is written by hand after printing", () => {
    expect(find(checksForFilling(answers()), "sign-and-date")).toBeUndefined();
  });

  it("still asks for the printed name when it is blank", () => {
    expect(find(checksForFilling(answers({}, { signName: " " })), "sign-and-date")?.answer).toBe("signName");
  });

  it("keeps general information off the answers and on Check and print", () => {
    const checks = checksForFilling(answers({ respondentAge: "16" }));
    expect(find(checks, "juvenile-respondent")?.display).toBe("review");
    expect(checksAt(checks, "respondentAge").map((c) => c.flag.ruleId)).not.toContain("juvenile-respondent");
  });
});

describe("the sidebar count", () => {
  it("counts what needs a look in each section, and not general notes", () => {
    const checks = checksForFilling(answers({ respondentName: "", incidents: [incident({ description: "He was mean." })] }));
    const counts = toFixBySection(checks);
    expect(counts.court).toBeGreaterThanOrEqual(1);
    expect(counts.happened).toBeGreaterThanOrEqual(1);
    const general = checks.filter((check) => check.display === "review").length;
    const shown = checks.length - general;
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(shown);
  });
});

describe("the repo's sample and test petitions", () => {
  const all: [string, FormAnswers][] = [
    ["fictional answers", fictionalAnswers()],
    ...SAMPLES.map((sample): [string, FormAnswers] => [`sample ${sample.id}`, { petition: sample.petition, extras: emptyExtras() }]),
    ...EVAL_CASES.map((c): [string, FormAnswers] => [`eval ${c.id}`, { petition: c.petition, extras: emptyExtras() }]),
  ];

  it.each(all)("%s: every check has a place, and incident checks name a real incident", (_name, form) => {
    const checks = checksForFilling(form);
    const ids = new Set(form.petition.incidents.map((i) => i.id));
    for (const check of checks) {
      if (check.answer?.startsWith("incident.")) expect(ids.has(check.incidentId ?? ""), check.flag.id).toBe(true);
      else expect(check.incidentId, check.flag.id).toBeUndefined();
    }
  });
});

describe("checks for an uploaded file", () => {
  it("keep the notes about reading the file, which the fill-out flow leaves out", () => {
    const { petition } = answers({ formRecognized: false });
    const checks = checksForUpload(petition);
    expect(checks.find((check) => check.flag.ruleId === "form-not-recognized")).toMatchObject({ answer: null, display: "review" });
  });
});
