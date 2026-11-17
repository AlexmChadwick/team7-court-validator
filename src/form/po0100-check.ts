import { review } from "../domain/engine";
import type { Flag, Petition, ReliefId } from "../domain/types";
import { FORM_ROWS, animalFilled, caseFilled, filled, phoneFilled, signNameOf, type FormAnswers, type OtherCase } from "./answers";
import { PO0100_LAYOUT } from "./po0100-layout";
import { findUnsupportedChars, measureHelveticaWidth } from "./po0100-metrics";
import { formValues, oneLine } from "./po0100-values";

const PADDING = 2;
const LAYOUT_BY_NAME = new Map(PO0100_LAYOUT.map((f) => [f.name, f]));
const fieldWidth = (name: string) => (LAYOUT_BY_NAME.get(name)?.w ?? 0) - PADDING * 2;

interface OverflowKind {
  ruleId: string;
  /** What the person typed, as a phrase that follows "The" or "Your". */
  noun: string;
  formSection: string;
  /** Where the form says this goes, for the explanation. */
  where: string;
}

const CAPTION = "Caption blanks on the official form PO-0100 have limited space and cannot be continued on an attached page.";
/** Rules that cover several fields, so each finding is named by its field. */
const SHARED_RULES = new Set(["offense-overflow", "amount-overflow"]);
const OVERFLOW_KINDS: Readonly<Record<string, OverflowKind>> = {
  CourtName: { ruleId: "court-name-overflow", noun: "court name", formSection: "County", where: CAPTION },
  County: { ruleId: "county-overflow", noun: "county", formSection: "County", where: CAPTION },
  PetitionerName: { ruleId: "petitioner-name-overflow", noun: "name", formSection: "People", where: CAPTION },
  RespondentName: { ruleId: "respondent-name-overflow", noun: "respondent's name", formSection: "People", where: CAPTION },
  RespondentAge: { ruleId: "respondent-age-overflow", noun: "respondent's age", formSection: "People", where: "The age blank in paragraph 3 of PO-0100 is short and cannot be continued on an attached page." },
  SignName: { ruleId: "sign-name-overflow", noun: "signature name", formSection: "Knowledge", where: "The signature block on the official form PO-0100 cannot be continued on an attached page." },
  OffenseCauseNumber: { ruleId: "offense-overflow", noun: "offense cause number", formSection: "Relationship", where: "The offense blanks in paragraph 2 are short and cannot be continued on an attached page." },
  OffenseCourt: { ruleId: "offense-overflow", noun: "offense court", formSection: "Relationship", where: "The offense blanks in paragraph 2 are short and cannot be continued on an attached page." },
  OffenseState: { ruleId: "offense-overflow", noun: "offense state", formSection: "Relationship", where: "The offense blanks in paragraph 2 are short and cannot be continued on an attached page." },
  OffenseConvictionDate: { ruleId: "offense-overflow", noun: "conviction date", formSection: "Relationship", where: "The offense blanks in paragraph 2 are short and cannot be continued on an attached page." },
  ReimburseMedicalAmount: { ruleId: "amount-overflow", noun: "medical expense amount", formSection: "Relief", where: "Amount blanks in paragraph 9 are short and cannot be continued on an attached page." },
  ReimburseCounselingAmount: { ruleId: "amount-overflow", noun: "counseling amount", formSection: "Relief", where: "Amount blanks in paragraph 9 are short and cannot be continued on an attached page." },
  ReimburseShelterAmount: { ruleId: "amount-overflow", noun: "shelter amount", formSection: "Relief", where: "Amount blanks in paragraph 9 are short and cannot be continued on an attached page." },
  ReimburseRepairAmount: { ruleId: "amount-overflow", noun: "repair amount", formSection: "Relief", where: "Amount blanks in paragraph 9 are short and cannot be continued on an attached page." },
  OtherCostsAmount: { ruleId: "amount-overflow", noun: "other costs amount", formSection: "Relief", where: "Amount blanks in paragraph 9 are short and cannot be continued on an attached page." },
};

function overflowFlag(kind: OverflowKind, suffix = "", noun = kind.noun, question?: string): Flag {
  const id = suffix ? `${kind.ruleId}:${suffix}` : kind.ruleId;
  return {
    id,
    ruleId: kind.ruleId,
    severity: "likely-denial",
    formSection: kind.formSection,
    title: `The ${noun} is too long to fit on the form`,
    plainLanguage: `The ${noun} you typed is too long to fit on the official form PO-0100, even in small 6 point print.`,
    indianaRule: kind.where,
    whatYouCanAdd: `Shorten the ${noun} so it fits on its line on the form, for example with an abbreviation or a middle initial.`,
    citations: [],
    question: question ?? `Can you shorten the ${noun} so it fits on the form?`,
  };
}

/**
 * Fields that never go to an attachment page. If the text is too wide for its line at the smallest
 * size, the PDF would clip it, so the person must shorten it before the download.
 */
export function fieldOverflowFlags(answers: FormAnswers): Flag[] {
  const flags: Flag[] = [];
  const text = formValues(answers).text;
  const tooWide = (base: string, value: string | undefined) =>
    Boolean(value) && measureHelveticaWidth(value, 6) > fieldWidth(base);
  for (const [base, kind] of Object.entries(OVERFLOW_KINDS)) {
    if (tooWide(base, text[base])) flags.push(overflowFlag(kind, SHARED_RULES.has(kind.ruleId) ? base : ""));
  }
  const counted = answers.petition.incidents.filter(
    (incident) => [incident.date, incident.timeOfDay, incident.place, incident.description, incident.peoplePresent].some(filled),
  );
  counted.slice(0, FORM_ROWS.incidents).forEach((incident, index) => {
    const n = index + 1;
    const label = `Incident ${n}`;
    const where = "The date and time blanks in paragraph 8 are short and cannot be continued on an attached page.";
    if (tooWide(`Inc${n}Date`, oneLine(incident.date))) {
      flags.push(overflowFlag({ ruleId: "incident-date-overflow", noun: "date", formSection: "Incidents", where }, incident.id, `date of ${label.toLowerCase()}`));
    }
    if (tooWide(`Inc${n}Time`, oneLine(incident.timeOfDay))) {
      flags.push(overflowFlag({ ruleId: "incident-time-overflow", noun: "time", formSection: "Incidents", where }, incident.id, `time of ${label.toLowerCase()}`));
    }
  });
  return flags;
}

const animalText = (list: FormAnswers["extras"]["protectAnimals"]) =>
  list.map((a) => `${a.name} ${a.ageType} ${a.sizeBreed} ${a.color}`).join(" ");

/** Every typed answer, grouped by the step it is asked on. The form font cannot print some characters. */
function typedTextByStep(answers: FormAnswers): { ruleId: string; formSection: string; text: string }[] {
  const { extras, petition } = answers;
  return [
    { ruleId: "unprinted-characters-court", formSection: "County", text: `${extras.courtName} ${petition.county}` },
    { ruleId: "unprinted-characters-people", formSection: "People", text: `${petition.petitionerName} ${petition.respondentName} ${petition.respondentAge}` },
    {
      ruleId: "unprinted-characters-relationship",
      formSection: "Relationship",
      text: `${petition.relationshipDetail} ${extras.offenseCauseNumber} ${extras.offenseCourt} ${extras.offenseState} ${extras.offenseConvictionDate}`,
    },
    {
      ruleId: "unprinted-characters-cases",
      formSection: "Other Cases",
      text: `${extras.schoolName} ${extras.cases.map((c) => `${c.name} ${c.number} ${c.countyState}`).join(" ")}`,
    },
    { ruleId: "unprinted-characters-address", formSection: "Public Address", text: `${extras.publicAddress} ${extras.publicAddressLine2}` },
    {
      ruleId: "unprinted-characters-incidents",
      formSection: "Incidents",
      text: petition.incidents.map((i) => `${i.date} ${i.timeOfDay} ${i.place} ${i.description} ${i.peoplePresent}`).join(" "),
    },
    {
      ruleId: "unprinted-characters-safety",
      formSection: "Relief",
      text: `${extras.familyNames} ${extras.stayAwayPlaceType} ${extras.stayAwayAddress} ${extras.familyPlaces} ${extras.otherSafety}`,
    },
    {
      ruleId: "unprinted-characters-home",
      formSection: "Relief",
      text: [extras.residenceOwners, extras.evictAddress, extras.possessionHomeAddress, extras.vehicle, extras.personalItems, animalText(extras.protectAnimals), animalText(extras.exclusiveAnimals)].join(" "),
    },
    {
      ruleId: "unprinted-characters-hearing",
      formSection: "Relief",
      text: [
        ...extras.weapons,
        ...extras.phones.map((p) => `${p.numberUser} ${p.provider} ${p.accountHolder}`),
        extras.medical.amount,
        extras.counseling.amount,
        extras.shelter.amount,
        extras.repair.amount,
        extras.otherCostsAmount,
      ].join(" "),
    },
    { ruleId: "unprinted-characters-sign", formSection: "Knowledge", text: signNameOf(answers) },
  ];
}

/** Warns on the step when text has letters the PDF font cannot print. They would come out as "?". */
export function unprintedCharacterFlags(answers: FormAnswers): Flag[] {
  const flags: Flag[] = [];
  for (const { ruleId, formSection, text } of typedTextByStep(answers)) {
    const chars = findUnsupportedChars(text);
    if (chars.length === 0) continue;
    const list = chars.join(" ");
    flags.push({
      id: ruleId,
      ruleId,
      severity: "worth-checking",
      formSection,
      title: `These characters will not print on the PDF: ${list}`,
      plainLanguage: `The PDF font cannot print ${list}. Each one will show as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters, or write them in by hand with a pen after you print the form.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }
  return flags;
}

/** One line per other case, the way paragraph 4 reads across a row. */
export function caseNote(rows: readonly OtherCase[]): string {
  return rows
    .filter(caseFilled)
    .map((row) => [row.name, row.number, row.countyState].map(oneLine).filter(Boolean).join(", "))
    .join("; ");
}

export function weaponsNote(items: readonly string[]): string {
  return items.map(oneLine).filter(Boolean).join("; ");
}

/**
 * The Petition the existing checks read, built from what the filled form will say. Paper-only
 * answers become the form details the checks already know from uploaded files.
 */
export function checkedPetition(answers: FormAnswers): Petition {
  const petition = structuredClone(answers.petition);
  const { extras } = answers;
  const asked = (id: ReliefId) => petition.relief.includes(id);
  const detail = (id: ReliefId, text: string) => (asked(id) ? oneLine(text) : "");
  if (petition.otherCase === "yes") petition.otherCaseNote = caseNote(extras.cases);
  petition.indefiniteOrderReady =
    extras.lifetimeOffense &&
    [extras.offenseCauseNumber, extras.offenseCourt, extras.offenseState, extras.offenseConvictionDate].every(filled);
  const firstAnimal = (list: FormAnswers["extras"]["protectAnimals"]) => list.find(animalFilled)?.name ?? "";
  petition.formDetails = {
    courtName: oneLine(extras.courtName),
    // The date is written by hand when the form is signed, so the PDF leaves it blank.
    signDate: "",
    signName: oneLine(signNameOf(answers)),
    reliefDetails: {
      "no-violence-family": detail("no-violence-family", extras.familyNames),
      "stay-away-family": detail("stay-away-family", extras.familyPlaces),
      "possession-vehicle": detail("possession-vehicle", extras.vehicle),
      "possession-items": detail("possession-items", extras.personalItems),
      "protect-animal": detail("protect-animal", firstAnimal(extras.protectAnimals)),
      "exclusive-animal": detail("exclusive-animal", firstAnimal(extras.exclusiveAnimals)),
      "other-safety": detail("other-safety", extras.otherSafety),
      "surrender-weapons": detail("surrender-weapons", weaponsNote(extras.weapons)),
      "phone-number": detail("phone-number", extras.phones.find(phoneFilled)?.numberUser ?? ""),
    },
  };
  return petition;
}

/** Every existing rule check, run on the answers. */
export function checkAnswers(answers: FormAnswers): Flag[] {
  return [
    ...review(checkedPetition(answers)),
    ...fieldOverflowFlags(answers),
    ...unprintedCharacterFlags(answers),
  ];
}
