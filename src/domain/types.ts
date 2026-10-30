export type Severity = "likely-denial" | "worth-checking" | "info";

export type YesNoUnsure = "yes" | "no" | "unsure" | "";

export type Ground = "domestic" | "sex-offense" | "stalking" | "harassment";

export type Relationship =
  | "spouse"
  | "former-spouse"
  | "resided-intimate"
  | "child-in-common"
  | "dating"
  | "sexual"
  | "blood-adoption"
  | "marriage"
  | "guardian"
  | "ward"
  | "custodian"
  | "foster"
  | "minor-child-of"
  | "adopted-child"
  | "not-family"
  | "";

export type ActType =
  | "attempted-harm"
  | "threatened-harm"
  | "caused-harm"
  | "fear-of-harm"
  | "forced-sex"
  | "stalking"
  | "sex-offense"
  | "animal-cruelty"
  | "repeated-harassment";

export type ReliefId =
  | "no-violence-me"
  | "no-violence-family"
  | "no-tracking"
  | "no-contact"
  | "stay-away-me"
  | "stay-away-family"
  | "indefinite"
  | "evict"
  | "possession-home"
  | "possession-vehicle"
  | "possession-items"
  | "protect-animal"
  | "exclusive-animal"
  | "other-safety"
  | "parenting-arrangements"
  | "parenting-supervised"
  | "parenting-deny"
  | "attorney-fees"
  | "rent"
  | "mortgage"
  | "child-support"
  | "maintenance"
  | "reimburse"
  | "other-costs"
  | "no-firearms"
  | "surrender-weapons"
  | "phone-number";

export type KnowledgeBasis = "personal" | "information-belief" | "both" | "";

export type Presence = "i-was-there" | "someone-else" | "unsure" | "";

export interface Incident {
  id: string;
  date: string;
  timeOfDay: string;
  place: string;
  description: string;
  peoplePresent: string;
  presence: Presence;
  affidavit: boolean;
}

export interface Petition {
  practiceLabel: string;
  petitionerName: string;
  respondentName: string;
  willUseCorrectLegalName: boolean;
  respondentAge: string;
  publicAddressComfort: YesNoUnsure;
  protectedPeopleCount: string;
  relationship: Relationship;
  relationshipDetail: string;
  grounds: Ground[];
  acts: ActType[];
  incidents: Incident[];
  relief: ReliefId[];
  indefiniteOrderReady: boolean;
  county: string;
  venuePetitionerLives: boolean;
  venueRespondentLives: boolean;
  venueActHappened: boolean;
  venueUnsure: boolean;
  otherCase: YesNoUnsure;
  otherCaseNote: string;
  sameSchool: YesNoUnsure;
  knowledge: KnowledgeBasis;
  /** Names of fields found on an uploaded form. Absent when answers were typed in the guided check. */
  readFieldNames?: string[];
  /** False when an upload did not look like PO-0100. Absent for the guided check. */
  formRecognized?: boolean;
  /**
   * Extra lines read from an uploaded PO-0100. A key is present only when that
   * part of the form was found; an empty string means it was found blank.
   * Absent for the guided check, so rules that use it never fire there.
   */
  formDetails?: FormDetails;
}

export interface FormDetails {
  /** The court name from “IN THE ___ COURT” in the caption. */
  courtName?: string;
  /** The text after “DATE:” in the signature block. */
  signDate?: string;
  /** The typed or printed name above “PETITIONER (Type or print name)”. */
  signName?: string;
  /** The text written in paragraph 6, the public mailing address. */
  publicAddressText?: string;
  /** Text written in the blank lines under a checked relief line. */
  reliefDetails?: Partial<Record<ReliefId, string>>;
}

export interface Citation {
  document: string;
  location: string;
  quote: string;
}

export interface Flag {
  id: string;
  ruleId: string;
  severity: Severity;
  title: string;
  plainLanguage: string;
  indianaRule: string;
  citations: Citation[];
  whatYouCanAdd: string;
  formSection: string;
  /** A neutral question for the filer. It never suggests a fact to add. */
  question: string;
}

export interface RuleCatalogEntry {
  ruleId: string;
  title: string;
  severity: Severity;
  when: string;
  formSection: string;
  indianaRule: string;
  citations: Citation[];
  /** A neutral question for the filer. */
  question: string;
}
