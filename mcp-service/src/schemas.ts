import { z } from "zod";
import { RELIEF_TOPICS } from "../../src/form/relief-topics";

/**
 * Zod schemas for PO-0100 petition answers and tool inputs.
 * Modeled on types in src/domain/types.ts and src/form/answers.ts.
 */

/** Unknown keys are rejected, not dropped: a typo must not turn into a quiet check of a blank form. */
const strictObject = z.strictObject;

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

export const IncidentSchema = strictObject({
  id: z.string().default("inc-1"),
  date: z.string().default(""),
  timeOfDay: z.string().default(""),
  place: z.string().default(""),
  description: z.string().default(""),
  peoplePresent: z.string().default(""),
  presence: PresenceSchema.default(""),
  affidavit: z.boolean().default(false),
});

// Zod 4 records skip __proto__ before key validation. It is invalid as a relief ID.
const ReliefDetailsSchema = z.custom<Record<string, unknown>>(
  (value) => value !== null && typeof value === "object" && !Object.hasOwn(value, "__proto__"),
).pipe(z.partialRecord(ReliefIdSchema, z.string()));

export const FormDetailsSchema = strictObject({
  courtName: z.string().optional(),
  signDate: z.string().optional(),
  signName: z.string().optional(),
  publicAddressText: z.string().optional(),
  reliefDetails: ReliefDetailsSchema.optional(),
}).optional();

export const PetitionSchema = strictObject({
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

export const AnimalSchema = strictObject({
  name: z.string().default(""),
  ageType: z.string().default(""),
  sizeBreed: z.string().default(""),
  color: z.string().default(""),
});

export const OtherCaseSchema = strictObject({
  name: z.string().default(""),
  number: z.string().default(""),
  countyState: z.string().default(""),
});

export const PhoneSchema = strictObject({
  numberUser: z.string().default(""),
  provider: z.string().default(""),
  accountHolder: z.string().default(""),
});

export const ExpenseSchema = strictObject({
  on: z.boolean().default(false),
  amount: z.string().default(""),
});

const ReliefTopicSchema = z.enum(RELIEF_TOPICS.map(({ id }) => id));

export const FormExtrasSchema = strictObject({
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
  reliefTopics: z.array(ReliefTopicSchema).max(RELIEF_TOPICS.length).default([]),
});

export const FormAnswersSchema = strictObject({
  petition: PetitionSchema,
  extras: FormExtrasSchema.optional(),
});

/**
 * check_petition accepts three shapes: { answers: { petition, extras? } }, { petition, extras? },
 * or a bare petition. The shape is chosen by which key is present, so a mistake inside one shape
 * is reported against that shape and never read as a different, emptier one.
 */
export const WrappedAnswersInputSchema = strictObject({ answers: FormAnswersSchema });
export const PetitionExtrasInputSchema = strictObject({
  petition: PetitionSchema,
  extras: FormExtrasSchema.optional(),
});

export type CheckPetitionInput =
  | { kind: "wrapped"; value: z.infer<typeof WrappedAnswersInputSchema> }
  | { kind: "split"; value: z.infer<typeof PetitionExtrasInputSchema> }
  | { kind: "bare"; value: z.infer<typeof PetitionSchema> };

export function parseCheckPetitionInput(raw: unknown): CheckPetitionInput {
  const has = (key: string) => raw !== null && typeof raw === "object" && key in (raw as object);
  if (has("answers")) return { kind: "wrapped", value: WrappedAnswersInputSchema.parse(raw) };
  if (has("petition")) return { kind: "split", value: PetitionExtrasInputSchema.parse(raw) };
  return { kind: "bare", value: PetitionSchema.parse(raw) };
}

export const CheckPetitionDetailSchema = z.enum(["brief", "full"]);

/**
 * Pulls the optional tool-level `detail` flag off the raw check_petition arguments
 * so it is never mistaken for a petition field.
 */
export function takeCheckPetitionDetail(raw: unknown): { detail: "brief" | "full"; rest: unknown } {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { detail: "brief", rest: raw };
  }
  const rec = raw as Record<string, unknown>;
  if (!Object.hasOwn(rec, "detail") || rec.detail === undefined) {
    if (!Object.hasOwn(rec, "detail")) return { detail: "brief", rest: raw };
    const rest = { ...rec };
    delete rest.detail;
    return { detail: "brief", rest };
  }
  const detail = z.object({ detail: CheckPetitionDetailSchema }).parse({ detail: rec.detail }).detail;
  const rest = { ...rec };
  delete rest.detail;
  return { detail, rest };
}

export const ListRulesInputSchema = strictObject({
  severity: SeveritySchema.optional().describe(
    "Optional filter by severity. Allowed values: likely-denial, worth-checking, info. Example: \"likely-denial\".",
  ),
});

export const ExplainRuleInputSchema = strictObject({
  ruleId: z
    .string()
    .min(1)
    .max(100)
    .describe('Catalog id of one check. Example: "no-ground".'),
});

export const FindResourcesInputSchema = strictObject({
  county: z
    .string()
    .max(100)
    .optional()
    .describe('Indiana county to find resources for. Example: "Monroe" or "Marion".'),
  category: z
    .enum(["court", "legal_aid", "advocacy", "other"])
    .optional()
    .describe('Resource category. Allowed values: court, legal_aid, advocacy, other. Example: "legal_aid".'),
  query: z
    .string()
    .max(100)
    .optional()
    .describe('Search term matching name, city, address, or notes. Example: "victim assistance".'),
});

/**
 * The envelope of a JSON-RPC 2.0 message. Only the outer shape is checked here. The SDK reads the
 * rest, and each tool checks its own arguments with the schemas above.
 */
// Preserve the envelope's numeric ID check, including numbers that overflow during JSON parsing.
const RpcNumberId = z.custom<number>((value) => typeof value === "number" && !Number.isNaN(value));
const RpcId = z.union([z.string().max(200), RpcNumberId]).nullable();
const RpcMessage = z
  .object({
    jsonrpc: z.literal("2.0"),
    id: RpcId.optional(),
    method: z.string().min(1).max(100).optional(),
    params: z.record(z.string(), z.unknown()).optional(),
    result: z.unknown().optional(),
    error: z.unknown().optional(),
  })
  .refine((m) => m.method !== undefined || "result" in m || "error" in m);

export const MAX_BATCH = 20;
export const JsonRpcBodySchema = z.union([RpcMessage, z.array(RpcMessage).min(1).max(MAX_BATCH)]);

export const SessionIdSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
