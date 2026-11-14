import { z } from "zod";

/**
 * Zod schemas for PO-0100 petition answers and tool inputs.
 * Modeled on types in src/domain/types.ts and src/form/answers.ts.
 */

export const SeveritySchema = z.enum(["likely-denial", "worth-checking", "info"]);

export const YesNoUnsureSchema = z.enum(["yes", "no", "unsure", ""]);

export const GroundSchema = z.enum(["domestic", "sex-offense", "stalking", "harassment"]);

export const RelationshipSchema = z.enum([
  "spouse",
  "former-spouse",
  "resided-intimate",
  "child-in-common",
  "dating",
  "sexual",
  "blood-adoption",
  "marriage",
  "guardian",
  "ward",
  "custodian",
  "foster",
  "minor-child-of",
  "adopted-child",
  "not-family",
  "",
]);

export const ActTypeSchema = z.enum([
  "attempted-harm",
  "threatened-harm",
  "caused-harm",
  "fear-of-harm",
  "forced-sex",
  "stalking",
  "sex-offense",
  "animal-cruelty",
  "repeated-harassment",
]);

export const ReliefIdSchema = z.enum([
  "no-violence-me",
  "no-violence-family",
  "no-tracking",
  "no-contact",
  "stay-away-me",
  "stay-away-family",
  "indefinite",
  "evict",
  "possession-home",
  "possession-vehicle",
  "possession-items",
  "protect-animal",
  "exclusive-animal",
  "other-safety",
  "parenting-arrangements",
  "parenting-supervised",
  "parenting-deny",
  "attorney-fees",
  "rent",
  "mortgage",
  "child-support",
  "maintenance",
  "reimburse",
  "other-costs",
  "no-firearms",
  "surrender-weapons",
  "phone-number",
]);

export const KnowledgeBasisSchema = z.enum(["personal", "information-belief", "both", ""]);

export const PresenceSchema = z.enum(["i-was-there", "someone-else", "unsure", ""]);

export const IncidentSchema = z.object({
  id: z.string().default("inc-1"),
  date: z.string().default(""),
  timeOfDay: z.string().default(""),
  place: z.string().default(""),
  description: z.string().default(""),
  peoplePresent: z.string().default(""),
  presence: PresenceSchema.default(""),
  affidavit: z.boolean().default(false),
});

export const FormDetailsSchema = z.object({
  courtName: z.string().optional(),
  signDate: z.string().optional(),
  signName: z.string().optional(),
  publicAddressText: z.string().optional(),
  reliefDetails: z.record(ReliefIdSchema, z.string()).optional(),
}).optional();

export const PetitionSchema = z.object({
  practiceLabel: z.string().default(""),
  petitionerName: z.string().default(""),
  respondentName: z.string().default(""),
  willUseCorrectLegalName: z.boolean().default(false),
  respondentAge: z.string().default(""),
  publicAddressComfort: YesNoUnsureSchema.default(""),
  protectedPeopleCount: z.string().default(""),
  relationship: RelationshipSchema.default(""),
  relationshipDetail: z.string().default(""),
  grounds: z.array(GroundSchema).default([]),
  acts: z.array(ActTypeSchema).default([]),
  incidents: z.array(IncidentSchema).default([]),
  relief: z.array(ReliefIdSchema).default([]),
  indefiniteOrderReady: z.boolean().default(false),
  county: z.string().default(""),
  venuePetitionerLives: z.boolean().default(false),
  venueRespondentLives: z.boolean().default(false),
  venueActHappened: z.boolean().default(false),
  venueUnsure: z.boolean().default(false),
  otherCase: YesNoUnsureSchema.default(""),
  otherCaseNote: z.string().default(""),
  sameSchool: YesNoUnsureSchema.default(""),
  knowledge: KnowledgeBasisSchema.default(""),
  readFieldNames: z.array(z.string()).optional(),
  formRecognized: z.boolean().optional(),
  formDetails: FormDetailsSchema,
});

export const AnimalSchema = z.object({
  name: z.string().default(""),
  ageType: z.string().default(""),
  sizeBreed: z.string().default(""),
  color: z.string().default(""),
});

export const OtherCaseSchema = z.object({
  name: z.string().default(""),
  number: z.string().default(""),
  countyState: z.string().default(""),
});

export const PhoneSchema = z.object({
  numberUser: z.string().default(""),
  provider: z.string().default(""),
  accountHolder: z.string().default(""),
});

export const ExpenseSchema = z.object({
  on: z.boolean().default(false),
  amount: z.string().default(""),
});

export const FormExtrasSchema = z.object({
  courtName: z.string().default(""),
  lifetimeOffense: z.boolean().default(false),
  offenseCauseNumber: z.string().default(""),
  offenseCourt: z.string().default(""),
  offenseState: z.string().default(""),
  offenseConvictionDate: z.string().default(""),
  notFamilyLine: z.enum(["stalking", "sex-offense", "harassment", ""]).default(""),
  cases: z.array(OtherCaseSchema).default([]),
  schoolName: z.string().default(""),
  publicAddress: z.string().default(""),
  publicAddressLine2: z.string().default(""),
  familyNames: z.string().default(""),
  stayAwayPlaceType: z.string().default(""),
  stayAwayAddress: z.string().default(""),
  familyPlaces: z.string().default(""),
  residenceOwners: z.string().default(""),
  evictAddress: z.string().default(""),
  possessionHomeAddress: z.string().default(""),
  vehicle: z.string().default(""),
  personalItems: z.string().default(""),
  protectAnimals: z.array(AnimalSchema).default([]),
  exclusiveAnimals: z.array(AnimalSchema).default([]),
  otherSafety: z.string().default(""),
  medical: ExpenseSchema.optional().default({ on: false, amount: "" }),
  counseling: ExpenseSchema.optional().default({ on: false, amount: "" }),
  shelter: ExpenseSchema.optional().default({ on: false, amount: "" }),
  repair: ExpenseSchema.optional().default({ on: false, amount: "" }),
  otherCostsAmount: z.string().default(""),
  weapons: z.array(z.string()).default([]),
  phones: z.array(PhoneSchema).default([]),
  ownPagesAttached: z.string().default(""),
  signName: z.string().nullable().default(null),
});

export const FormAnswersSchema = z.object({
  petition: PetitionSchema,
  extras: FormExtrasSchema.optional(),
});

/**
 * Flexible input schema for check_petition tool.
 * Accepts:
 * 1. { petition, extras? }
 * 2. { answers: { petition, extras? } }
 * 3. A bare petition object (e.g. { petitionerName: ..., incidents: ... })
 */
export const CheckPetitionInputSchema = z.union([
  z.object({
    answers: FormAnswersSchema,
  }),
  z.object({
    petition: PetitionSchema,
    extras: FormExtrasSchema.optional(),
  }),
  PetitionSchema,
]);

export const ListRulesInputSchema = z.object({
  severity: SeveritySchema.optional().describe("Optional filter by severity level"),
});

export const FindResourcesInputSchema = z.object({
  county: z.string().optional().describe("Indiana county to find resources for, e.g. Monroe or Marion"),
  category: z.enum(["court", "legal_aid", "advocacy", "other"]).optional().describe("Resource category"),
  query: z.string().optional().describe("Search term matching name, city, address, or notes"),
});
