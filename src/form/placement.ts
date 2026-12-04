import { review } from "../domain/engine";
import type { Flag, Petition, Severity } from "../domain/types";
import { signNameOf, type FormAnswers } from "./answers";
import { checkedPetition, fieldOverflowFlags } from "./po0100-check";
import { findUnsupportedChars } from "./po0100-metrics";

/**
 * Where each check is shown in the fill-out flow, and how.
 *
 * Every check is tied to the answer it is about, so it can sit right under that answer instead of in a list at the
 * end. A check about one incident also carries that incident's id. A few general notes are tied to no answer and
 * appear only on the Check and print screen.
 *
 * How a check looks follows how much it matters (see CheckCard, CheckNote in src/app/ui/Check.tsx):
 *  - "card": a reason the court lists for denying a petition, or text the PDF cannot print in full. A red card.
 *  - "line": worth a second look. One quiet line.
 *  - "review": general information. Never next to an answer; it is listed on Check and print.
 */

/** The answers of the fill-out flow that a check can point to. Incident answers also need an incident id. */
export type AnswerId =
  | "courtName"
  | "county"
  | "venue"
  | "petitionerName"
  | "respondentName"
  | "respondentAge"
  | "publicAddress"
  | "otherCases"
  | "school"
  | "grounds"
  | "acts"
  | "relationship"
  | "relationshipDetail"
  | "offense"
  | "incidents"
  | "incident.date"
  | "incident.time"
  | "incident.place"
  | "incident.description"
  | "incident.people"
  | "knowledge"
  | "relief"
  | "reliefDetails"
  | "protectedPeople"
  | "signName";

/** The sections of the fill-out flow, as the sidebar lists them. */
export type SectionId = "court" | "why" | "how" | "happened" | "asking" | "print";

export const ANSWER_SECTION: Readonly<Record<AnswerId, SectionId>> = {
  courtName: "court",
  county: "court",
  venue: "court",
  petitionerName: "court",
  respondentName: "court",
  respondentAge: "court",
  publicAddress: "court",
  otherCases: "court",
  school: "court",
  grounds: "why",
  acts: "why",
  relationship: "how",
  relationshipDetail: "how",
  offense: "how",
  incidents: "happened",
  "incident.date": "happened",
  "incident.time": "happened",
  "incident.place": "happened",
  "incident.description": "happened",
  "incident.people": "happened",
  knowledge: "happened",
  relief: "asking",
  reliefDetails: "asking",
  protectedPeople: "asking",
  signName: "print",
};

/**
 * The answer each check is about. Every rule the engine or the form checks can raise is listed, so a new rule
 * fails the tests until it is placed. null: a general note tied to no answer.
 */
export const RULE_ANSWER: Readonly<Record<string, AnswerId | null>> = {
  // Why you're asking
  "no-ground": "grounds",
  "paragraph1-unchecked": "grounds",
  "harassment-no-ex-parte": "grounds",
  "sex-offense-no-charges-required": "grounds",
  "acts-unchecked": "acts",
  "family-acts-nonfamily": "acts",
  "dv-acts-unclear": "acts",
  "facts-dictate": "acts",
  // How you know them
  "missing-family-relationship": "relationship",
  "relationship-skipped": "relationship",
  "relationship-other-ground": "relationship",
  "relationship-detail": "relationshipDetail",
  "indefinite-order": "offense",
  "offense-overflow": "offense",
  // What happened, across incidents
  "no-incident-facts": "incidents",
  "stalking-under-two": "incidents",
  "stalking-fear": "incidents",
  "harassment-not-repeated": "incidents",
  "protected-activity": "incidents",
  "thin-acts": "incidents",
  "repeated-text": "incidents",
  "acts-not-described": "incidents",
  "duplicate-incident": "incidents",
  "same-day-incidents": "incidents",
  "old-incidents": "incidents",
  "future-date": "incidents",
  // What happened, one incident (the check's id ends in the incident's id)
  "vague-time": "incident.date",
  "partial-date": "incident.date",
  "invalid-date": "incident.date",
  "incident-date-overflow": "incident.date",
  "clock-time": "incident.time",
  "incident-time-overflow": "incident.time",
  "vague-place": "incident.place",
  "thin-place": "incident.place",
  "vague-acts": "incident.description",
  "generic-wording": "incident.description",
  "witnesses-blank": "incident.people",
  "self-not-listed": "incident.people",
  // How you know what happened
  "secondhand-no-affidavit": "knowledge",
  "secondhand-unsure": "knowledge",
  "witness-must-attend": "knowledge",
  // Court and names
  "court-county": "courtName",
  "court-name-overflow": "courtName",
  "name-the-county": "county",
  "county-overflow": "county",
  "venue-not-met": "venue",
  "venue-unsure": "venue",
  "petitioner-name-missing": "petitionerName",
  "petitioner-name-overflow": "petitionerName",
  "respondent-name-missing": "respondentName",
  "respondent-name-overflow": "respondentName",
  "correct-legal-name": "respondentName",
  "party-names-same": "respondentName",
  "age-missing": "respondentAge",
  "age-unclear": "respondentAge",
  "juvenile-respondent": "respondentAge",
  "respondent-age-overflow": "respondentAge",
  "public-address-skipped": "publicAddress",
  "public-address": "publicAddress",
  "related-case-missing": "otherCases",
  "related-case-listed": "otherCases",
  "school-notice": "school",
  // What you're asking for
  "relief-none": "relief",
  "relief-children-mismatch": "relief",
  "ex-parte-not-automatic": "relief",
  "hearing-only-relief": "relief",
  "prompt-hearing-relief": "relief",
  "relief-detail-blank": "reliefDetails",
  "relief-detail-unchecked": "reliefDetails",
  "amount-overflow": "reliefDetails",
  "household-members": "protectedPeople",
  "too-many-protected": "protectedPeople",
  // Sign
  "sign-and-date": "signName",
  "name-mismatch": "signName",
  "sign-name-overflow": "signName",
  // Filing: a note for the day you file, not about one answer
  "confidential-form": null,
  // About reading an uploaded file. Never raised by the fill-out flow (see UPLOAD_ONLY).
  "form-not-recognized": null,
  "field-not-read": null,
};

/** Checks about reading an uploaded file. The fill-out flow has no file, so it never shows them. */
export const UPLOAD_ONLY: ReadonlySet<string> = new Set(["form-not-recognized", "field-not-read"]);

/** Checks raised for one field of several that share a rule; the id ends in the form field's name, not an incident. */
const FIELD_SUFFIX_RULES = new Set(["offense-overflow", "amount-overflow"]);

/** Typed text the PDF font cannot print. Raised per answer here; see unprintedCheckFlags. */
export const UNPRINTED_RULE = "unprinted-characters";

export type CheckDisplay = "card" | "line" | "review";

export interface PlacedCheck {
  flag: Flag;
  /** null: a general note, shown only on Check and print. */
  answer: AnswerId | null;
  /** Set when the check is about one incident. */
  incidentId?: string;
  display: CheckDisplay;
}

function suffixOf(id: string): string {
  const at = id.indexOf(":");
  return at === -1 ? "" : id.slice(at + 1);
}

/** Where a check goes. Throws for a rule that has no place, so it cannot be missed in tests. */
export function placeCheck(flag: Pick<Flag, "id" | "ruleId">): { answer: AnswerId | null; incidentId?: string } {
  if (flag.ruleId === UNPRINTED_RULE) {
    const [answer, incidentId] = suffixOf(flag.id).split(":") as [AnswerId, string | undefined];
    return incidentId ? { answer, incidentId } : { answer };
  }
  if (!(flag.ruleId in RULE_ANSWER)) throw new Error(`No place for check "${flag.ruleId}"`);
  const answer = RULE_ANSWER[flag.ruleId];
  const suffix = suffixOf(flag.id);
  if (answer?.startsWith("incident.") && suffix && !FIELD_SUFFIX_RULES.has(flag.ruleId)) return { answer, incidentId: suffix };
  return { answer };
}

export function displayFor(severity: Severity, answer: AnswerId | null): CheckDisplay {
  if (answer === null || severity === "info") return "review";
  return severity === "likely-denial" ? "card" : "line";
}

/** Each typed answer the PDF prints, with the text to test for characters its font cannot print. */
function printedText(answers: FormAnswers): { answer: AnswerId; incidentId?: string; text: string }[] {
  const { petition, extras } = answers;
  const animals = (list: FormAnswers["extras"]["protectAnimals"]) => list.map((a) => `${a.name} ${a.ageType} ${a.sizeBreed} ${a.color}`).join(" ");
  return [
    { answer: "courtName", text: extras.courtName },
    { answer: "county", text: petition.county },
    { answer: "petitionerName", text: petition.petitionerName },
    { answer: "respondentName", text: petition.respondentName },
    { answer: "respondentAge", text: petition.respondentAge },
    { answer: "relationshipDetail", text: petition.relationshipDetail },
    { answer: "offense", text: [extras.offenseCauseNumber, extras.offenseCourt, extras.offenseState, extras.offenseConvictionDate].join(" ") },
    { answer: "otherCases", text: extras.cases.map((c) => `${c.name} ${c.number} ${c.countyState}`).join(" ") },
    { answer: "school", text: extras.schoolName },
    { answer: "publicAddress", text: `${extras.publicAddress} ${extras.publicAddressLine2}` },
    ...petition.incidents.flatMap((incident) => [
      { answer: "incident.date" as const, incidentId: incident.id, text: incident.date },
      { answer: "incident.time" as const, incidentId: incident.id, text: incident.timeOfDay },
      { answer: "incident.place" as const, incidentId: incident.id, text: incident.place },
      { answer: "incident.description" as const, incidentId: incident.id, text: incident.description },
      { answer: "incident.people" as const, incidentId: incident.id, text: incident.peoplePresent },
    ]),
    { answer: "protectedPeople", text: extras.familyNames },
    {
      answer: "reliefDetails",
      text: [
        extras.stayAwayPlaceType,
        extras.stayAwayAddress,
        extras.familyPlaces,
        extras.otherSafety,
        extras.residenceOwners,
        extras.evictAddress,
        extras.possessionHomeAddress,
        extras.vehicle,
        extras.personalItems,
        animals(extras.protectAnimals),
        animals(extras.exclusiveAnimals),
        ...extras.weapons,
        ...extras.phones.map((p) => `${p.numberUser} ${p.provider} ${p.accountHolder}`),
        extras.medical.amount,
        extras.counseling.amount,
        extras.shelter.amount,
        extras.repair.amount,
        extras.otherCostsAmount,
      ].join(" "),
    },
    { answer: "signName", text: signNameOf(answers) },
  ];
}

/**
 * Characters the PDF font cannot print, checked answer by answer so the note sits under the answer that has them.
 * The old guided form groups these by step instead (unprintedCharacterFlags in po0100-check.ts).
 */
export function unprintedCheckFlags(answers: FormAnswers): Flag[] {
  const flags: Flag[] = [];
  for (const { answer, incidentId, text } of printedText(answers)) {
    const chars = findUnsupportedChars(text);
    if (chars.length === 0) continue;
    const list = chars.join(" ");
    flags.push({
      id: `${UNPRINTED_RULE}:${answer}${incidentId ? `:${incidentId}` : ""}`,
      ruleId: UNPRINTED_RULE,
      severity: "worth-checking",
      formSection: "",
      title: `These characters won’t print on the form: ${list}`,
      plainLanguage: `The form’s font can’t print ${list}. Each one would show as “?” on the PDF.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters, or write them in by hand after you print the form.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }
  return flags;
}

/** Every check for the fill-out flow, each with its place and how it looks. */
export function checksForFilling(answers: FormAnswers): PlacedCheck[] {
  const petition = checkedPetition(answers);
  // The date is written by hand after printing, so a blank date line is expected here, not a problem.
  if (petition.formDetails) petition.formDetails = { ...petition.formDetails, signDate: undefined };
  const flags = [...review(petition), ...fieldOverflowFlags(answers), ...unprintedCheckFlags(answers)].filter(
    (flag) => !UPLOAD_ONLY.has(flag.ruleId),
  );
  return flags.map((flag) => {
    const place = placeCheck(flag);
    return { flag, ...place, display: displayFor(flag.severity, place.answer) };
  });
}

/**
 * Every check for a petition read from an uploaded file. Unlike the fill-out flow, these include notes about
 * reading the file, and the signature date the person was meant to write in.
 */
export function checksForUpload(petition: Petition): PlacedCheck[] {
  return review(petition).map((flag) => {
    const place = placeCheck(flag);
    return { flag, ...place, display: displayFor(flag.severity, place.answer) };
  });
}

/** The checks to show under one answer, most serious first. Incident answers need the incident's id. */
export function checksAt(checks: readonly PlacedCheck[], answer: AnswerId, incidentId?: string): PlacedCheck[] {
  const rank: Record<CheckDisplay, number> = { card: 0, line: 1, review: 2 };
  return checks
    .filter((check) => check.answer === answer && check.display !== "review" && (incidentId === undefined || check.incidentId === incidentId))
    .sort((a, b) => rank[a.display] - rank[b.display]);
}

/** How many answers in each section need a look, for the sidebar's "2 to fix". General notes don't count. */
export function toFixBySection(checks: readonly PlacedCheck[]): Record<SectionId, number> {
  const counts: Record<SectionId, number> = { court: 0, why: 0, how: 0, happened: 0, asking: 0, print: 0 };
  for (const check of checks) {
    if (check.answer && check.display !== "review") counts[ANSWER_SECTION[check.answer]] += 1;
  }
  return counts;
}
