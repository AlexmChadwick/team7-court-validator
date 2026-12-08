import { CORE_FIELDS, recordFromReadings, recordToPetition, type ReadField, type ReadSource } from "./fields";

export const CHECK_FIRST_TITLE = "Check these first";
export const RUN_CHECK_LABEL = "Run the check";
export const LOOKS_RIGHT_LABEL = "Looks right";
export const NEXT_FIELD_LABEL = "Next field to check";

export interface FieldGroup {
  id: string;
  title: string;
  names: string[];
}

const INCIDENT_GROUP = (slot: number): FieldGroup => ({
  id: `incident-${slot}`,
  title: `Incident ${slot}`,
  names: [
    `Inc${slot}Date`,
    `Inc${slot}Time`,
    `Inc${slot}Place`,
    `Inc${slot}What`,
    `Inc${slot}People`,
    `Inc${slot}Presence`,
    `Inc${slot}Affidavit`,
  ],
});

export const FORM_SECTIONS: FieldGroup[] = [
  {
    id: "caption",
    title: "Caption and names",
    names: [
      "CourtName",
      "PetitionerName",
      "RespondentName",
      "RespondentAge",
      "County",
      "ProtectedPeopleCount",
      "CorrectLegalName",
      "PublicAddressComfort",
    ],
  },
  {
    id: "venue",
    title: "Why this county",
    names: ["VenuePetitioner", "VenueRespondent", "VenueAct", "VenueUnsure"],
  },
  {
    id: "relationship",
    title: "Relationship",
    names: [
      "RelSpouse",
      "RelFormerSpouse",
      "RelResided",
      "RelChild",
      "RelDating",
      "RelSexual",
      "RelBlood",
      "RelMarriage",
      "RelGuardian",
      "RelWard",
      "RelCustodian",
      "RelFoster",
      "RelMinorChild",
      "RelAdopted",
      "RelNotFamily",
      "RelationshipDetail",
    ],
  },
  {
    id: "grounds",
    title: "Grounds and acts",
    names: [
      "GroundDomestic",
      "GroundSexOffense",
      "GroundStalking",
      "GroundHarassment",
      "ActAttemptedHarm",
      "ActThreatenedHarm",
      "ActCausedHarm",
      "ActFear",
      "ActForcedSex",
      "ActStalking",
      "ActSexOffense",
      "ActAnimal",
      "ActHarassment",
      "Knowledge",
    ],
  },
  {
    id: "other",
    title: "Other cases and school",
    names: ["OtherCase", "OtherCaseNote", "SameSchool"],
  },
  INCIDENT_GROUP(1),
  INCIDENT_GROUP(2),
  INCIDENT_GROUP(3),
  {
    id: "relief",
    title: "Requests and details",
    names: [
      "ReliefNoViolenceMe",
      "DetailNoViolenceFamily",
      "ReliefNoViolenceFamily",
      "ReliefNoTracking",
      "ReliefNoContact",
      "ReliefStayAwayMe",
      "DetailStayAwayFamily",
      "ReliefStayAwayFamily",
      "ReliefIndefinite",
      "IndefiniteReady",
      "ReliefEvict",
      "ReliefPossessionHome",
      "ReliefPossessionVehicle",
      "DetailVehicle",
      "ReliefPossessionItems",
      "DetailPersonalItems",
      "ReliefProtectAnimal",
      "DetailProtectAnimal",
      "ReliefExclusiveAnimal",
      "DetailExclusiveAnimal",
      "ReliefOtherSafety",
      "DetailOtherSafety",
      "ReliefParentingArrangements",
      "ReliefParentingSupervised",
      "ReliefParentingDeny",
      "ReliefAttorneyFees",
      "ReliefRent",
      "ReliefMortgage",
      "ReliefChildSupport",
      "ReliefMaintenance",
      "ReliefReimburse",
      "ReliefOtherCosts",
      "ReliefNoFirearms",
      "ReliefSurrenderWeapons",
      "DetailSurrenderWeapons",
      "ReliefPhoneNumber",
      "DetailPhoneNumber",
    ],
  },
  {
    id: "signature",
    title: "Signature",
    names: ["SignDate", "SignName", "Po0104"],
  },
];

const CORE = new Set<string>(CORE_FIELDS);

export function needsCheck(field: ReadField): boolean {
  if (field.confidence === "low") return true;
  if (CORE.has(field.name) && field.value.trim() === "") return true;
  return false;
}

export function flaggedNames(readings: readonly ReadField[]): string[] {
  const order = groupOrder(readings);
  const flagged = new Set(readings.filter(needsCheck).map((field) => field.name));
  return order.filter((name) => flagged.has(name));
}

export function groupOrder(readings: readonly ReadField[]): string[] {
  const known = new Set(readings.map((field) => field.name));
  const names: string[] = [];
  for (const section of FORM_SECTIONS) {
    for (const name of section.names) {
      if (known.has(name) && !names.includes(name)) names.push(name);
    }
  }
  for (const field of readings) {
    if (!names.includes(field.name)) names.push(field.name);
  }
  return names;
}

export interface ConfirmSection {
  id: string;
  title: string;
  /** Live count announced to assistive tech, such as "3 to check". */
  status?: string;
  fields: ReadField[];
}

/** Puts low-confidence and empty required fields in "Check these first", then the form sections.
 *  The flagged list comes from the original readings, not live edits, so typing in an empty
 *  required field or ticking Looks right does not move or remount that field. A confirmed
 *  row stays in this section until the person leaves the page. The "to check" count still
 *  drops as boxes are ticked. */
export function confirmSections(
  readings: ReadField[],
  options?: { flagFrom?: readonly ReadField[]; confirmed?: ReadonlySet<string> },
): ConfirmSection[] {
  const byName = new Map(readings.map((field) => [field.name, field]));
  const flagFrom = options?.flagFrom ?? readings;
  const confirmed = options?.confirmed ?? new Set<string>();
  const flagged = flaggedNames(flagFrom);
  const pending = flagged.filter((name) => !confirmed.has(name));
  const used = new Set<string>();
  const sections: ConfirmSection[] = [];
  if (flagged.length > 0) {
    sections.push({
      id: "check-first",
      title: CHECK_FIRST_TITLE,
      status: `${pending.length} to check`,
      fields: flagged.map((name) => byName.get(name)).filter((field): field is ReadField => Boolean(field)),
    });
    for (const name of flagged) used.add(name);
  }
  for (const section of FORM_SECTIONS) {
    const fields = section.names
      .filter((name) => !used.has(name))
      .map((name) => byName.get(name))
      .filter((field): field is ReadField => Boolean(field));
    if (fields.length > 0) sections.push({ id: section.id, title: section.title, fields });
  }
  return sections;
}

export function pendingCheckCount(readings: readonly ReadField[], confirmed: ReadonlySet<string>): number {
  return flaggedNames(readings).filter((name) => !confirmed.has(name)).length;
}

export function nextFieldToCheck(
  readings: readonly ReadField[],
  confirmed: ReadonlySet<string>,
  current?: string,
): string | undefined {
  const pending = flaggedNames(readings).filter((name) => !confirmed.has(name));
  if (pending.length === 0) return undefined;
  if (!current) return pending[0];
  const index = pending.indexOf(current);
  if (index === -1) return pending[0];
  return pending[(index + 1) % pending.length];
}

export function sourceTag(source: ReadSource): string {
  if (source === "form-field" || source === "text") return "Typed form";
  if (source === "ocr") return "OCR";
  if (source === "ai") return "AI reader";
  return "Not read";
}

export function fieldWarning(field: ReadField): string | undefined {
  const low = field.confidence === "low";
  const emptyRequired = CORE.has(field.name) && field.value.trim() === "";
  if (low && emptyRequired) return "This required field is empty, and the read was low confidence.";
  if (low) return "Low confidence. Check this against the page image.";
  if (emptyRequired) return "This required field is empty.";
  return undefined;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function fieldInputId(name: string): string {
  return `confirm-field-${name}`;
}

/** The petition the checks read, from the answers as the person confirmed them. */
export function petitionFromConfirm(readings: ReadField[]) {
  return recordToPetition(recordFromReadings(readings), "Uploaded petition", { trackReads: true });
}
