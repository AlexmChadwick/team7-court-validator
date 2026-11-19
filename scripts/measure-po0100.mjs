// Measures where each blank line and check line sits on the official PO-0100 (rev. 07/2026)
// and writes src/form/po0100-layout.ts. The official PDF has no fillable fields, so the app adds
// its own fields on top of these printed blanks. The printed text of the form is never changed.
//
// Usage: node scripts/measure-po0100.mjs [blank.pdf]
// Reads test/fixtures/po0100/po0100-blank.pdf by default. Run it again only if the form changes.
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";

if (!Promise.withResolvers) {
  Promise.withResolvers = function withResolvers() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

const input = path.resolve(process.argv[2] ?? "test/fixtures/po0100/po0100-blank.pdf");
const output = path.resolve("src/form/po0100-layout.ts");

const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const pdf = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(input)) }).promise;
const items = [];
for (let p = 1; p <= pdf.numPages; p += 1) {
  const page = await pdf.getPage(p);
  const content = await page.getTextContent();
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    items.push({ page: p, str: item.str, x: item.transform[4], y: item.transform[5], w: item.width });
  }
}
await pdf.cleanup();

const metrics = await (await PDFDocument.create()).embedFont(StandardFonts.TimesRoman);
const measure = (text) => metrics.widthOfTextAtSize(text, 12);

function find(page, match, nth = 0) {
  const found = items.filter((item) => item.page === page && (typeof match === "string" ? item.str === match : match.test(item.str)));
  const item = found[nth];
  if (!item) throw new Error(`No text on page ${page} matches ${match} (#${nth})`);
  return item;
}

/** The x and width of the run-th group of underscores inside a text item. */
function runBox(item, run) {
  const runs = [...item.str.matchAll(/_+/g)];
  const hit = runs[run];
  if (!hit || hit.index === undefined) throw new Error(`No blank #${run} in "${item.str}"`);
  const scale = item.w / measure(item.str);
  const x = item.x + measure(item.str.slice(0, hit.index)) * scale;
  const w = measure(hit[0]) * scale;
  return { x, w };
}

const RIGHT = 522;
const fields = [];

function text(name, page, match, opts = {}) {
  const item = find(page, match, opts.nth ?? 0);
  const box = opts.x !== undefined ? { x: opts.x, w: (opts.right ?? RIGHT) - opts.x } : runBox(item, opts.run ?? 0);
  const right = opts.right ?? box.x + box.w;
  fields.push({ name, kind: "text", page, x: box.x, y: item.y - 2, w: right - box.x, h: 12 });
}

function check(name, page, match, opts = {}) {
  const item = find(page, match, opts.nth ?? 0);
  const box = opts.x !== undefined ? { x: opts.x, w: opts.w ?? 18 } : runBox(item, opts.run ?? 0);
  fields.push({ name, kind: "check", page, x: box.x, y: item.y - 1.5, w: Math.min(box.w, 30), h: 11 });
}

// Page 1: caption, paragraph 1, paragraph 2.a
text("CourtName", 1, /^IN THE _+ COURT/);
text("CourtNumber", 1, /^IN THE _+ COURT/, { run: 1 });
text("CourtDivision", 1, /^\(_+DIVISION/);
text("CourtRoom", 1, /^\(_+DIVISION/, { run: 1 });
text("County", 1, /^COUNTY OF _+/);
text("CaseNumber", 1, /^CASE NO\. _+/);
text("PetitionerName", 1, /^_{20,},$/, { nth: 0 });
text("RespondentName", 1, /^_{20,},$/, { nth: 1 });
check("GroundDomestic", 1, "___a.");
check("GroundSexOffense", 1, "___b.");
check("GroundStalking", 1, "___c.");
check("GroundHarassment", 1, "___d.");
check("RelSpouse", 1, "_", { x: 162, w: 18 });
check("RelFormerSpouse", 1, /^___ the Respondent used to be my spouse/);
check("RelResided", 1, /^___ the Respondent and I resided together/);
check("RelChild", 1, /^___ the Respondent and I have a child/);
check("RelDating", 1, /^___ the Respondent and I are dating/);
check("RelSexual", 1, /^___ the Respondent and I are, or have been, engaged/);
check("RelBlood", 1, /^___ the Respondent and I are related by blood/);
text("RelationshipDetail", 1, /^Respondent is my _+;$/, { nth: 0 });
check("RelMarriage", 1, /^___ the Respondent and I are, or used to be, related by marriage/);
text("RelationshipDetailMarriage", 1, /^Respondent is my _+;$/, { nth: 1 });
check("RelGuardian", 1, /^___ the Respondent is, or used to be, my guardian/);
check("RelWard", 1, /^___ the Respondent is, or used to be, my ward/);
check("RelCustodian", 1, /^___ the Respondent is, or used to be, my custodian/);
check("RelFoster", 1, /^___ the Respondent is, or used to be, my foster parent/);
check("RelMinorChild", 1, /^___ I am a minor child/);

// Page 2: rest of paragraph 2, paragraphs 3 to 6
check("RelAdopted", 2, /^___ I have adopted the child/);
check("RelLifetimeOffense", 2, /^___ I am the victim of a sex or violent offense/);
text("OffenseCauseNumber", 2, /^Respondent in cause number _+/);
text("OffenseCourt", 2, /^_+ Court in the state of _+\.$/);
text("OffenseState", 2, /^_+ Court in the state of _+\.$/, { run: 1 });
text("OffenseConvictionDate", 2, /^The date of conviction was _+/);
check("NotFamilyStalking", 2, /^___the Respondent has committed stalking/);
check("NotFamilySexOffense", 2, /^___the Respondent has committed a sex offense/);
check("NotFamilyHarassment", 2, /^___the Respondent has committed repeated acts/);
text("RespondentAge", 2, /^How old is the Respondent\? _+/);
for (let row = 0; row < 5; row += 1) {
  const line = /^_{60,}$/;
  const n = row + 1;
  text(`Case${n}Name`, 2, line, { nth: row, x: 126, right: 230 });
  text(`Case${n}Number`, 2, line, { nth: row, x: 234, right: 410 });
  text(`Case${n}CountyState`, 2, line, { nth: row, x: 414, right: RIGHT });
}
check("CasesAttachment4a", 2, /^_____ Continued on Attachment 4a/);
text("SchoolName", 2, /^_{60,}$/, { nth: 5 });
check("VenueRespondent", 2, /^_____ a\. the Respondent lives/);
check("VenueAct", 2, /^_____ b\. the incident/);
check("VenuePetitioner", 2, /^_____ c\. I live/);

// Page 3: paragraph 6 lines, paragraph 7, incidents 1 and 2
text("PublicAddress", 3, /^_{60,}$/, { nth: 0 });
text("PublicAddressLine2", 3, /^_{60,}$/, { nth: 1 });
check("ActAttemptedHarm", 3, /^___ the Respondent attempted/);
check("ActThreatenedHarm", 3, /^___ the Respondent threatened/);
check("ActCausedHarm", 3, /^___ the Respondent did cause/);
check("ActFear", 3, /^___ the Respondent placed me in fear/);
check("ActForcedSex", 3, /^___ the Respondent caused me to involuntarily/);
check("ActStalking", 3, /^___ the Respondent committed stalking/);
check("ActSexOffense", 3, /^___ the Respondent committed a sex offense/);
check("ActAnimal", 3, /^___ the Respondent committed an act of animal/);
check("ActHarassment", 3, /^___ the Respondent committed repeated acts/);

function incident(n, { page, dateNth, place, what, people, peoplePage = page }) {
  const date = find(page, "______________", dateNth);
  fields.push({ name: `Inc${n}Date`, kind: "text", page, x: date.x, y: date.y - 2, w: date.w, h: 12 });
  const timeX = date.x + date.w + 8;
  fields.push({ name: `Inc${n}Time`, kind: "text", page, x: timeX, y: date.y - 2, w: RIGHT - timeX, h: 12 });
  const placeItem = find(page, place);
  const placeBox = runBox(placeItem, 0);
  fields.push({ name: `Inc${n}Place`, kind: "text", page, x: placeBox.x, y: placeItem.y - 2, w: placeBox.w, h: 12 });
  what.forEach(([match, nth], index) => {
    const item = find(page, match, nth);
    const name = index === 0 ? `Inc${n}What` : `Inc${n}WhatLine${index + 1}`;
    fields.push({ name, kind: "text", page, x: 126, y: item.y - 2, w: RIGHT - 126, h: 12 });
  });
  people.forEach(([match, nth], index) => {
    const item = find(peoplePage, match, nth);
    const name = index === 0 ? `Inc${n}People` : `Inc${n}PeopleLine${index + 1}`;
    fields.push({ name, kind: "text", page: peoplePage, x: 126, y: item.y - 2, w: RIGHT - 126, h: 12 });
  });
}

const long = /^_{60,}$/;
// Incident 1's third description line is printed as three pieces; its first piece marks the line.
incident(1, { page: 3, dateNth: 0, place: /^_{50}$/, what: [[long, 2], [long, 3], ["__________", 0]], people: [[long, 4], [long, 5]] });
incident(2, { page: 3, dateNth: 1, place: /^_{26}$/, what: [[long, 6], [long, 7], [long, 8]], people: [[long, 0], [long, 1]], peoplePage: 4 });
incident(3, { page: 4, dateNth: 0, place: /^_{26}$/, what: [[long, 2], [long, 3], [long, 4]], people: [[long, 5], [long, 6]] });
check("IncidentsAttachment8a", 4, /^_____ Continued on Attachment 8a/);

// Page 4: paragraph 9, first group
check("ReliefNoViolenceMe", 4, /^___ Prohibit the Respondent from committing/, { nth: 0 });
check("ReliefNoViolenceFamily", 4, /^___ Prohibit the Respondent from committing/, { nth: 1 });
text("FamilyNames", 4, /^_{59}$/, { right: RIGHT });
text("FamilyNamesLine2", 4, /^_{58};$/, { right: RIGHT });
check("ReliefNoTracking", 4, /^___ Prohibit a Respondent from using a tracking/);
check("ReliefNoContact", 4, /^___ Prohibit the Respondent from harassing/);
check("ReliefStayAwayMe", 4, /^___Order the Respondent to stay away from my residence/);
text("StayAwayPlaceType", 4, /which is the _+, located at:$/);
text("StayAwayAddress", 4, /^_{61};$/);
check("ReliefIndefinite", 4, /^___ Order that this Order of Protection be effective/);

// Page 5: rest of the first group, the second group, animals
check("ReliefStayAwayFamily", 5, /^___Order the Respondent to stay away from the following/);
text("FamilyPlaces", 5, /^school, or place of employment: _+$/);
text("FamilyPlacesLine2", 5, /^_{61}$/);
text("FamilyPlacesLine3", 5, /^_{61}\.$/);
text("ResidenceOwners", 5, /^Please list all owners or lease signers/);
text("ResidenceOwnersLine2", 5, /^_{65}$/);
text("ResidenceOwnersLine3", 5, /^_{65}\.$/);
check("ReliefEvict", 5, /^___ Evict the Respondent/);
text("EvictAddress", 5, /^_{61};$/);
check("ReliefPossession", 5, /^___ Order the Respondent to give me the possession/);
check("ReliefPossessionHome", 5, /^___The residence located at:/);
text("PossessionHomeAddress", 5, /^___The residence located at:/, { run: 1 });
check("ReliefPossessionVehicle", 5, /^___An automobile/);
text("Vehicle", 5, /^___An automobile/, { run: 1 });
text("VehicleLine2", 5, /^_{58};$/, { nth: 0 });
check("ReliefPossessionItems", 5, /^___ Other necessary personal items/);
text("PersonalItems", 5, /^___ Other necessary personal items/, { run: 1 });
text("PersonalItemsLine2", 5, /^_{58}$/);
text("PersonalItemsLine3", 5, /^_{58};$/, { nth: 1 });
check("ReliefProtectAnimal", 5, /^___ Prohibit Respondent from removing/);
const ANIMAL_PARTS = ["Name", "AgeType", "SizeBreed", "Color"];
for (const [prefix, page, offset] of [["ProtectAnimal", 5, 0], ["ExclusiveAnimal", 6, 0]]) {
  for (let animal = 0; animal < 2; animal += 1) {
    ANIMAL_PARTS.forEach((part, index) => {
      const item = find(page, /^_{30}$/, offset + animal * 4 + index);
      fields.push({ name: `${prefix}${animal + 1}${part}`, kind: "text", page, x: item.x, y: item.y - 2, w: RIGHT - item.x, h: 12 });
    });
  }
}

// Page 6: exclusive animal line, other safety relief, third group
check("ReliefExclusiveAnimal", 6, /^___ Order that I will have the exclusive possession/);
check("ReliefOtherSafety", 6, "___");
text("OtherSafety", 6, /^_{60,}$/, { nth: 0 });
text("OtherSafetyLine2", 6, /^_{60,}$/, { nth: 1 });
text("OtherSafetyLine3", 6, /^_{60,}$/, { nth: 2 });
text("OtherSafetyLine4", 6, /^_{60,}\.$/, { nth: 0 });
check("ReliefParentingArrangements", 6, /^___ Specify the arrangements for parenting/);
check("ReliefParentingSupervised", 6, /^___ Require that parenting time be supervised/);
check("ReliefParentingDeny", 6, /^___ Deny the Respondent parenting time/);
check("ReliefAttorneyFees", 6, /^___ Order the Respondent to pay my attorney fees/);
check("ReliefRent", 6, /^___ Order the Respondent to pay rent/);
check("ReliefMortgage", 6, /^___ Order the Respondent to make payment on a mortgage/);
check("ReliefChildSupport", 6, /^___ Order the Respondent to pay child support/);
check("ReliefMaintenance", 6, /^___ Order the Respondent to pay support\/maintenance/);
check("ReliefReimburse", 6, /^___ Order the Respondent to reimburse me/);
check("ReimburseMedical", 6, /^___ Medical expenses:/);
text("ReimburseMedicalAmount", 6, /^\$_+$/, { nth: 0 });
check("ReimburseCounseling", 6, /^___ Counseling:/);
text("ReimburseCounselingAmount", 6, /^\$_+$/, { nth: 1 });
check("ReimburseShelter", 6, /^___ Shelter:/);
text("ReimburseShelterAmount", 6, /^\$_+$/, { nth: 2 });
check("ReimburseRepair", 6, /^___ Repair or replacement of/);

// Page 7: amounts, firearms, telephone, paragraph 10
text("ReimburseRepairAmount", 7, /^\$_+$/, { nth: 0 });
check("ReliefOtherCosts", 7, /^___ Other costs or fees I have/);
text("OtherCostsAmount", 7, /^\$_+$/, { nth: 1 });
check("ReliefNoFirearms", 7, /^___ Prohibit the Respondent from using or possessing a firearm/);
check("ReliefSurrenderWeapons", 7, /^___ Order the Respondent to surrender/);
for (let line = 0; line < 6; line += 1) {
  const item = find(7, /^_{36};?$/, line);
  const box = runBox(item, 0);
  fields.push({ name: `Weapon${line + 1}`, kind: "text", page: 7, x: box.x, y: item.y - 2, w: box.w, h: 12 });
}
check("WeaponsAttachment9b", 7, /^_____ Continued on Attachment 9\(b\)/);
check("ReliefPhoneNumber", 7, /^___ Order a wireless service provider/);
const PHONE_PARTS = ["NumberUser", "Provider", "AccountHolder"];
for (let phone = 0; phone < 2; phone += 1) {
  PHONE_PARTS.forEach((part, index) => {
    const item = find(7, /^_{30}$/, phone * 3 + index);
    fields.push({ name: `Phone${phone + 1}${part}`, kind: "text", page: 7, x: item.x, y: item.y - 2, w: RIGHT - item.x, h: 12 });
  });
}
text("PagesAttached", 7, /^Number of pages attached: _+$/);

// Page 8: how you know the facts, typed name. Signature and date are left for ink.
{
  const a = find(8, "a.");
  const b = find(8, "b.");
  fields.push({ name: "KnowledgePersonal", kind: "check", page: 8, x: a.x + 14, y: a.y - 1.5, w: 18, h: 11 });
  fields.push({ name: "KnowledgeBelief", kind: "check", page: 8, x: b.x + 14, y: b.y - 1.5, w: 18, h: 11 });
}
text("SignName", 8, /^_{30,}$/, { nth: 1 });

const seen = new Set();
for (const field of fields) {
  if (seen.has(field.name)) throw new Error(`Duplicate field ${field.name}`);
  seen.add(field.name);
}

const round = (value) => Math.round(value * 10) / 10;
const rows = fields.map(
  (field) =>
    `  { name: "${field.name}", kind: "${field.kind}", page: ${field.page - 1}, x: ${round(field.x)}, y: ${round(field.y)}, w: ${round(field.w)}, h: ${field.h} },`,
);
const source = `// Generated by scripts/measure-po0100.mjs from the official PO-0100 (rev. 07/2026). Do not edit by hand.
// Each entry is a field the app adds on top of a printed blank line or check line. Units are PDF points
// from the bottom left of the page. Pages count from 0.

export type LayoutKind = "text" | "check";

export interface LayoutField {
  name: string;
  kind: LayoutKind;
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PO0100_LAYOUT: readonly LayoutField[] = [
${rows.join("\n")}
];
`;
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, source);
console.log(`Wrote ${fields.length} fields to ${path.relative(process.cwd(), output)}`);
