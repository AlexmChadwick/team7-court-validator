import { blankIncident, emptyPetition } from "../domain/petition";
import type {
  ActType,
  FormDetails,
  Ground,
  Incident,
  Petition,
  Presence,
  Relationship,
  ReliefId,
  YesNoUnsure,
} from "../domain/types";

export const MAX_PDF_INCIDENTS = 3;

export type ReadSource = "form-field" | "text" | "ocr" | "ai" | "missing";
export type ReadConfidence = "high" | "medium" | "low" | "none";

export interface FieldBox {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ReadField {
  name: string;
  label: string;
  value: string;
  source: ReadSource;
  confidence: ReadConfidence;
  box?: FieldBox;
}

export interface FieldRecord {
  values: Record<string, string>;
  present: Set<string>;
}

const RELATION_FIELDS: { name: string; id: Relationship; label: string }[] = [
  { name: "RelSpouse", id: "spouse", label: "the Respondent is my spouse" },
  { name: "RelFormerSpouse", id: "former-spouse", label: "the Respondent used to be my spouse" },
  { name: "RelResided", id: "resided-intimate", label: "the Respondent and I resided together in an intimate relationship" },
  { name: "RelChild", id: "child-in-common", label: "the Respondent and I have a child in common" },
  { name: "RelDating", id: "dating", label: "the Respondent and I are dating or used to date" },
  { name: "RelSexual", id: "sexual", label: "the Respondent and I are or were in a sexual relationship" },
  { name: "RelBlood", id: "blood-adoption", label: "the Respondent and I are related by blood or adoption" },
  { name: "RelMarriage", id: "marriage", label: "the Respondent and I are or were related by marriage" },
  { name: "RelGuardian", id: "guardian", label: "the Respondent is or was my guardian" },
  { name: "RelWard", id: "ward", label: "the Respondent is or was my ward" },
  { name: "RelCustodian", id: "custodian", label: "the Respondent is or was my custodian" },
  { name: "RelFoster", id: "foster", label: "the Respondent is or was my foster parent" },
  { name: "RelMinorChild", id: "minor-child-of", label: "I am a minor child of a person in one of these relationships" },
  { name: "RelAdopted", id: "adopted-child", label: "I have adopted the child of the Respondent" },
  { name: "RelNotFamily", id: "not-family", label: "None of these. The respondent is not a family or household member" },
];

const GROUND_FIELDS: { name: string; id: Ground; label: string }[] = [
  { name: "GroundDomestic", id: "domestic", label: "I am or have been a victim of domestic or family violence" },
  { name: "GroundSexOffense", id: "sex-offense", label: "I am or have been a victim of a sex offense" },
  { name: "GroundStalking", id: "stalking", label: "I am or have been a victim of stalking" },
  { name: "GroundHarassment", id: "harassment", label: "I am or have been a victim of repeated acts of harassment" },
];

const ACT_FIELDS: { name: string; id: ActType; label: string }[] = [
  { name: "ActAttemptedHarm", id: "attempted-harm", label: "Attempted to cause physical harm" },
  { name: "ActThreatenedHarm", id: "threatened-harm", label: "Threatened to cause physical harm" },
  { name: "ActCausedHarm", id: "caused-harm", label: "Did cause physical harm" },
  { name: "ActFear", id: "fear-of-harm", label: "Placed me in fear of physical harm" },
  { name: "ActForcedSex", id: "forced-sex", label: "Caused me to engage in sexual activity by force, threat, or duress" },
  { name: "ActStalking", id: "stalking", label: "Committed stalking against me" },
  { name: "ActSexOffense", id: "sex-offense", label: "Committed a sex offense against me" },
  { name: "ActAnimal", id: "animal-cruelty", label: "Hurt or killed an animal to threaten or frighten a family or household member" },
  { name: "ActHarassment", id: "repeated-harassment", label: "Committed repeated acts of harassment against me" },
];

const RELIEF_FIELDS: { name: string; id: ReliefId; label: string }[] = [
  { name: "ReliefNoViolenceMe", id: "no-violence-me", label: "Request no violence against me" },
  { name: "ReliefNoViolenceFamily", id: "no-violence-family", label: "Request no violence against family or household members" },
  { name: "ReliefNoTracking", id: "no-tracking", label: "Request no tracking device" },
  { name: "ReliefNoContact", id: "no-contact", label: "Request no contact" },
  { name: "ReliefStayAwayMe", id: "stay-away-me", label: "Request stay away from me" },
  { name: "ReliefStayAwayFamily", id: "stay-away-family", label: "Request stay away from family or household members" },
  { name: "ReliefIndefinite", id: "indefinite", label: "Request an indefinite order" },
  { name: "ReliefEvict", id: "evict", label: "Request eviction of the respondent" },
  { name: "ReliefPossessionHome", id: "possession-home", label: "Request possession of the home" },
  { name: "ReliefPossessionVehicle", id: "possession-vehicle", label: "Request possession of a vehicle" },
  { name: "ReliefPossessionItems", id: "possession-items", label: "Request possession of personal items" },
  { name: "ReliefProtectAnimal", id: "protect-animal", label: "Request protection of an animal" },
  { name: "ReliefExclusiveAnimal", id: "exclusive-animal", label: "Request exclusive possession of an animal" },
  { name: "ReliefOtherSafety", id: "other-safety", label: "Request other safety relief" },
  { name: "ReliefParentingArrangements", id: "parenting-arrangements", label: "Request parenting time arrangements" },
  { name: "ReliefParentingSupervised", id: "parenting-supervised", label: "Request supervised parenting time" },
  { name: "ReliefParentingDeny", id: "parenting-deny", label: "Request denial of parenting time" },
  { name: "ReliefAttorneyFees", id: "attorney-fees", label: "Request attorney fees" },
  { name: "ReliefRent", id: "rent", label: "Request rent payment" },
  { name: "ReliefMortgage", id: "mortgage", label: "Request mortgage payment" },
  { name: "ReliefChildSupport", id: "child-support", label: "Request child support" },
  { name: "ReliefMaintenance", id: "maintenance", label: "Request maintenance" },
  { name: "ReliefReimburse", id: "reimburse", label: "Request reimbursement" },
  { name: "ReliefOtherCosts", id: "other-costs", label: "Request other costs" },
  { name: "ReliefNoFirearms", id: "no-firearms", label: "Request no firearms" },
  { name: "ReliefSurrenderWeapons", id: "surrender-weapons", label: "Request surrender of weapons" },
  { name: "ReliefPhoneNumber", id: "phone-number", label: "Request a new phone number" },
];

const VENUE_FIELDS = [
  { name: "VenuePetitioner", label: "I live in this county", key: "venuePetitionerLives" },
  { name: "VenueRespondent", label: "The respondent lives in this county", key: "venueRespondentLives" },
  { name: "VenueAct", label: "An incident happened in this county", key: "venueActHappened" },
  { name: "VenueUnsure", label: "I am not sure why this county", key: "venueUnsure" },
] as const;

const TEXT_FIELDS = [
  { name: "PetitionerName", label: "Petitioner (Your Name)" },
  { name: "RespondentName", label: "Respondent (Person to be Restrained)" },
  { name: "RespondentAge", label: "How old is the Respondent" },
  { name: "RelationshipDetail", label: "The respondent is my" },
  { name: "County", label: "County" },
  { name: "ProtectedPeopleCount", label: "Other protected people" },
  { name: "OtherCaseNote", label: "Other case note" },
  { name: "PublicAddressComfort", label: "Public address is one I can share" },
  { name: "OtherCase", label: "There is another court case" },
  { name: "SameSchool", label: "We attend the same school" },
  { name: "Knowledge", label: "How I know these facts" },
  { name: "CorrectLegalName", label: "Correct legal name on the real form" },
  { name: "IndefiniteReady", label: "Lifetime order conviction details will be on the real form" },
  { name: "Po0104", label: "Confidential details go on PO-0104" },
] as const;

function incidentFields(index: number) {
  const n = index + 1;
  return [
    { name: `Inc${n}Date`, label: `Date of Incident ${n}`, part: "date" },
    { name: `Inc${n}Time`, label: `Time of Incident ${n}`, part: "time" },
    { name: `Inc${n}Place`, label: `Place of Incident ${n}`, part: "place" },
    { name: `Inc${n}What`, label: `Description of Incident ${n}`, part: "what" },
    { name: `Inc${n}People`, label: `People present ${n}`, part: "people" },
    { name: `Inc${n}Presence`, label: `Did you see incident ${n}`, part: "presence" },
    { name: `Inc${n}Affidavit`, label: `Affidavit for incident ${n}`, part: "affidavit" },
  ] as const;
}

/** Parts of the official form read only from an uploaded file, never from the guided path. */
const DETAIL_RELIEF: { name: string; id: ReliefId; label: string; box: RegExp; anchor: RegExp; nameLineOnly?: boolean }[] = [
  {
    name: "DetailNoViolenceFamily",
    id: "no-violence-family",
    label: "Family or household member names under the no violence line",
    box: /against my family or\s+household members, whose names/i,
    anchor: /household members, whose names are:/i,
  },
  {
    name: "DetailStayAwayFamily",
    id: "stay-away-family",
    label: "Family location under the stay away line",
    box: /stay away from the following location/i,
    anchor: /which may include a residence,\s*school,\s*or place of\s*employment:/i,
  },
  {
    name: "DetailVehicle",
    id: "possession-vehicle",
    label: "Vehicle description",
    box: /motor vehicle described as/i,
    anchor: /motor vehicle described as:/i,
  },
  {
    name: "DetailPersonalItems",
    id: "possession-items",
    label: "Personal items description",
    box: /personal items, described as/i,
    anchor: /personal items, described as:/i,
  },
  {
    name: "DetailProtectAnimal",
    id: "protect-animal",
    label: "Animal named under the animal protection line",
    box: /disposing of the animal/i,
    anchor: /Animal 1\s+Name:/i,
    nameLineOnly: true,
  },
  {
    name: "DetailExclusiveAnimal",
    id: "exclusive-animal",
    label: "Animal named under the exclusive possession line",
    box: /exclusive possession, care, custody/i,
    anchor: /Animal 1\s+Name:/i,
    nameLineOnly: true,
  },
  {
    name: "DetailOtherSafety",
    id: "other-safety",
    label: "Other safety relief written out",
    box: /additional relief necessary to provide for my safety/i,
    anchor: /family or\s+household members:/i,
  },
  {
    name: "DetailSurrenderWeapons",
    id: "surrender-weapons",
    label: "Weapons listed for surrender",
    box: /surrender the following firearm/i,
    anchor: /attach an additional sheet of paper if necessary\)\s*:/i,
  },
  {
    name: "DetailPhoneNumber",
    id: "phone-number",
    label: "Telephone number to transfer",
    box: /wireless service provider to transfer/i,
    anchor: /Telephone Number and User:/i,
    nameLineOnly: true,
  },
];

const DETAIL_FIELDS = [
  { name: "CourtName", label: "Court named in the caption" },
  { name: "SignDate", label: "Date next to the signature" },
  { name: "SignName", label: "Printed name in the signature block" },
  ...DETAIL_RELIEF.map((detail) => ({ name: detail.name, label: detail.label })),
];

const DETAIL_NAMES = new Set(DETAIL_FIELDS.map((field) => field.name));

export const ALL_FIELD_NAMES: string[] = [
  ...TEXT_FIELDS.map((field) => field.name),
  ...DETAIL_FIELDS.map((field) => field.name),
  ...Array.from({ length: MAX_PDF_INCIDENTS }, (_, index) => incidentFields(index).map((field) => field.name)).flat(),
  ...GROUND_FIELDS.map((field) => field.name),
  ...RELATION_FIELDS.map((field) => field.name),
  ...ACT_FIELDS.map((field) => field.name),
  ...RELIEF_FIELDS.map((field) => field.name),
  ...VENUE_FIELDS.map((field) => field.name),
];

const LABEL_TO_NAME = new Map<string, string>();
const NAME_TO_LABEL = new Map<string, string>();
for (const field of [
  ...TEXT_FIELDS,
  ...DETAIL_FIELDS,
  ...GROUND_FIELDS,
  ...RELATION_FIELDS,
  ...ACT_FIELDS,
  ...RELIEF_FIELDS,
  ...VENUE_FIELDS,
]) {
  LABEL_TO_NAME.set(field.label.toLowerCase(), field.name);
  NAME_TO_LABEL.set(field.name, field.label);
}
for (let index = 0; index < MAX_PDF_INCIDENTS; index += 1) {
  for (const field of incidentFields(index)) {
    LABEL_TO_NAME.set(field.label.toLowerCase(), field.name);
    NAME_TO_LABEL.set(field.name, field.label);
  }
}

export const CORE_FIELDS = [
  "PetitionerName",
  "RespondentName",
  "RespondentAge",
  "County",
  "Inc1Date",
  "Inc1Place",
  "Inc1What",
  "Knowledge",
  "PublicAddressComfort",
  "CorrectLegalName",
] as const;

const BLANK = "(blank)";

function stored(value: string): string {
  return value.trim() === "" ? BLANK : value;
}

function restored(value: string | undefined): string {
  const text = (value ?? "").trim();
  return text === BLANK ? "" : text;
}

function yes(value: string | undefined): boolean {
  return restored(value).toLowerCase() === "yes";
}

function yn(on: boolean): string {
  return on ? "yes" : "no";
}

export function emptyRecord(): FieldRecord {
  return { values: {}, present: new Set() };
}

/** Non-empty answers that show this file is the July 2026 PO-0100, not a random PDF. */
export function keyFieldCount(record: FieldRecord): number {
  let count = 0;
  for (const name of ["PetitionerName", "RespondentName", "RespondentAge", "County"]) {
    if ((record.values[name] ?? "").trim()) count += 1;
  }
  if (GROUND_FIELDS.some((field) => record.values[field.name] === "yes")) count += 1;
  if (RELATION_FIELDS.some((field) => record.values[field.name] === "yes")) count += 1;
  for (let slot = 1; slot <= MAX_PDF_INCIDENTS; slot += 1) {
    if ((record.values[`Inc${slot}Date`] ?? "").trim()) count += 1;
    if ((record.values[`Inc${slot}Place`] ?? "").trim()) count += 1;
    if ((record.values[`Inc${slot}What`] ?? "").trim()) count += 1;
  }
  if (["VenuePetitioner", "VenueRespondent", "VenueAct"].some((name) => record.values[name] === "yes")) {
    count += 1;
  }
  return count;
}

export const RECOGNITION_MIN = 5;

export function petitionToRecord(petition: Petition): FieldRecord {
  const values: Record<string, string> = {
    PetitionerName: stored(petition.petitionerName),
    RespondentName: stored(petition.respondentName),
    RespondentAge: stored(petition.respondentAge),
    RelationshipDetail: stored(petition.relationshipDetail),
    County: stored(petition.county),
    ProtectedPeopleCount: stored(petition.protectedPeopleCount),
    OtherCaseNote: stored(petition.otherCaseNote),
    PublicAddressComfort: stored(petition.publicAddressComfort),
    OtherCase: stored(petition.otherCase),
    SameSchool: stored(petition.sameSchool),
    Knowledge: stored(petition.knowledge),
    CorrectLegalName: yn(petition.willUseCorrectLegalName),
    IndefiniteReady: yn(petition.indefiniteOrderReady),
    Po0104: "yes",
  };
  for (let index = 0; index < MAX_PDF_INCIDENTS; index += 1) {
    const incident = petition.incidents[index];
    const fields = incidentFields(index);
    const byPart: Record<string, string> = {
      date: stored(incident?.date ?? ""),
      time: stored(incident?.timeOfDay ?? ""),
      place: stored(incident?.place ?? ""),
      what: stored(incident?.description ?? ""),
      people: stored(incident?.peoplePresent ?? ""),
      presence: stored(incident?.presence ?? ""),
      affidavit: incident ? yn(incident.affidavit) : "no",
    };
    for (const field of fields) {
      values[field.name] = byPart[field.part] ?? "";
    }
  }
  for (const field of GROUND_FIELDS) values[field.name] = yn(petition.grounds.includes(field.id));
  for (const field of RELATION_FIELDS) values[field.name] = yn(petition.relationship === field.id);
  for (const field of ACT_FIELDS) values[field.name] = yn(petition.acts.includes(field.id));
  for (const field of RELIEF_FIELDS) values[field.name] = yn(petition.relief.includes(field.id));
  values.VenuePetitioner = yn(petition.venuePetitionerLives);
  values.VenueRespondent = yn(petition.venueRespondentLives);
  values.VenueAct = yn(petition.venueActHappened);
  values.VenueUnsure = yn(petition.venueUnsure);
  return { values, present: new Set(Object.keys(values)) };
}

export function transcriptFromRecord(record: FieldRecord): string {
  const lines = ["PO-0100 section answers"];
  for (const name of ALL_FIELD_NAMES) {
    if (!record.present.has(name)) continue;
    lines.push(`${labelForName(name)}: ${record.values[name] ?? ""}`);
  }
  return `${lines.join("\n")}\n`;
}

export function transcriptFromPetition(petition: Petition): string {
  const record = petitionToRecord(petition);
  const lines = ["PO-0100 section answers"];
  const ordered = [
    ...TEXT_FIELDS,
    ...Array.from({ length: MAX_PDF_INCIDENTS }, (_, index) => incidentFields(index)).flat(),
    ...GROUND_FIELDS,
    ...RELATION_FIELDS,
    ...ACT_FIELDS,
    ...VENUE_FIELDS,
    ...RELIEF_FIELDS,
  ];
  for (const field of ordered) {
    lines.push(`${field.label}: ${record.values[field.name] ?? ""}`);
  }
  return `${lines.join("\n")}\n`;
}

export function parseTranscript(text: string): FieldRecord {
  const values: Record<string, string> = {};
  const present = new Set<string>();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const splitAt = line.indexOf(": ");
    if (splitAt <= 0) continue;
    const label = line.slice(0, splitAt).trim().toLowerCase();
    const name = LABEL_TO_NAME.get(label);
    if (!name) continue;
    values[name] = restored(line.slice(splitAt + 2).split(";;")[0] ?? "");
    present.add(name);
  }
  parseLooseAnchors(text, values, present);
  return { values, present };
}

function normalizeFormText(text: string): string {
  return text
    .replace(/\{[Xx]\]/g, "[X]")
    .replace(/\[[Xx]\]/g, "[X]")
    .replace(/\([Xx]\)/g, "[X]")
    .replace(/\|/g, "I")
    .replace(/\b0JA-PO-0100\b/gi, "OJA-PO-0100");
}

function blankish(value: string): boolean {
  return value.replace(/[_\s.,;:|/\\-]+/g, "").length === 0;
}

/** Underscore noise from a scan comes back as many one- and two-letter tokens. */
function isOcrSoup(line: string): boolean {
  const words = line.match(/\p{L}+/gu) ?? [];
  if (words.length < 6) return false;
  const short = words.filter((word) => word.length <= 2).length;
  return short / words.length >= 0.7;
}

function usablePeople(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const letters = cleaned.match(/\p{L}/gu) ?? [];
  if (letters.length < 3 || isOcrSoup(cleaned)) return "";
  return cleaned;
}

function stripChrome(line: string): string {
  return line
    .replace(/\s+\d{1,2}\s+OJA-PO-0100\b.*$/i, "")
    .replace(/\s+OJA-PO-0100\b.*$/i, "")
    .replace(/\s+Rev\.\s*by OJA\b.*$/i, "")
    .replace(/\s+---\s*page\s+\d+\s*---\s*$/i, "")
    .trim();
}

function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  if (/^---\s*page\s+\d+\s*---$/i.test(trimmed)) return true;
  if (/^(?:\d{1,2}\s+)?OJA-PO-0100\b/i.test(trimmed)) return true;
  if (/^Rev\.\s*by OJA/i.test(trimmed)) return true;
  if (/^\d{1,2}$/.test(trimmed)) return true;
  if (/^FICTIONAL SAMPLE\b/i.test(trimmed)) return true;
  // OCR often reads the footer as 0JA, 03A, or P0, with a stray mark before it.
  if (trimmed.length < 60 && /[O0Q][J3]A-?P[O0]-?0100\b.*Approved/i.test(trimmed)) return true;
  if (trimmed.length < 40 && /^Rev\.?\s*by\s*[O0Q][J3]A\b/i.test(trimmed)) return true;
  return false;
}

function isChecked(window: string): boolean {
  if (/\[X\]/.test(window)) return true;
  if (/[✓✔√]/.test(window)) return true;
  if (/_+[Xx]|[Xx]_+/.test(window)) return true;
  if (/(?:^|\s)[Xx](?:\s|$)/.test(window)) return true;
  // OCR can join the mark to the item letter, as in "Xb. the incident".
  if (/(?:^|\s)[Xx][a-d]\.\s/.test(window)) return true;
  return false;
}

function boxState(text: string, index: number): "yes" | "no" | "missing" {
  const before = text.slice(Math.max(0, index - 220), index);
  const lines = before.split("\n");
  const current = lines[lines.length - 1] ?? "";
  const prev = lines[lines.length - 2] ?? "";
  const scope = /[Xx✓✔√_]|\[X\]/.test(current) ? current : `${prev}\n${current}`;
  if (isChecked(scope)) return "yes";
  if (/_/.test(scope)) return "no";
  return "missing";
}

function applyBox(
  text: string,
  pattern: RegExp,
  name: string,
  values: Record<string, string>,
  present: Set<string>,
): void {
  if (present.has(name)) return;
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const expression = new RegExp(pattern.source, flags);
  let found: "yes" | "no" | "missing" = "missing";
  for (const match of text.matchAll(expression)) {
    const state = boxState(text, match.index ?? 0);
    if (state === "yes") {
      found = "yes";
      break;
    }
    if (state === "no") found = "no";
  }
  if (found === "missing") return;
  values[name] = found;
  present.add(name);
}

function setText(
  name: string,
  raw: string,
  values: Record<string, string>,
  present: Set<string>,
): void {
  if (present.has(name)) return;
  const cleaned = raw.replace(/\s+/g, " ").trim();
  values[name] = blankish(cleaned) ? "" : cleaned;
  present.add(name);
}

function titleCounty(raw: string): string {
  const cleaned = raw.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned || blankish(cleaned)) return "";
  return cleaned
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/\bOf\b/g, "of");
}

function cleanName(line: string): string {
  let text = line
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s(,]+/g, "")
    .replace(/[,\s]+$/g, "")
    .trim();
  const opens = (text.match(/\(/g) ?? []).length;
  const closes = (text.match(/\)/g) ?? []).length;
  if (closes > opens) text = text.replace(/\)+$/g, "").replace(/[,\s]+$/g, "").trim();
  if (!text || blankish(text)) return "";
  if (/^(?:vs\.?|petitioner|respondent|state of indiana|county of|case no)$/i.test(text)) return "";
  if (/^(?:petitioner|respondent)\b/i.test(text) && text.length < 48) return "";
  return text;
}

function lineBefore(lines: string[], label: RegExp): string {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!label.test(line)) continue;
    const sameLine = line.split(label)[0] ?? "";
    const inline = cleanName(sameLine);
    if (inline) return inline;
    for (let earlier = index - 1; earlier >= 0; earlier -= 1) {
      const candidate = lines[earlier] ?? "";
      if (isHeaderLine(candidate)) continue;
      if (/_{3,}/.test(candidate)) return "";
      const name = cleanName(candidate);
      if (!name) continue;
      if (/^vs\.?$/i.test(name)) continue;
      if (/COUNTY OF|STATE OF|CASE NO|PETITION FOR|IMPORTANT|DIVISION|SS:/i.test(candidate)) continue;
      return name;
    }
  }
  return "";
}

function splitWhen(raw: string): { date: string; time: string } {
  const text = raw.replace(/\s+/g, " ").trim();
  if (blankish(text)) return { date: "", time: "" };
  const match = text.match(
    /^(.*?)(?:,\s*)?((?:about|around|approximately|approx\.?)?\s*\d{1,2}(?::\d{2})?\s*(?:a\.m\.|p\.m\.|am|pm))\s*$/i,
  );
  if (!match) return { date: text, time: "" };
  return {
    date: (match[1] ?? "").replace(/,\s*$/, "").trim(),
    time: (match[2] ?? "").trim(),
  };
}

function inferPresence(people: string, petitioner: string): string {
  if (!people.trim()) return "";
  const tokens = petitioner.split(/[^\p{L}]+/u).filter((part) => part.length > 2);
  const haystack = people.toLowerCase();
  if (tokens.some((part) => haystack.includes(part.toLowerCase()))) return "i-was-there";
  return "someone-else";
}

interface IncidentBucket {
  date: string;
  place: string[];
  what: string[];
  people: string[];
}

function parseIncidents(
  lines: string[],
  petitioner: string,
  values: Record<string, string>,
  present: Set<string>,
): void {
  const buckets = new Map<number, IncidentBucket>();
  let slot = 0;
  let mode: "idle" | "place" | "what" | "people" = "idle";
  const ensure = (next: number): IncidentBucket => {
    const existing = buckets.get(next);
    if (existing) return existing;
    const created: IncidentBucket = { date: "", place: [], what: [], people: [] };
    buckets.set(next, created);
    return created;
  };
    for (const raw of lines) {
      if (isHeaderLine(raw)) continue;
      const line = stripChrome(raw.trim());
      if (!line || isHeaderLine(line)) continue;
      if (/Continued on Attachment/i.test(line)) {
        mode = "idle";
        continue;
      }
    const dateMatch = line.match(/^Date of\s+\S*ncident\s*(?:#\s*(\d))?\s*:\s*(.*)$/i);
    if (dateMatch) {
      const explicit = dateMatch[1] ? Number(dateMatch[1]) : 0;
      const next = explicit || slot + 1;
      if (next >= 1 && next <= MAX_PDF_INCIDENTS) {
        slot = next;
        ensure(slot).date = dateMatch[2] ?? "";
        mode = "idle";
      }
      continue;
    }
    if (!slot || !buckets.has(slot)) continue;
    const bucket = ensure(slot);
    const placeMatch = line.match(/^Place of\s+\S*ncident\s*(?:#\s*\d\s*)?:\s*(.*)$/i);
    if (placeMatch) {
      bucket.place = placeMatch[1] ? [placeMatch[1]] : [];
      mode = "place";
      continue;
    }
    const whatMatch = line.match(/^Description of\s+\S*ncident\s*:\s*(.*)$/i);
    if (whatMatch) {
      bucket.what = whatMatch[1] ? [whatMatch[1]] : [];
      mode = "what";
      continue;
    }
    if (/must include your own name if you were present/i.test(line)) {
      const after = line.split(/must include your own name if you were present\s*:?\s*/i)[1] ?? "";
      bucket.people = after.trim() ? [after.trim()] : [];
      mode = "people";
      continue;
    }
    if (/^List the names of all/i.test(line) || /^I am asking the Court/i.test(line) || /^\d+\.\s+I am asking/i.test(line)) {
      mode = "idle";
      continue;
    }
    if (mode === "idle" || blankish(line) || isOcrSoup(line)) continue;
    if (mode === "place") bucket.place.push(line);
    else if (mode === "what") bucket.what.push(line);
    else bucket.people.push(line);
  }
  for (const [index, bucket] of buckets) {
    const when = splitWhen(bucket.date);
    const place = bucket.place.join(" ").replace(/\s+/g, " ").trim();
    const whatJoined = bucket.what.join(" ").replace(/\s+/g, " ").trim();
    const peopleJoined = bucket.people.join(" ").replace(/\s+/g, " ").trim();
    const what = isOcrSoup(whatJoined) ? "" : whatJoined;
    const people = usablePeople(peopleJoined);
    setText(`Inc${index}Date`, when.date, values, present);
    if (when.time) setText(`Inc${index}Time`, when.time, values, present);
    else if (!present.has(`Inc${index}Time`)) {
      values[`Inc${index}Time`] = "";
      present.add(`Inc${index}Time`);
    }
    setText(`Inc${index}Place`, place, values, present);
    setText(`Inc${index}What`, what, values, present);
    setText(`Inc${index}People`, people, values, present);
    if (!present.has(`Inc${index}Presence`)) {
      const presence = inferPresence(blankish(people) ? "" : people, petitioner);
      if (presence) {
        values[`Inc${index}Presence`] = presence;
        present.add(`Inc${index}Presence`);
      }
    }
  }
}

function parseCountyAndNames(lines: string[], values: Record<string, string>, present: Set<string>): string {
  const joined = lines.join("\n");
  const countyMatch = joined.match(/COUNTY OF\s+([^\n)]+)/i);
  if (countyMatch?.[1]) setText("County", titleCounty(countyMatch[1]), values, present);
  const petitioner = lineBefore(lines, /Petitioner\s*\(\s*Your Name\s*\)/i);
  if (petitioner || lines.some((line) => /Petitioner\s*\(\s*Your Name\s*\)/i.test(line))) {
    setText("PetitionerName", petitioner, values, present);
  }
  const respondent = lineBefore(lines, /Respondent\s*\([^)\n]*Person to be/i);
  if (respondent || lines.some((line) => /Respondent\s*\([^)\n]*Person to be/i.test(line))) {
    setText("RespondentName", respondent, values, present);
  }
  return petitioner;
}

function parseAgeAddressAndCases(text: string, values: Record<string, string>, present: Set<string>): void {
  const age = text.match(/How old is the Respondent\??\s*([^\n]{0,80})/i);
  if (age?.[1]) {
    const beforeYears = age[1].replace(/\byears?\s*old\b[\s\S]*$/i, "");
    const digits = beforeYears.match(/\d{1,3}/);
    setText("RespondentAge", digits && !blankish(beforeYears) ? digits[0] : "", values, present);
  }
  const caseStart = text.search(/Case Name/i);
  if (caseStart >= 0) {
    const rest = text.slice(caseStart);
    const end = rest.search(/Continued on Attachment|If you and Respondent attend|same school/i);
    const block = (end > 0 ? rest.slice(0, end) : rest.slice(0, 500))
      .split("\n")
      .slice(1)
      .filter((line) => !isHeaderLine(line) && !blankish(line))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!present.has("OtherCase")) {
      if (!block || /^none\b/i.test(block)) {
        values.OtherCase = "no";
        present.add("OtherCase");
      } else {
        values.OtherCase = "yes";
        values.OtherCaseNote = block.slice(0, 500);
        present.add("OtherCase");
        present.add("OtherCaseNote");
      }
    }
  }
  const schoolStart = text.search(/same school/i);
  if (schoolStart >= 0 && !present.has("SameSchool")) {
    const rest = text.slice(schoolStart);
    const end = rest.search(/\n\s*5\s*[.;:,]\s|\n\s*(?:5\S?\s+)?This case is filed/i);
    const block = (end > 0 ? rest.slice(0, end) : rest.slice(0, 300))
      .split("\n")
      .slice(1)
      .map((line) => stripChrome(line))
      .filter(
        (line) =>
          line.length > 0 &&
          !isHeaderLine(line) &&
          !blankish(line) &&
          !/school corporation|please list the school|attend the same school|^corporation\.?$/i.test(line),
      )
      .join(" ")
      .trim();
    values.SameSchool = block ? "yes" : "no";
    present.add("SameSchool");
  }
  if (!present.has("PublicAddressComfort")) {
    const start = text.search(/public mailing address/i);
    if (start >= 0) {
      const rest = text.slice(start, start + 900);
      const end = rest.search(/This address will not be kept secret|The Respondent has committed the following|\n\s*7\.\s/i);
      const block = (end > 0 ? rest.slice(0, end) : rest)
        .split("\n")
        .slice(1)
        .map((line) => stripChrome(line))
        .filter((line) => {
          if (!line || isHeaderLine(line) || blankish(line)) return false;
          if (/\bP\.?O\.?\s*Box\b/i.test(line)) return true;
          return !/confidential|PO-0104|kept secret|Attorney General|Address Confidentiality/i.test(line);
        })
        .join(" ");
      if (/\bnot comfortable\b/i.test(block)) {
        values.PublicAddressComfort = "no";
        present.add("PublicAddressComfort");
      } else if (/\bP\.?O\.?\s*Box\b/i.test(block) || /\d{2,}\s+[A-Za-z]/.test(block)) {
        values.PublicAddressComfort = "yes";
        present.add("PublicAddressComfort");
      }
    }
  }
}

function parseKnowledge(text: string, values: Record<string, string>, present: Set<string>): void {
  if (present.has("Knowledge")) return;
  const personal = boxState(text, text.search(/on the basis of my own personal knowledge/i));
  const beliefIndex = text.search(/informed and believe that the facts/i);
  const belief = beliefIndex >= 0 ? boxState(text, beliefIndex) : "missing";
  if (personal === "yes" && belief === "yes") {
    values.Knowledge = "both";
    present.add("Knowledge");
  } else if (personal === "yes") {
    values.Knowledge = "personal";
    present.add("Knowledge");
  } else if (belief === "yes") {
    values.Knowledge = "information-belief";
    present.add("Knowledge");
  }
}

const CHECK_BOXES: { name: string; pattern: RegExp }[] = [
  { name: "GroundDomestic", pattern: /victim of domestic or family violence/i },
  { name: "GroundSexOffense", pattern: /victim of a sex offense/i },
  { name: "GroundStalking", pattern: /victim of stalking/i },
  { name: "GroundHarassment", pattern: /victim of repeated acts of harassment/i },
  { name: "RelSpouse", pattern: /the Respondent is my spouse/i },
  { name: "RelFormerSpouse", pattern: /the Respondent used to be my spouse/i },
  { name: "RelResided", pattern: /resided together in an intimate relationship/i },
  { name: "RelChild", pattern: /have a child in common/i },
  { name: "RelDating", pattern: /are dating, or have dated/i },
  { name: "RelSexual", pattern: /engaged in a sexual\s+relationship/i },
  { name: "RelBlood", pattern: /related by blood or adoption/i },
  { name: "RelMarriage", pattern: /related by marriage/i },
  { name: "RelGuardian", pattern: /the Respondent is, or used to be, my guardian/i },
  { name: "RelWard", pattern: /the Respondent is, or used to be, my ward/i },
  { name: "RelCustodian", pattern: /the Respondent is, or used to be, my custodian/i },
  { name: "RelFoster", pattern: /the Respondent is, or used to be, my foster parent/i },
  { name: "RelMinorChild", pattern: /minor child of a person in one of the types of relationships/i },
  { name: "RelAdopted", pattern: /adopted the child of the respondent/i },
  { name: "RelNotFamily", pattern: /has committed stalking against me|has committed a sex offense against me|has committed repeated acts of harassment against me/i },
  { name: "ActAttemptedHarm", pattern: /the Respondent attempted to cause physical harm to me/i },
  { name: "ActThreatenedHarm", pattern: /the Respondent threatened to cause physical harm to me/i },
  { name: "ActCausedHarm", pattern: /the Respondent did cause physical harm to me/i },
  { name: "ActFear", pattern: /the Respondent placed me in fear of physical harm/i },
  { name: "ActForcedSex", pattern: /involuntarily engage in sexual activity/i },
  { name: "ActStalking", pattern: /the Respondent committed stalking against me/i },
  { name: "ActSexOffense", pattern: /the Respondent committed a sex offense against me/i },
  { name: "ActAnimal", pattern: /act of animal cruelty/i },
  { name: "ActHarassment", pattern: /the Respondent committed repeated acts of harassment against me/i },
  { name: "VenueRespondent", pattern: /the Respondent lives in this county/i },
  { name: "VenueAct", pattern: /happened in this county/i },
  { name: "VenuePetitioner", pattern: /I\s?live in this county/i },
  { name: "ReliefNoViolenceMe", pattern: /Prohibit the Respondent from committing, or threatening to commit, acts of[\s\S]{0,120}?against me/i },
  { name: "ReliefNoViolenceFamily", pattern: /against my family or household members, whose names/i },
  { name: "ReliefNoTracking", pattern: /using a tracking device/i },
  { name: "ReliefNoContact", pattern: /harassing, annoying, telephoning, contacting/i },
  { name: "ReliefStayAwayMe", pattern: /stay away from my residence/i },
  { name: "ReliefStayAwayFamily", pattern: /stay away from the following location/i },
  { name: "ReliefIndefinite", pattern: /effective indefinitely/i },
  { name: "ReliefEvict", pattern: /Evict the Respondent from my residence/i },
  { name: "ReliefPossessionHome", pattern: /The residence located at/i },
  { name: "ReliefPossessionVehicle", pattern: /automobile\/other motor vehicle/i },
  { name: "ReliefPossessionItems", pattern: /Other necessary personal items/i },
  { name: "ReliefProtectAnimal", pattern: /disposing of the animal/i },
  { name: "ReliefExclusiveAnimal", pattern: /exclusive possession, care, custody/i },
  { name: "ReliefOtherSafety", pattern: /additional relief necessary to provide for my safety/i },
  { name: "ReliefParentingArrangements", pattern: /arrangements for parenting time/i },
  { name: "ReliefParentingSupervised", pattern: /parenting time be supervised/i },
  { name: "ReliefParentingDeny", pattern: /Deny the Respondent parenting time/i },
  { name: "ReliefAttorneyFees", pattern: /pay my attorney fees/i },
  { name: "ReliefRent", pattern: /pay rent for my residence/i },
  { name: "ReliefMortgage", pattern: /payment on a mortgage/i },
  { name: "ReliefChildSupport", pattern: /pay child support/i },
  { name: "ReliefMaintenance", pattern: /pay support\/maintenance/i },
  { name: "ReliefReimburse", pattern: /reimburse me for expenses/i },
  { name: "ReliefOtherCosts", pattern: /Other costs or fees I have/i },
  { name: "ReliefNoFirearms", pattern: /using or possessing a firearm/i },
  { name: "ReliefSurrenderWeapons", pattern: /surrender the following firearm/i },
  { name: "ReliefPhoneNumber", pattern: /wireless service provider to transfer/i },
];

/** Official PO-0100 (rev. 07/2026) wording, including a flat or scanned copy with no AcroForm. */
export function parseLooseAnchors(
  text: string,
  values: Record<string, string> = {},
  present: Set<string> = new Set(),
): FieldRecord {
  const normalized = normalizeFormText(text);
  const lines = normalized.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
  const petitioner = parseCountyAndNames(lines, values, present);
  for (const box of CHECK_BOXES) applyBox(normalized, box.pattern, box.name, values, present);
  parseAgeAddressAndCases(normalized, values, present);
  parseIncidents(lines, values.PetitionerName || petitioner, values, present);
  parseKnowledge(normalized, values, present);
  parseFormDetails(normalized, lines, values, present);
  return { values, present };
}

const DETAIL_STOP =
  /^(?:[a-z]\.\s*)?(?:\[X\]\s*|_*[Xx✓✔]_*\s+|_{2,}\s*)?(?:Prohibit|Order|Evict|Require|Deny|The residence|An automobile|Other necessary|Specify|Please complete|NOTE|Example|Animal \d|Age\/Type|Additional|Wireless|Current Account|Telephone|Continued|Size|Color)/i;

/** Text written after a form anchor, up to the next form line. Underscores are blank lines. */
function textAfter(text: string, from: number, nameLineOnly = false): string {
  const rest = text.slice(from, from + 900);
  const rows = rest.split("\n");
  const kept: string[] = [];
  for (let index = 0; index < rows.length && index < 7; index += 1) {
    const raw = stripChrome(rows[index] ?? "").trim();
    if (index > 0) {
      if (!raw) continue;
      if (isHeaderLine(raw)) continue;
      if (DETAIL_STOP.test(raw)) break;
    }
    kept.push(raw);
    if (nameLineOnly) break;
  }
  return kept
    .join(" ")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s;:.,]+|[\s;:.,]+$/g, "")
    .trim();
}

/** Caption court, signature block, and the blank lines under relief requests. */
function parseFormDetails(text: string, lines: string[], values: Record<string, string>, present: Set<string>): void {
  const caption = lines.slice(0, 20).join("\n").match(/\bIN THE\s+([^\n]*?)\s*COURT(?![A-Za-z])/);
  if (caption) setText("CourtName", (caption[1] ?? "").replace(/_+/g, " "), values, present);
  const dateMatches = [...text.matchAll(/\bDATE:[ \t]*([^\n]*)/g)];
  const lastDate = dateMatches[dateMatches.length - 1];
  if (lastDate) {
    const raw = (lastDate[1] ?? "").replace(/PETITIONER.*$/i, "").replace(/_+/g, " ");
    setText("SignDate", raw, values, present);
  }
  const nameIndex = lines.findIndex((line) => /PETITIONER\s*\(\s*Type or print name\s*\)/i.test(line));
  if (nameIndex >= 0) {
    const inline = (lines[nameIndex] ?? "").split(/PETITIONER\s*\(/i)[0] ?? "";
    let name = blankish(inline) ? "" : inline;
    for (let earlier = nameIndex - 1; !name && earlier >= Math.max(0, nameIndex - 3); earlier -= 1) {
      const candidate = lines[earlier] ?? "";
      if (/PETITIONER\s*\(\s*Signature/i.test(candidate)) break;
      if (isHeaderLine(candidate) || blankish(candidate)) continue;
      name = candidate.replace(/_+/g, " ");
    }
    setText("SignName", name, values, present);
  }
  for (const detail of DETAIL_RELIEF) {
    const boxAt = text.search(detail.box);
    if (boxAt < 0) continue;
    const after = text.slice(boxAt);
    const anchor = after.match(detail.anchor);
    if (!anchor || anchor.index === undefined || anchor.index > 1500) continue;
    const start = boxAt + anchor.index + anchor[0].length;
    setText(detail.name, textAfter(text, start, detail.nameLineOnly), values, present);
  }
}

function asYesNo(value: string | undefined): YesNoUnsure {
  const text = restored(value).toLowerCase();
  if (text === "yes" || text === "no" || text === "unsure") return text;
  return "";
}

function asPresence(value: string | undefined): Presence {
  const text = restored(value);
  if (text === "i-was-there" || text === "someone-else" || text === "unsure") return text;
  return "";
}

function asKnowledge(value: string | undefined): Petition["knowledge"] {
  const text = restored(value);
  if (text === "personal" || text === "information-belief" || text === "both") return text;
  return "";
}

function incidentHasContent(incident: Incident): boolean {
  return Boolean(
    incident.date || incident.timeOfDay || incident.place || incident.description || incident.peoplePresent,
  );
}

export interface RecordToPetitionOptions {
  trackReads?: boolean;
}

export function recordToPetition(
  record: FieldRecord,
  label = "Uploaded petition",
  options: RecordToPetitionOptions = {},
): Petition {
  const value = (name: string) => record.values[name] ?? "";
  const relationship = RELATION_FIELDS.find((field) => yes(value(field.name)))?.id ?? "";
  const grounds = GROUND_FIELDS.filter((field) => yes(value(field.name))).map((field) => field.id);
  const acts = ACT_FIELDS.filter((field) => yes(value(field.name))).map((field) => field.id);
  const relief = RELIEF_FIELDS.filter((field) => yes(value(field.name))).map((field) => field.id);
  const incidents: Incident[] = [];
  for (let index = 0; index < MAX_PDF_INCIDENTS; index += 1) {
    const n = index + 1;
    const incident = blankIncident(`upload-${n}`);
    incident.date = restored(value(`Inc${n}Date`));
    incident.timeOfDay = restored(value(`Inc${n}Time`));
    incident.place = restored(value(`Inc${n}Place`));
    incident.description = restored(value(`Inc${n}What`));
    incident.peoplePresent = restored(value(`Inc${n}People`));
    incident.presence = asPresence(value(`Inc${n}Presence`));
    incident.affidavit = yes(value(`Inc${n}Affidavit`));
    if (incidentHasContent(incident)) incidents.push(incident);
  }
  if (incidents.length === 0) incidents.push(blankIncident("upload-1"));
  const petition = emptyPetition();
  petition.practiceLabel = label;
  petition.petitionerName = restored(value("PetitionerName"));
  petition.respondentName = restored(value("RespondentName"));
  petition.respondentAge = restored(value("RespondentAge"));
  petition.relationship = relationship;
  petition.relationshipDetail = restored(value("RelationshipDetail"));
  petition.grounds = grounds;
  petition.acts = acts;
  petition.incidents = incidents;
  petition.relief = relief;
  petition.county = restored(value("County"));
  petition.venuePetitionerLives = yes(value("VenuePetitioner"));
  petition.venueRespondentLives = yes(value("VenueRespondent"));
  petition.venueActHappened = yes(value("VenueAct"));
  petition.venueUnsure = yes(value("VenueUnsure"));
  petition.protectedPeopleCount = restored(value("ProtectedPeopleCount"));
  petition.otherCaseNote = restored(value("OtherCaseNote"));
  petition.publicAddressComfort = asYesNo(value("PublicAddressComfort"));
  petition.otherCase = asYesNo(value("OtherCase"));
  petition.sameSchool = asYesNo(value("SameSchool"));
  petition.knowledge = asKnowledge(value("Knowledge"));
  petition.willUseCorrectLegalName = yes(value("CorrectLegalName"));
  petition.indefiniteOrderReady = yes(value("IndefiniteReady"));
  const details: FormDetails = {};
  if (record.present.has("CourtName")) details.courtName = restored(value("CourtName"));
  if (record.present.has("SignDate")) details.signDate = restored(value("SignDate"));
  if (record.present.has("SignName")) details.signName = restored(value("SignName"));
  for (const detail of DETAIL_RELIEF) {
    if (!record.present.has(detail.name)) continue;
    details.reliefDetails = { ...details.reliefDetails, [detail.id]: restored(value(detail.name)) };
  }
  if (Object.keys(details).length > 0) petition.formDetails = details;
  if (options.trackReads) {
    petition.readFieldNames = [...record.present];
    petition.formRecognized = keyFieldCount(record) >= RECOGNITION_MIN;
    if (petition.respondentName.trim().length >= 2) petition.willUseCorrectLegalName = true;
  }
  return petition;
}

export function nameForLabel(label: string): string | undefined {
  return LABEL_TO_NAME.get(label.trim().toLowerCase());
}

export function labelForName(name: string): string {
  return NAME_TO_LABEL.get(name) ?? name;
}

export function sourceConfidence(source: ReadSource): ReadConfidence {
  if (source === "form-field") return "high";
  if (source === "text") return "medium";
  if (source === "ocr" || source === "ai") return "low";
  return "none";
}

export function readingsFromRecord(record: FieldRecord, source: ReadSource): ReadField[] {
  const confidence = sourceConfidence(source);
  return ALL_FIELD_NAMES.map((name) => {
    const found = record.present.has(name);
    return {
      name,
      label: labelForName(name),
      value: found ? (record.values[name] ?? "") : "",
      source: found ? source : "missing",
      confidence: found ? confidence : "none",
    };
  });
}

export function mergeRecords(primary: FieldRecord, secondary: FieldRecord, primarySource: ReadSource, secondarySource: ReadSource): {
  record: FieldRecord;
  readings: ReadField[];
} {
  const values: Record<string, string> = {};
  const present = new Set<string>();
  const readings: ReadField[] = [];
  for (const name of ALL_FIELD_NAMES) {
    const primaryHas = primary.present.has(name);
    const secondaryHas = secondary.present.has(name);
    const primaryValue = primary.values[name] ?? "";
    // A blank read of a form detail (court, signature, relief lines) still counts as read.
    const keepBlank = DETAIL_NAMES.has(name) && !primaryHas;
    const useSecondary =
      secondaryHas && (!primaryHas || primaryValue.trim() === "") && ((secondary.values[name] ?? "").trim() !== "" || keepBlank);
    if (useSecondary) {
      values[name] = secondary.values[name] ?? "";
      present.add(name);
      readings.push({
        name,
        label: labelForName(name),
        value: values[name],
        source: secondarySource,
        confidence: sourceConfidence(secondarySource),
      });
    } else if (primaryHas) {
      values[name] = primaryValue;
      present.add(name);
      readings.push({
        name,
        label: labelForName(name),
        value: primaryValue,
        source: primarySource,
        confidence: sourceConfidence(primarySource),
      });
    } else {
      readings.push({
        name,
        label: labelForName(name),
        value: "",
        source: "missing",
        confidence: "none",
      });
    }
  }
  return { record: { values, present }, readings };
}

export function missingCoreLabels(record: FieldRecord): string[] {
  const missing: string[] = [];
  for (const name of CORE_FIELDS) {
    if (!record.present.has(name)) missing.push(labelForName(name));
  }
  const groundFound = GROUND_FIELDS.some((field) => record.present.has(field.name));
  if (!groundFound) missing.push("Ground checkboxes in paragraph 1");
  const relationshipFound = RELATION_FIELDS.some((field) => record.present.has(field.name));
  if (!relationshipFound) missing.push("Relationship lines in paragraph 2");
  return missing;
}

export function fieldCoverageCount(): { mapped: number; incidentSlots: number } {
  return { mapped: ALL_FIELD_NAMES.length, incidentSlots: MAX_PDF_INCIDENTS };
}

export function recordFromReadings(readings: ReadField[]): FieldRecord {
  const values: Record<string, string> = {};
  const present = new Set<string>();
  for (const field of readings) {
    if (field.source === "missing" && field.value.trim() === "") continue;
    values[field.name] = field.value;
    present.add(field.name);
  }
  return { values, present };
}

/** Fill gaps in primary from secondary, keeping each field's own source, confidence, and box. */
export function mergeReadings(primary: ReadField[], secondary: ReadField[]): ReadField[] {
  const byName = new Map(secondary.map((field) => [field.name, field]));
  return primary.map((field) => {
    const other = byName.get(field.name);
    if (!other || other.source === "missing") return field;
    const empty = field.source === "missing" || field.value.trim() === "";
    if (empty && (other.value.trim() !== "" || field.source === "missing")) return other;
    return field;
  });
}

export function applyFieldEdits(readings: ReadField[], edits: Record<string, string>): ReadField[] {
  return readings.map((field) => (field.name in edits ? { ...field, value: edits[field.name] ?? "" } : field));
}
