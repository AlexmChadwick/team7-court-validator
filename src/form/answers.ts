import type { Petition } from "../domain/types";
import type { ReliefTopicId } from "./relief-topics";

/**
 * Parts of the official PO-0100 that the rule checks do not read on their own. They sit next to
 * the Petition in the store, so the existing checks keep the Petition shape they already know.
 */

export interface Animal {
  name: string;
  ageType: string;
  sizeBreed: string;
  color: string;
}

export interface OtherCase {
  name: string;
  number: string;
  countyState: string;
}

export interface Phone {
  numberUser: string;
  provider: string;
  accountHolder: string;
}

export interface Expense {
  on: boolean;
  amount: string;
}

export type NotFamilyLine = "stalking" | "sex-offense" | "harassment" | "";

export interface FormExtras {
  courtName: string;
  lifetimeOffense: boolean;
  offenseCauseNumber: string;
  offenseCourt: string;
  offenseState: string;
  offenseConvictionDate: string;
  notFamilyLine: NotFamilyLine;
  cases: OtherCase[];
  schoolName: string;
  publicAddress: string;
  publicAddressLine2: string;
  familyNames: string;
  stayAwayPlaceType: string;
  stayAwayAddress: string;
  familyPlaces: string;
  residenceOwners: string;
  evictAddress: string;
  possessionHomeAddress: string;
  vehicle: string;
  personalItems: string;
  protectAnimals: Animal[];
  exclusiveAnimals: Animal[];
  otherSafety: string;
  medical: Expense;
  counseling: Expense;
  shelter: Expense;
  repair: Expense;
  otherCostsAmount: string;
  weapons: string[];
  phones: Phone[];
  /** Pages the person adds by hand, such as sworn statements. Pages this app adds are counted separately. */
  ownPagesAttached: string;
  /** The typed name in the signature block. Null until the person changes it, so it follows their name. */
  signName: string | null;
  /**
   * Topics the person said apply to them ("We have children together"), which decide the requests the fill-out
   * flow offers (src/form/relief-topics.ts). Not printed on the form.
   */
  reliefTopics: ReliefTopicId[];
}

export interface FormAnswers {
  petition: Petition;
  extras: FormExtras;
}

/** Most rows the form prints for each list. More rows go on an attachment page. */
export const FORM_ROWS = {
  incidents: 3,
  cases: 5,
  animals: 2,
  weapons: 6,
  phones: 2,
} as const;

/** Most rows the guided form takes for each list, including attachment rows. */
export const MAX_ROWS = {
  cases: 10,
  animals: 4,
  weapons: 12,
  phones: 4,
} as const;

export function blankAnimal(): Animal {
  return { name: "", ageType: "", sizeBreed: "", color: "" };
}

export function blankCase(): OtherCase {
  return { name: "", number: "", countyState: "" };
}

export function blankPhone(): Phone {
  return { numberUser: "", provider: "", accountHolder: "" };
}

function blankExpense(): Expense {
  return { on: false, amount: "" };
}

export function emptyExtras(): FormExtras {
  return {
    courtName: "",
    lifetimeOffense: false,
    offenseCauseNumber: "",
    offenseCourt: "",
    offenseState: "",
    offenseConvictionDate: "",
    notFamilyLine: "",
    cases: [blankCase()],
    schoolName: "",
    publicAddress: "",
    publicAddressLine2: "",
    familyNames: "",
    stayAwayPlaceType: "",
    stayAwayAddress: "",
    familyPlaces: "",
    residenceOwners: "",
    evictAddress: "",
    possessionHomeAddress: "",
    vehicle: "",
    personalItems: "",
    protectAnimals: [blankAnimal()],
    exclusiveAnimals: [blankAnimal()],
    otherSafety: "",
    medical: blankExpense(),
    counseling: blankExpense(),
    shelter: blankExpense(),
    repair: blankExpense(),
    otherCostsAmount: "",
    weapons: [""],
    phones: [blankPhone()],
    ownPagesAttached: "",
    signName: null,
    reliefTopics: [],
  };
}

/** The typed name for the signature block: the person's own change, or their name from the caption. */
export function signNameOf(answers: FormAnswers): string {
  return answers.extras.signName ?? answers.petition.petitionerName;
}

export function filled(value: string): boolean {
  return value.trim().length > 0;
}

export function animalFilled(animal: Animal): boolean {
  return filled(animal.name) || filled(animal.ageType) || filled(animal.sizeBreed) || filled(animal.color);
}

export function caseFilled(row: OtherCase): boolean {
  return filled(row.name) || filled(row.number) || filled(row.countyState);
}

export function phoneFilled(phone: Phone): boolean {
  return filled(phone.numberUser) || filled(phone.provider) || filled(phone.accountHolder);
}
