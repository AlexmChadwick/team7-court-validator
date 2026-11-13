import { review } from "../domain/engine";
import type { Flag, Petition, ReliefId } from "../domain/types";
import { animalFilled, caseFilled, filled, phoneFilled, signNameOf, type FormAnswers, type OtherCase } from "./answers";
import { oneLine } from "./po0100-values";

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
  return review(checkedPetition(answers));
}
