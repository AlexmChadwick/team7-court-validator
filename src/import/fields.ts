import { blankIncident, emptyPetition } from "../domain/petition";
import type {
  ActType,
  Ground,
  Incident,
  Petition,
  Presence,
  Relationship,
  ReliefId,
  YesNoUnsure,
} from "../domain/types";

export const MAX_PDF_INCIDENTS = 3;

export type ReadSource = "form-field" | "text" | "ocr" | "missing";
export type ReadConfidence = "high" | "medium" | "low" | "none";

export interface ReadField {
  name: string;
  label: string;
  value: string;
  source: ReadSource;
  confidence: ReadConfidence;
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

export const ALL_FIELD_NAMES: string[] = [
  ...TEXT_FIELDS.map((field) => field.name),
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

const CORE_FIELDS = [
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

/** Official PO-0100 wording, for a printed or flattened copy that has no AcroForm. */
export function parseLooseAnchors(
  text: string,
  values: Record<string, string> = {},
  present: Set<string> = new Set(),
): FieldRecord {
  const marked = (pattern: RegExp, name: string) => {
    if (present.has(name)) return;
    if (pattern.test(text)) {
      values[name] = "yes";
      present.add(name);
    }
  };
  marked(/\[(?:X|x)\][^\n]{0,90}victim of domestic or family violence/i, "GroundDomestic");
  marked(/\[(?:X|x)\][^\n]{0,90}victim of a sex offense/i, "GroundSexOffense");
  marked(/\[(?:X|x)\][^\n]{0,90}victim of stalking/i, "GroundStalking");
  marked(/\[(?:X|x)\][^\n]{0,90}repeated acts of harassment/i, "GroundHarassment");
  marked(/\[(?:X|x)\][^\n]{0,80}Respondent is my spouse/i, "RelSpouse");
  const date = text.match(/Date of Incident\s+1?:\s*(.+)/i) ?? text.match(/Date of Incident:\s*(.+)/i);
  if (date && !present.has("Inc1Date")) {
    values.Inc1Date = date[1].trim();
    present.add("Inc1Date");
  }
  const place = text.match(/Place of Incident\s+1?:\s*(.+)/i) ?? text.match(/Place of Incident:\s*(.+)/i);
  if (place && !present.has("Inc1Place")) {
    values.Inc1Place = place[1].trim();
    present.add("Inc1Place");
  }
  return { values, present };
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

export function recordToPetition(record: FieldRecord, label = "Uploaded petition"): Petition {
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
  return petition;
}

export function nameForLabel(label: string): string | undefined {
  return LABEL_TO_NAME.get(label.trim().toLowerCase());
}

export function labelForName(name: string): string {
  return NAME_TO_LABEL.get(name) ?? name;
}

export function readingsFromRecord(record: FieldRecord, source: ReadSource): ReadField[] {
  const confidence: ReadConfidence =
    source === "form-field" ? "high" : source === "text" ? "medium" : source === "ocr" ? "low" : "none";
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
    const useSecondary = secondaryHas && (!primaryHas || primaryValue.trim() === "") && (secondary.values[name] ?? "").trim() !== "";
    if (useSecondary) {
      values[name] = secondary.values[name] ?? "";
      present.add(name);
      readings.push({
        name,
        label: labelForName(name),
        value: values[name],
        source: secondarySource,
        confidence: secondarySource === "ocr" ? "low" : "medium",
      });
    } else if (primaryHas) {
      values[name] = primaryValue;
      present.add(name);
      readings.push({
        name,
        label: labelForName(name),
        value: primaryValue,
        source: primarySource,
        confidence: primarySource === "form-field" ? "high" : primarySource === "text" ? "medium" : "low",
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
