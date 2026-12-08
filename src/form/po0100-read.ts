import type { FieldRecord } from "../import/fields";
import type { OtherCase } from "./answers";
import { caseNote, weaponsNote } from "./po0100-check";
import { TEXT_GROUPS } from "./po0100-values";

/** A field only this app's filled PO-0100 has. Its presence means the file came from here. */
const MARKER = "RelLifetimeOffense";

const DETAIL_SOURCE: Record<string, string> = {
  DetailNoViolenceFamily: "FamilyNames",
  DetailStayAwayFamily: "FamilyPlaces",
  DetailVehicle: "Vehicle",
  DetailPersonalItems: "PersonalItems",
  DetailProtectAnimal: "ProtectAnimal1Name",
  DetailExclusiveAnimal: "ExclusiveAnimal1Name",
  DetailOtherSafety: "OtherSafety",
  DetailPhoneNumber: "Phone1NumberUser",
};

/**
 * The paper has no "did you see it" line, so this follows the upload reader's own rule: you were
 * there when your name is on the people line.
 */
export function presenceFromPeople(people: string, petitioner: string): string {
  if (!people.trim()) return "";
  const tokens = petitioner.split(/[^\p{L}]+/u).filter((part) => part.length > 2);
  const haystack = people.toLowerCase();
  return tokens.some((part) => haystack.includes(part.toLowerCase())) ? "i-was-there" : "someone-else";
}

export function isFilledByThisApp(record: FieldRecord): boolean {
  return record.present.has(MARKER);
}

/**
 * Adds the field names the upload reader knows to the fields of a PO-0100 filled here. Lines of one
 * answer are joined back together, and paper-only lines become the reader's answers. Any other PDF
 * is returned unchanged.
 */
export function readerRecord(record: FieldRecord): FieldRecord {
  if (!isFilledByThisApp(record)) return record;
  const values = { ...record.values };
  const present = new Set(record.present);
  const get = (name: string) => (values[name] ?? "").trim();
  const set = (name: string, value: string) => {
    values[name] = value;
    present.add(name);
  };
  const on = (name: string) => get(name) === "yes";

  for (const [base, names] of TEXT_GROUPS) {
    if (names.length < 2) continue;
    set(base, names.map(get).filter(Boolean).join(" "));
  }
  for (const [detail, source] of Object.entries(DETAIL_SOURCE)) set(detail, get(source));
  set("DetailSurrenderWeapons", weaponsNote(Array.from({ length: 6 }, (_, index) => get(`Weapon${index + 1}`))));
  set("RelationshipDetail", get("RelationshipDetail") || get("RelationshipDetailMarriage"));
  set("RelNotFamily", on("NotFamilyStalking") || on("NotFamilySexOffense") || on("NotFamilyHarassment") ? "yes" : "no");

  const personal = on("KnowledgePersonal");
  const belief = on("KnowledgeBelief");
  if (personal || belief) set("Knowledge", personal && belief ? "both" : personal ? "personal" : "information-belief");

  const rows: OtherCase[] = Array.from({ length: 5 }, (_, index) => ({
    name: get(`Case${index + 1}Name`),
    number: get(`Case${index + 1}Number`),
    countyState: get(`Case${index + 1}CountyState`),
  }));
  const note = caseNote(rows);
  set("OtherCase", note ? "yes" : "no");
  if (note) set("OtherCaseNote", note);
  set("SameSchool", get("SchoolName") ? "yes" : "no");
  for (let slot = 1; slot <= 3; slot += 1) {
    const presence = presenceFromPeople(get(`Inc${slot}People`), get("PetitionerName"));
    if (presence) set(`Inc${slot}Presence`, presence);
  }
  const conviction = ["OffenseCauseNumber", "OffenseCourt", "OffenseState", "OffenseConvictionDate"].every((name) => get(name));
  set("IndefiniteReady", on(MARKER) && conviction ? "yes" : "no");
  return { values, present };
}
