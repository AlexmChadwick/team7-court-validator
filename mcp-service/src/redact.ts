import { redactText } from "../../src/redact/client";
import type { Incident, Petition } from "../../src/domain/types";
import type { Animal, FormAnswers, FormExtras, OtherCase, Phone } from "../../src/form/answers";

/**
 * Runs a single string through the project's existing redaction pipeline.
 * Replaces SSNs, phone numbers, email addresses, street addresses, and names.
 */
export async function redactString(text: string): Promise<string> {
  if (!text || typeof text !== "string") return text;
  const result = await redactText(text);
  return result.text;
}

async function redactIncident(incident: Incident): Promise<Incident> {
  return {
    ...incident,
    date: await redactString(incident.date),
    timeOfDay: await redactString(incident.timeOfDay),
    place: await redactString(incident.place),
    description: await redactString(incident.description),
    peoplePresent: await redactString(incident.peoplePresent),
  };
}

async function redactOtherCase(c: OtherCase): Promise<OtherCase> {
  return {
    name: await redactString(c.name),
    number: await redactString(c.number),
    countyState: await redactString(c.countyState),
  };
}

async function redactAnimal(a: Animal): Promise<Animal> {
  return {
    name: await redactString(a.name),
    ageType: await redactString(a.ageType),
    sizeBreed: await redactString(a.sizeBreed),
    color: await redactString(a.color),
  };
}

async function redactPhone(p: Phone): Promise<Phone> {
  return {
    numberUser: await redactString(p.numberUser),
    provider: await redactString(p.provider),
    accountHolder: await redactString(p.accountHolder),
  };
}

async function redactFormExtras(extras: FormExtras): Promise<FormExtras> {
  const cases = await Promise.all((extras.cases || []).map(redactOtherCase));
  const protectAnimals = await Promise.all((extras.protectAnimals || []).map(redactAnimal));
  const exclusiveAnimals = await Promise.all((extras.exclusiveAnimals || []).map(redactAnimal));
  const phones = await Promise.all((extras.phones || []).map(redactPhone));
  const weapons = await Promise.all((extras.weapons || []).map(redactString));

  return {
    ...extras,
    courtName: await redactString(extras.courtName),
    offenseCauseNumber: await redactString(extras.offenseCauseNumber),
    offenseCourt: await redactString(extras.offenseCourt),
    offenseState: await redactString(extras.offenseState),
    offenseConvictionDate: await redactString(extras.offenseConvictionDate),
    cases,
    schoolName: await redactString(extras.schoolName),
    publicAddress: await redactString(extras.publicAddress),
    publicAddressLine2: await redactString(extras.publicAddressLine2),
    familyNames: await redactString(extras.familyNames),
    stayAwayPlaceType: await redactString(extras.stayAwayPlaceType),
    stayAwayAddress: await redactString(extras.stayAwayAddress),
    familyPlaces: await redactString(extras.familyPlaces),
    residenceOwners: await redactString(extras.residenceOwners),
    evictAddress: await redactString(extras.evictAddress),
    possessionHomeAddress: await redactString(extras.possessionHomeAddress),
    vehicle: await redactString(extras.vehicle),
    personalItems: await redactString(extras.personalItems),
    protectAnimals,
    exclusiveAnimals,
    otherSafety: await redactString(extras.otherSafety),
    weapons,
    phones,
    ownPagesAttached: await redactString(extras.ownPagesAttached),
    signName: extras.signName ? await redactString(extras.signName) : null,
  };
}

async function redactPetition(petition: Petition): Promise<Petition> {
  const incidents = await Promise.all((petition.incidents || []).map(redactIncident));

  let formDetails = petition.formDetails;
  if (formDetails) {
    const reliefDetails: Record<string, string> = {};
    if (formDetails.reliefDetails) {
      for (const [key, val] of Object.entries(formDetails.reliefDetails)) {
        if (typeof val === "string") {
          reliefDetails[key] = await redactString(val);
        }
      }
    }
    formDetails = {
      ...formDetails,
      courtName: formDetails.courtName ? await redactString(formDetails.courtName) : undefined,
      signDate: formDetails.signDate ? await redactString(formDetails.signDate) : undefined,
      signName: formDetails.signName ? await redactString(formDetails.signName) : undefined,
      publicAddressText: formDetails.publicAddressText ? await redactString(formDetails.publicAddressText) : undefined,
      reliefDetails: reliefDetails as Petition["formDetails"] extends { reliefDetails?: infer R } ? R : never,
    };
  }

  return {
    ...petition,
    practiceLabel: await redactString(petition.practiceLabel),
    petitionerName: await redactString(petition.petitionerName),
    respondentName: await redactString(petition.respondentName),
    respondentAge: await redactString(petition.respondentAge),
    relationshipDetail: await redactString(petition.relationshipDetail),
    county: await redactString(petition.county),
    otherCaseNote: await redactString(petition.otherCaseNote),
    incidents,
    formDetails,
  };
}

/**
 * Runs all free text in petition answers through redaction before rule evaluation.
 */
export async function redactAnswers(answers: FormAnswers): Promise<FormAnswers> {
  const redactedPetition = await redactPetition(answers.petition);
  const redactedExtras = answers.extras ? await redactFormExtras(answers.extras) : answers.extras;
  return {
    petition: redactedPetition,
    extras: redactedExtras,
  };
}
