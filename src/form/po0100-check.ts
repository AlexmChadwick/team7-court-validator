import { review } from "../domain/engine";
import type { Flag, Petition, ReliefId } from "../domain/types";
import { animalFilled, caseFilled, filled, phoneFilled, signNameOf, type FormAnswers, type OtherCase } from "./answers";
import { PO0100_LAYOUT } from "./po0100-layout";
import { findUnsupportedChars, measureHelveticaWidth } from "./po0100-metrics";
import { oneLine } from "./po0100-values";

const PADDING = 2;
const LAYOUT_BY_NAME = new Map(PO0100_LAYOUT.map((f) => [f.name, f]));
const fieldWidth = (name: string) => (LAYOUT_BY_NAME.get(name)?.w ?? 0) - PADDING * 2;

export function fieldOverflowFlags(answers: FormAnswers): Flag[] {
  const flags: Flag[] = [];
  const { extras, petition } = answers;

  const courtName = extras.courtName.trim();
  if (courtName && measureHelveticaWidth(courtName, 6) > fieldWidth("CourtName")) {
    flags.push({
      id: "court-name-overflow",
      ruleId: "court-name-overflow",
      severity: "likely-denial",
      formSection: "County",
      title: "Court name is too long to fit on the form",
      plainLanguage: "The court name you typed is too long to fit on the official form PO-0100 even in 6pt print.",
      indianaRule: "Caption blanks on the official form PO-0100 have limited space and cannot be continued on an attached page.",
      whatYouCanAdd: "Shorten the court name (for example, Marion Superior 16 or Marion Sup. Ct. 16) so it fits on the form line.",
      citations: [],
      question: "Can you shorten the court name so it fits on the form?",
    });
  }

  const petitionerName = petition.petitionerName.trim();
  if (petitionerName && measureHelveticaWidth(petitionerName, 6) > fieldWidth("PetitionerName")) {
    flags.push({
      id: "petitioner-name-overflow",
      ruleId: "petitioner-name-overflow",
      severity: "likely-denial",
      formSection: "People",
      title: "Your name is too long to fit on the form",
      plainLanguage: "Your name is too long to fit on the official form PO-0100 even in 6pt print.",
      indianaRule: "Name blanks in the caption of PO-0100 have limited space and cannot be continued on an attached page.",
      whatYouCanAdd: "Shorten your name so it fits on the form line (for example, use middle initials).",
      citations: [],
      question: "Can you shorten your name so it fits on the form?",
    });
  }

  const respondentName = petition.respondentName.trim();
  if (respondentName && measureHelveticaWidth(respondentName, 6) > fieldWidth("RespondentName")) {
    flags.push({
      id: "respondent-name-overflow",
      ruleId: "respondent-name-overflow",
      severity: "likely-denial",
      formSection: "People",
      title: "The respondent's name is too long to fit on the form",
      plainLanguage: "The respondent's name is too long to fit on the official form PO-0100 even in 6pt print.",
      indianaRule: "Name blanks in the caption of PO-0100 have limited space and cannot be continued on an attached page.",
      whatYouCanAdd: "Shorten the respondent's name so it fits on the form line (for example, use middle initials).",
      citations: [],
      question: "Can you shorten the respondent's name so it fits on the form?",
    });
  }

  const signName = signNameOf(answers).trim();
  if (signName && measureHelveticaWidth(signName, 6) > fieldWidth("SignName")) {
    flags.push({
      id: "sign-name-overflow",
      ruleId: "sign-name-overflow",
      severity: "likely-denial",
      formSection: "Knowledge",
      title: "Your signature name is too long to fit on the form",
      plainLanguage: "The signature name is too long to fit on the signature line of PO-0100 even in 6pt print.",
      indianaRule: "The signature block on the official form PO-0100 cannot be continued on an attached page.",
      whatYouCanAdd: "Shorten the signature name so it fits on the signature line.",
      citations: [],
      question: "Can you shorten the signature name so it fits on the form?",
    });
  }

  return flags;
}

export function unprintedCharacterFlags(answers: FormAnswers): Flag[] {
  const flags: Flag[] = [];
  const { extras, petition } = answers;

  const courtText = `${extras.courtName} ${petition.county}`;
  const courtChars = findUnsupportedChars(courtText);
  if (courtChars.length > 0) {
    flags.push({
      id: "unprinted-characters-court",
      ruleId: "unprinted-characters-court",
      severity: "worth-checking",
      formSection: "County",
      title: `These characters cannot be printed on the PDF: ${courtChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${courtChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters or fill them in by hand after printing.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }

  const peopleText = `${petition.petitionerName} ${petition.respondentName} ${petition.respondentAge}`;
  const peopleChars = findUnsupportedChars(peopleText);
  if (peopleChars.length > 0) {
    flags.push({
      id: "unprinted-characters-people",
      ruleId: "unprinted-characters-people",
      severity: "worth-checking",
      formSection: "People",
      title: `These characters cannot be printed on the PDF: ${peopleChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${peopleChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters (such as English spelling) or fill them in by hand with pen after printing.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }

  const caseText = `${extras.schoolName} ${extras.cases.map((c) => `${c.name} ${c.number} ${c.countyState}`).join(" ")}`;
  const caseChars = findUnsupportedChars(caseText);
  if (caseChars.length > 0) {
    flags.push({
      id: "unprinted-characters-cases",
      ruleId: "unprinted-characters-cases",
      severity: "worth-checking",
      formSection: "Other Cases",
      title: `These characters cannot be printed on the PDF: ${caseChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${caseChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters or fill them in by hand after printing.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }

  const addrText = `${extras.publicAddress} ${extras.publicAddressLine2}`;
  const addrChars = findUnsupportedChars(addrText);
  if (addrChars.length > 0) {
    flags.push({
      id: "unprinted-characters-address",
      ruleId: "unprinted-characters-address",
      severity: "worth-checking",
      formSection: "Public Address",
      title: `These characters cannot be printed on the PDF: ${addrChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${addrChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters or fill them in by hand after printing.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }

  const incidentText = petition.incidents
    .map((inc) => `${inc.date} ${inc.timeOfDay} ${inc.place} ${inc.description} ${inc.peoplePresent}`)
    .join(" ");
  const incidentChars = findUnsupportedChars(incidentText);
  if (incidentChars.length > 0) {
    flags.push({
      id: "unprinted-characters-incidents",
      ruleId: "unprinted-characters-incidents",
      severity: "worth-checking",
      formSection: "Incidents",
      title: `These characters cannot be printed on the PDF: ${incidentChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${incidentChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters or fill them in by hand after printing.",
      citations: [],
      question: "Can you replace these characters so they print on the form?",
    });
  }

  const signText = extras.signName;
  const signChars = findUnsupportedChars(signText);
  if (signChars.length > 0) {
    flags.push({
      id: "unprinted-characters-sign",
      ruleId: "unprinted-characters-sign",
      severity: "worth-checking",
      formSection: "Knowledge",
      title: `These characters cannot be printed on the PDF: ${signChars.join(" ")}`,
      plainLanguage: `The PDF font cannot print ${signChars.join(" ")}. They will appear as "?" on the downloaded form.`,
      indianaRule: "The standard font on the official PO-0100 form cannot print these characters.",
      whatYouCanAdd: "Replace them with plain letters or sign by hand after printing.",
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
