import type { ActType, Ground, Relationship, ReliefId } from "../domain/types";
import {
  FORM_ROWS,
  animalFilled,
  caseFilled,
  filled,
  phoneFilled,
  signNameOf,
  type Animal,
  type FormAnswers,
} from "./answers";
import { PO0100_LAYOUT } from "./po0100-layout";

/** Field names for the paragraph 1 grounds. They match the names the upload reader already knows. */
export const GROUND_FIELD: Record<Ground, string> = {
  domestic: "GroundDomestic",
  "sex-offense": "GroundSexOffense",
  stalking: "GroundStalking",
  harassment: "GroundHarassment",
};

/** Paragraph 2.a lines. "not-family" has no line of its own; it uses the b, c, d lines below. */
export const RELATIONSHIP_FIELD: Partial<Record<Relationship, string>> = {
  spouse: "RelSpouse",
  "former-spouse": "RelFormerSpouse",
  "resided-intimate": "RelResided",
  "child-in-common": "RelChild",
  dating: "RelDating",
  sexual: "RelSexual",
  "blood-adoption": "RelBlood",
  marriage: "RelMarriage",
  guardian: "RelGuardian",
  ward: "RelWard",
  custodian: "RelCustodian",
  foster: "RelFoster",
  "minor-child-of": "RelMinorChild",
  "adopted-child": "RelAdopted",
};

export const NOT_FAMILY_FIELD = {
  stalking: "NotFamilyStalking",
  "sex-offense": "NotFamilySexOffense",
  harassment: "NotFamilyHarassment",
} as const;

export const ACT_FIELD: Record<ActType, string> = {
  "attempted-harm": "ActAttemptedHarm",
  "threatened-harm": "ActThreatenedHarm",
  "caused-harm": "ActCausedHarm",
  "fear-of-harm": "ActFear",
  "forced-sex": "ActForcedSex",
  stalking: "ActStalking",
  "sex-offense": "ActSexOffense",
  "animal-cruelty": "ActAnimal",
  "repeated-harassment": "ActHarassment",
};

export const RELIEF_FIELD: Record<ReliefId, string> = {
  "no-violence-me": "ReliefNoViolenceMe",
  "no-violence-family": "ReliefNoViolenceFamily",
  "no-tracking": "ReliefNoTracking",
  "no-contact": "ReliefNoContact",
  "stay-away-me": "ReliefStayAwayMe",
  "stay-away-family": "ReliefStayAwayFamily",
  indefinite: "ReliefIndefinite",
  evict: "ReliefEvict",
  "possession-home": "ReliefPossessionHome",
  "possession-vehicle": "ReliefPossessionVehicle",
  "possession-items": "ReliefPossessionItems",
  "protect-animal": "ReliefProtectAnimal",
  "exclusive-animal": "ReliefExclusiveAnimal",
  "other-safety": "ReliefOtherSafety",
  "parenting-arrangements": "ReliefParentingArrangements",
  "parenting-supervised": "ReliefParentingSupervised",
  "parenting-deny": "ReliefParentingDeny",
  "attorney-fees": "ReliefAttorneyFees",
  rent: "ReliefRent",
  mortgage: "ReliefMortgage",
  "child-support": "ReliefChildSupport",
  maintenance: "ReliefMaintenance",
  reimburse: "ReliefReimburse",
  "other-costs": "ReliefOtherCosts",
  "no-firearms": "ReliefNoFirearms",
  "surrender-weapons": "ReliefSurrenderWeapons",
  "phone-number": "ReliefPhoneNumber",
};

/** The base name of a line group: "Inc1WhatLine3" belongs to "Inc1What". */
export function groupOf(name: string): string {
  return name.replace(/Line\d+$/, "");
}

/** Text fields in each line group, in reading order. Most groups have one line. */
export const TEXT_GROUPS: ReadonlyMap<string, readonly string[]> = (() => {
  const groups = new Map<string, string[]>();
  for (const field of PO0100_LAYOUT) {
    if (field.kind !== "text") continue;
    const base = groupOf(field.name);
    groups.set(base, [...(groups.get(base) ?? []), field.name]);
  }
  return groups;
})();

export type ContinuedLabel = "4a" | "8a" | "9(a)" | "9(b)" | "9(c)";

export interface AttachmentSection {
  /** Which part of the form this continues, for example "Attachment 8a". */
  title: string;
  lines: string[];
}

export interface FormValues {
  /** Text for each line group, keyed by its base field name. Missing means blank. */
  text: Record<string, string>;
  /** Checked boxes. A box missing here is left unchecked. */
  checks: Set<string>;
  /** Rows that do not fit on the printed form. The filler adds them on attachment pages. */
  attachments: AttachmentSection[];
  /** Attachment labels whose "Continued on Attachment" line should be checked. */
  continued: Set<ContinuedLabel>;
}

/** Spaces only: the paper lines cannot hold line breaks or tabs. */
export function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function animalLines(animal: Animal): string[] {
  return [
    `Name: ${oneLine(animal.name)}`,
    `Age/Type: ${oneLine(animal.ageType)}`,
    `Size/Breed: ${oneLine(animal.sizeBreed)}`,
    `Color/Description: ${oneLine(animal.color)}`,
  ];
}

export function formValues(answers: FormAnswers): FormValues {
  const { petition, extras } = answers;
  const text: Record<string, string> = {};
  const checks = new Set<string>();
  const attachments: AttachmentSection[] = [];
  const continued = new Set<ContinuedLabel>();
  const put = (name: string, value: string) => {
    const line = oneLine(value);
    if (line) text[name] = line;
  };
  const tick = (name: string, on: boolean) => {
    if (on) checks.add(name);
  };
  const asked = (id: ReliefId) => petition.relief.includes(id);

  // Caption. The case number, division, room, and court number are left for the clerk.
  put("CourtName", extras.courtName);
  put("County", petition.county);
  put("PetitionerName", petition.petitionerName);
  put("RespondentName", petition.respondentName);

  // Paragraph 1
  for (const ground of petition.grounds) tick(GROUND_FIELD[ground], true);

  // Paragraph 2
  const relationField = RELATIONSHIP_FIELD[petition.relationship as Relationship];
  if (relationField) tick(relationField, true);
  if (petition.relationship === "blood-adoption") put("RelationshipDetail", petition.relationshipDetail);
  if (petition.relationship === "marriage") put("RelationshipDetailMarriage", petition.relationshipDetail);
  if (extras.lifetimeOffense) {
    tick("RelLifetimeOffense", true);
    put("OffenseCauseNumber", extras.offenseCauseNumber);
    put("OffenseCourt", extras.offenseCourt);
    put("OffenseState", extras.offenseState);
    put("OffenseConvictionDate", extras.offenseConvictionDate);
  }
  if (petition.relationship === "not-family" && extras.notFamilyLine) {
    tick(NOT_FAMILY_FIELD[extras.notFamilyLine], true);
  }

  // Paragraph 3
  put("RespondentAge", petition.respondentAge);

  // Paragraph 4
  if (petition.otherCase === "yes") {
    const rows = extras.cases.filter(caseFilled);
    rows.slice(0, FORM_ROWS.cases).forEach((row, index) => {
      put(`Case${index + 1}Name`, row.name);
      put(`Case${index + 1}Number`, row.number);
      put(`Case${index + 1}CountyState`, row.countyState);
    });
    const more = rows.slice(FORM_ROWS.cases);
    if (more.length > 0) {
      continued.add("4a");
      attachments.push({
        title: "Attachment 4a. More cases (paragraph 4)",
        lines: more.map(
          (row) => `Case Name: ${oneLine(row.name)}. Case Number: ${oneLine(row.number)}. County & State: ${oneLine(row.countyState)}.`,
        ),
      });
    }
  }
  if (petition.sameSchool === "yes") put("SchoolName", extras.schoolName);

  // Paragraph 5
  tick("VenueRespondent", petition.venueRespondentLives);
  tick("VenueAct", petition.venueActHappened);
  tick("VenuePetitioner", petition.venuePetitionerLives);

  // Paragraph 6
  put("PublicAddress", extras.publicAddress);
  put("PublicAddressLine2", extras.publicAddressLine2);

  // Paragraph 7
  for (const act of petition.acts) tick(ACT_FIELD[act], true);

  // Paragraph 8
  const incidents = petition.incidents.filter(
    (incident) => filled(incident.date) || filled(incident.timeOfDay) || filled(incident.place) || filled(incident.description) || filled(incident.peoplePresent),
  );
  incidents.slice(0, FORM_ROWS.incidents).forEach((incident, index) => {
    const n = index + 1;
    put(`Inc${n}Date`, incident.date);
    put(`Inc${n}Time`, incident.timeOfDay);
    put(`Inc${n}Place`, incident.place);
    put(`Inc${n}What`, incident.description);
    put(`Inc${n}People`, incident.peoplePresent);
  });
  incidents.slice(FORM_ROWS.incidents).forEach((incident, index) => {
    continued.add("8a");
    attachments.push({
      title: `Attachment 8a. Incident #${FORM_ROWS.incidents + index + 1} (paragraph 8)`,
      lines: [
        `Date of Incident: ${[oneLine(incident.date), oneLine(incident.timeOfDay)].filter(Boolean).join(", ")}`,
        `Place of Incident: ${oneLine(incident.place)}`,
        `Description of Incident: ${oneLine(incident.description)}`,
        `People who were present: ${oneLine(incident.peoplePresent)}`,
      ],
    });
  });

  // Paragraph 9. Writing under a request is printed only when that request is checked.
  for (const id of petition.relief) tick(RELIEF_FIELD[id], true);
  tick("ReliefPossession", asked("possession-home") || asked("possession-vehicle") || asked("possession-items"));
  if (asked("no-violence-family")) put("FamilyNames", extras.familyNames);
  if (asked("stay-away-me")) {
    put("StayAwayPlaceType", extras.stayAwayPlaceType);
    put("StayAwayAddress", extras.stayAwayAddress);
  }
  if (asked("stay-away-family")) put("FamilyPlaces", extras.familyPlaces);
  put("ResidenceOwners", extras.residenceOwners);
  if (asked("evict")) put("EvictAddress", extras.evictAddress);
  if (asked("possession-home")) put("PossessionHomeAddress", extras.possessionHomeAddress);
  if (asked("possession-vehicle")) put("Vehicle", extras.vehicle);
  if (asked("possession-items")) put("PersonalItems", extras.personalItems);
  for (const [id, prefix, list] of [
    ["protect-animal", "ProtectAnimal", extras.protectAnimals],
    ["exclusive-animal", "ExclusiveAnimal", extras.exclusiveAnimals],
  ] as const) {
    if (!asked(id)) continue;
    const animals = list.filter(animalFilled);
    animals.slice(0, FORM_ROWS.animals).forEach((animal, index) => {
      put(`${prefix}${index + 1}Name`, animal.name);
      put(`${prefix}${index + 1}AgeType`, animal.ageType);
      put(`${prefix}${index + 1}SizeBreed`, animal.sizeBreed);
      put(`${prefix}${index + 1}Color`, animal.color);
    });
    const more = animals.slice(FORM_ROWS.animals);
    if (more.length > 0) {
      continued.add("9(a)");
      attachments.push({
        title:
          id === "protect-animal"
            ? "Attachment 9(a). More animals the Respondent must not harm (paragraph 9)"
            : "Attachment 9(a). More animals for my exclusive possession (paragraph 9)",
        lines: more.flatMap((animal, index) => [`Animal ${FORM_ROWS.animals + index + 1}`, ...animalLines(animal)]),
      });
    }
  }
  if (asked("other-safety")) put("OtherSafety", extras.otherSafety);
  if (asked("reimburse")) {
    for (const [field, expense] of [
      ["ReimburseMedical", extras.medical],
      ["ReimburseCounseling", extras.counseling],
      ["ReimburseShelter", extras.shelter],
      ["ReimburseRepair", extras.repair],
    ] as const) {
      tick(field, expense.on);
      if (expense.on) put(`${field}Amount`, expense.amount);
    }
  }
  if (asked("other-costs")) put("OtherCostsAmount", extras.otherCostsAmount);
  if (asked("surrender-weapons")) {
    const weapons = extras.weapons.filter(filled);
    weapons.slice(0, FORM_ROWS.weapons).forEach((weapon, index) => put(`Weapon${index + 1}`, weapon));
    const more = weapons.slice(FORM_ROWS.weapons);
    if (more.length > 0) {
      continued.add("9(b)");
      attachments.push({ title: "Attachment 9(b). More firearms, ammunition, or deadly weapons (paragraph 9)", lines: more.map(oneLine) });
    }
  }
  if (asked("phone-number")) {
    const phones = extras.phones.filter(phoneFilled);
    phones.slice(0, FORM_ROWS.phones).forEach((phone, index) => {
      put(`Phone${index + 1}NumberUser`, phone.numberUser);
      put(`Phone${index + 1}Provider`, phone.provider);
      put(`Phone${index + 1}AccountHolder`, phone.accountHolder);
    });
    const more = phones.slice(FORM_ROWS.phones);
    if (more.length > 0) {
      continued.add("9(c)");
      attachments.push({
        title: "Attachment 9(c). More telephone numbers (paragraph 9)",
        lines: more.flatMap((phone) => [
          `Telephone Number and User: ${oneLine(phone.numberUser)}`,
          `Wireless Service Provider: ${oneLine(phone.provider)}`,
          `Current Account Holder: ${oneLine(phone.accountHolder)}`,
        ]),
      });
    }
  }

  // The perjury lines and the typed name. Signature and date stay blank for ink.
  tick("KnowledgePersonal", petition.knowledge === "personal" || petition.knowledge === "both");
  tick("KnowledgeBelief", petition.knowledge === "information-belief" || petition.knowledge === "both");
  put("SignName", signNameOf(answers));

  return { text, checks, attachments, continued };
}

/** The whole number the person typed for their own attached pages, or 0. */
export function ownPages(answers: FormAnswers): number {
  const value = Number.parseInt(answers.extras.ownPagesAttached.trim(), 10);
  return Number.isFinite(value) && value > 0 ? Math.min(value, 999) : 0;
}
