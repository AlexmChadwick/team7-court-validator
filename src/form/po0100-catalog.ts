import { PO0100_LAYOUT } from "./po0100-layout";
import { groupOf } from "./po0100-values";
import type { FormStepId } from "./steps";

export interface FieldInfo {
  /** Paragraph and the words printed next to this blank or check line on the paper form. */
  paper: string;
  /** The guided-form step that fills it. Null only when `reason` explains why nothing does. */
  step: FormStepId | null;
  /** The question on that step, as the person sees it. */
  question: string | null;
  /** Why no question fills this field. */
  reason?: string;
}

const CLERK =
  "Left blank on purpose for the court. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. The field stays fillable in the PDF.";

const ENTRIES: Record<string, FieldInfo> = {
  CourtName: { paper: "Caption: IN THE ____ COURT", step: "court", question: "Name of the court" },
  CourtNumber: { paper: "Caption: the short blank after COURT", step: null, question: null, reason: CLERK },
  CourtDivision: { paper: "Caption: (____ DIVISION", step: null, question: null, reason: CLERK },
  CourtRoom: { paper: "Caption: ROOM ____)", step: null, question: null, reason: CLERK },
  County: { paper: "Caption: COUNTY OF ____", step: "court", question: "Which county's court will get your petition?" },
  CaseNumber: { paper: "Caption: CASE NO. ____", step: null, question: null, reason: CLERK },
  PetitionerName: { paper: "Caption: ____, Petitioner (Your Name)", step: "people", question: "Your full name" },
  RespondentName: { paper: "Caption: ____, Respondent (Person to be Restrained)", step: "people", question: "The respondent's full legal name" },
  GroundDomestic: { paper: "Paragraph 1.a: I am or have been a victim of domestic or family violence", step: "grounds", question: "I am asking for protection for myself because (check all that apply)" },
  GroundSexOffense: { paper: "Paragraph 1.b: I am or have been a victim of a sex offense", step: "grounds", question: "I am asking for protection for myself because (check all that apply)" },
  GroundStalking: { paper: "Paragraph 1.c: I am or have been a victim of stalking", step: "grounds", question: "I am asking for protection for myself because (check all that apply)" },
  GroundHarassment: { paper: "Paragraph 1.d: I am or have been a victim of repeated acts of harassment", step: "grounds", question: "I am asking for protection for myself because (check all that apply)" },
  RelSpouse: { paper: "Paragraph 2.a: the Respondent is my spouse", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelFormerSpouse: { paper: "Paragraph 2.a: the Respondent used to be my spouse", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelResided: { paper: "Paragraph 2.a: the Respondent and I resided together in an intimate relationship", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelChild: { paper: "Paragraph 2.a: the Respondent and I have a child in common", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelDating: { paper: "Paragraph 2.a: the Respondent and I are dating, or have dated, each other", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelSexual: { paper: "Paragraph 2.a: the Respondent and I are, or have been, engaged in a sexual relationship", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelBlood: { paper: "Paragraph 2.a: the Respondent and I are related by blood or adoption", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelationshipDetail: { paper: "Paragraph 2.a, blood or adoption line: The Respondent is my ____", step: "relationship", question: "The respondent is my (for example, brother)" },
  RelMarriage: { paper: "Paragraph 2.a: the Respondent and I are, or used to be, related by marriage", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelationshipDetailMarriage: { paper: "Paragraph 2.a, marriage line: The Respondent is my ____", step: "relationship", question: "The respondent is my (for example, brother)" },
  RelGuardian: { paper: "Paragraph 2.a: the Respondent is, or used to be, my guardian", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelWard: { paper: "Paragraph 2.a: the Respondent is, or used to be, my ward", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelCustodian: { paper: "Paragraph 2.a: the Respondent is, or used to be, my custodian", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelFoster: { paper: "Paragraph 2.a: the Respondent is, or used to be, my foster parent", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelMinorChild: { paper: "Paragraph 2.a: I am a minor child of a person in one of the types of relationships described above", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelAdopted: { paper: "Paragraph 2.a: I have adopted the child of the respondent", step: "relationship", question: "The respondent's relationship to me (pick one)" },
  RelLifetimeOffense: { paper: "Paragraph 2.a: I am the victim of a sex or violent offense committed by the Respondent (lifetime registration line)", step: "relationship", question: "The respondent was convicted of a sex or violent offense against me and must register for life" },
  OffenseCauseNumber: { paper: "Paragraph 2.a, lifetime line: in cause number ____", step: "relationship", question: "Cause number of that criminal case" },
  OffenseCourt: { paper: "Paragraph 2.a, lifetime line: of the ____ Court", step: "relationship", question: "Court that decided it" },
  OffenseState: { paper: "Paragraph 2.a, lifetime line: in the state of ____", step: "relationship", question: "State" },
  OffenseConvictionDate: { paper: "Paragraph 2.a, lifetime line: The date of conviction was ____", step: "relationship", question: "Date of conviction" },
  NotFamilyStalking: { paper: "Paragraph 2.b: the Respondent has committed stalking against me", step: "relationship", question: "If not family or household: which line fits best (pick one)" },
  NotFamilySexOffense: { paper: "Paragraph 2.c: the Respondent has committed a sex offense against me", step: "relationship", question: "If not family or household: which line fits best (pick one)" },
  NotFamilyHarassment: { paper: "Paragraph 2.d: the Respondent has committed repeated acts of harassment against me", step: "relationship", question: "If not family or household: which line fits best (pick one)" },
  RespondentAge: { paper: "Paragraph 3: How old is the Respondent? ____ years old", step: "people", question: "How old is the respondent, in years?" },
  CasesAttachment4a: { paper: "Paragraph 4: ____ Continued on Attachment 4a", step: "cases", question: "Checked for you when you list more than 5 cases; the extra cases go on an attached page" },
  SchoolName: { paper: "Paragraph 4: the school and school corporation, if you attend the same school", step: "cases", question: "School and school corporation" },
  VenueRespondent: { paper: "Paragraph 5.a: the Respondent lives in this county", step: "court", question: "This county is the right one because (check all that apply)" },
  VenueAct: { paper: "Paragraph 5.b: the incident(s) happened in this county", step: "court", question: "This county is the right one because (check all that apply)" },
  VenuePetitioner: { paper: "Paragraph 5.c: I live in this county", step: "court", question: "This county is the right one because (check all that apply)" },
  PublicAddress: { paper: "Paragraph 6: public mailing address, line 1", step: "address", question: "Mailing address, line 1" },
  PublicAddressLine2: { paper: "Paragraph 6: public mailing address, line 2", step: "address", question: "Mailing address, line 2" },
  ActAttemptedHarm: { paper: "Paragraph 7: the Respondent attempted to cause physical harm to me", step: "acts", question: "The respondent has (check all that apply)" },
  ActThreatenedHarm: { paper: "Paragraph 7: the Respondent threatened to cause physical harm to me", step: "acts", question: "The respondent has (check all that apply)" },
  ActCausedHarm: { paper: "Paragraph 7: the Respondent did cause physical harm to me", step: "acts", question: "The respondent has (check all that apply)" },
  ActFear: { paper: "Paragraph 7: the Respondent placed me in fear of physical harm", step: "acts", question: "The respondent has (check all that apply)" },
  ActForcedSex: { paper: "Paragraph 7: the Respondent caused me to involuntarily engage in sexual activity by force, threat of force, or duress", step: "acts", question: "The respondent has (check all that apply)" },
  ActStalking: { paper: "Paragraph 7: the Respondent committed stalking against me", step: "acts", question: "The respondent has (check all that apply)" },
  ActSexOffense: { paper: "Paragraph 7: the Respondent committed a sex offense against me", step: "acts", question: "The respondent has (check all that apply)" },
  ActAnimal: { paper: "Paragraph 7: the Respondent committed an act of animal cruelty", step: "acts", question: "The respondent has (check all that apply)" },
  ActHarassment: { paper: "Paragraph 7: the Respondent committed repeated acts of harassment against me", step: "acts", question: "The respondent has (check all that apply)" },
  IncidentsAttachment8a: { paper: "Paragraph 8: ____ Continued on Attachment 8a", step: "incidents", question: "Checked for you when you add a 4th incident or an incident is too long for its lines; the rest goes on an attached page" },
  ReliefNoViolenceMe: { paper: "Paragraph 9: Prohibit the Respondent from committing, or threatening to commit, acts of violence, stalking, or sex offenses against me", step: "safety", question: "Ask the court to order (check all that apply)" },
  ReliefNoViolenceFamily: { paper: "Paragraph 9: the same, against my family or household members", step: "safety", question: "Ask the court to order (check all that apply)" },
  FamilyNames: { paper: "Paragraph 9: family or household members, whose names are: (line 1)", step: "safety", question: "Names of the family or household members to protect" },
  FamilyNamesLine2: { paper: "Paragraph 9: family or household members, whose names are: (line 2)", step: "safety", question: "Names of the family or household members to protect (continues from line 1)" },
  ReliefNoTracking: { paper: "Paragraph 9: Prohibit a Respondent from using a tracking device", step: "safety", question: "Ask the court to order (check all that apply)" },
  ReliefNoContact: { paper: "Paragraph 9: Prohibit the Respondent from harassing, annoying, telephoning, contacting, or communicating with me", step: "safety", question: "Ask the court to order (check all that apply)" },
  ReliefStayAwayMe: { paper: "Paragraph 9: Order the Respondent to stay away from my residence, school, place of employment, or other place", step: "safety", question: "Ask the court to order (check all that apply)" },
  StayAwayPlaceType: { paper: "Paragraph 9, stay away line: which is the ____", step: "safety", question: "What kind of place (for example, my workplace)" },
  StayAwayAddress: { paper: "Paragraph 9, stay away line: located at: ____", step: "safety", question: "Where it is" },
  ReliefIndefinite: { paper: "Paragraph 9: Order that this Order of Protection be effective indefinitely (lifetime registration)", step: "safety", question: "Ask the court to order (check all that apply)" },
  ReliefStayAwayFamily: { paper: "Paragraph 9: Order the Respondent to stay away from locations frequented by my family or household member(s)", step: "safety", question: "Ask the court to order (check all that apply)" },
  FamilyPlaces: { paper: "Paragraph 9, family locations: school, or place of employment: ____ (line 1)", step: "safety", question: "Places your family or household members go" },
  FamilyPlacesLine2: { paper: "Paragraph 9, family locations (line 2)", step: "safety", question: "Places your family or household members go (continues)" },
  FamilyPlacesLine3: { paper: "Paragraph 9, family locations (line 3)", step: "safety", question: "Places your family or household members go (continues)" },
  ResidenceOwners: { paper: "Paragraph 9, Please complete: Please list all owners or lease signers at my residence (line 1)", step: "home", question: "Everyone who owns or signed the lease for your home" },
  ResidenceOwnersLine2: { paper: "Paragraph 9, owners or lease signers (line 2)", step: "home", question: "Everyone who owns or signed the lease for your home (continues)" },
  ResidenceOwnersLine3: { paper: "Paragraph 9, owners or lease signers (line 3)", step: "home", question: "Everyone who owns or signed the lease for your home (continues)" },
  ReliefEvict: { paper: "Paragraph 9: Evict the Respondent from my residence", step: "home", question: "Ask the court to order (check all that apply)" },
  EvictAddress: { paper: "Paragraph 9, evict line: which is located at: ____", step: "home", question: "Address of the home" },
  ReliefPossession: { paper: "Paragraph 9: Order the Respondent to give me the possession and use of the following", step: "home", question: "Checked for you when you pick the home, a vehicle, or personal items below it" },
  ReliefPossessionHome: { paper: "Paragraph 9, possession: The residence located at", step: "home", question: "Ask the court to order (check all that apply)" },
  PossessionHomeAddress: { paper: "Paragraph 9, possession: The residence located at: ____", step: "home", question: "Address of the home" },
  ReliefPossessionVehicle: { paper: "Paragraph 9, possession: An automobile/other motor vehicle", step: "home", question: "Ask the court to order (check all that apply)" },
  Vehicle: { paper: "Paragraph 9, possession: motor vehicle described as: ____ (line 1)", step: "home", question: "Describe the vehicle" },
  VehicleLine2: { paper: "Paragraph 9, vehicle description (line 2)", step: "home", question: "Describe the vehicle (continues)" },
  ReliefPossessionItems: { paper: "Paragraph 9, possession: Other necessary personal items", step: "home", question: "Ask the court to order (check all that apply)" },
  PersonalItems: { paper: "Paragraph 9, possession: personal items, described as: ____ (line 1)", step: "home", question: "Describe the items" },
  PersonalItemsLine2: { paper: "Paragraph 9, personal items (line 2)", step: "home", question: "Describe the items (continues)" },
  PersonalItemsLine3: { paper: "Paragraph 9, personal items (line 3)", step: "home", question: "Describe the items (continues)" },
  ReliefProtectAnimal: { paper: "Paragraph 9: Prohibit Respondent from removing, harming, or disposing of the animal(s) listed below", step: "home", question: "Ask the court to order (check all that apply)" },
  ReliefExclusiveAnimal: { paper: "Paragraph 9: Order that I will have the exclusive possession, care, custody, or control of an animal(s)", step: "home", question: "Ask the court to order (check all that apply)" },
  ReliefOtherSafety: { paper: "Paragraph 9: Order the following additional relief necessary to provide for my safety and welfare", step: "home", question: "Ask the court to order (check all that apply)" },
  OtherSafety: { paper: "Paragraph 9, additional relief (line 1)", step: "home", question: "What else you are asking for" },
  OtherSafetyLine2: { paper: "Paragraph 9, additional relief (line 2)", step: "home", question: "What else you are asking for (continues)" },
  OtherSafetyLine3: { paper: "Paragraph 9, additional relief (line 3)", step: "home", question: "What else you are asking for (continues)" },
  OtherSafetyLine4: { paper: "Paragraph 9, additional relief (line 4)", step: "home", question: "What else you are asking for (continues)" },
  ReliefParentingArrangements: { paper: "Paragraph 9: Specify the arrangements for parenting time with our minor child(ren)", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefParentingSupervised: { paper: "Paragraph 9: Require that parenting time be supervised by a third party", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefParentingDeny: { paper: "Paragraph 9: Deny the Respondent parenting time", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefAttorneyFees: { paper: "Paragraph 9: Order the Respondent to pay my attorney fees", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefRent: { paper: "Paragraph 9: Order the Respondent to pay rent for my residence", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefMortgage: { paper: "Paragraph 9: Order the Respondent to make payment on a mortgage for my residence", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefChildSupport: { paper: "Paragraph 9: Order the Respondent to pay child support for our minor child(ren)", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefMaintenance: { paper: "Paragraph 9: Order the Respondent to pay support/maintenance for me", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefReimburse: { paper: "Paragraph 9: Order the Respondent to reimburse me for expenses", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReimburseMedical: { paper: "Paragraph 9, reimburse: Medical expenses", step: "hearing", question: "Which expenses (check all that apply)" },
  ReimburseMedicalAmount: { paper: "Paragraph 9, reimburse: Medical expenses: $____", step: "hearing", question: "Amount" },
  ReimburseCounseling: { paper: "Paragraph 9, reimburse: Counseling", step: "hearing", question: "Which expenses (check all that apply)" },
  ReimburseCounselingAmount: { paper: "Paragraph 9, reimburse: Counseling: $____", step: "hearing", question: "Amount" },
  ReimburseShelter: { paper: "Paragraph 9, reimburse: Shelter", step: "hearing", question: "Which expenses (check all that apply)" },
  ReimburseShelterAmount: { paper: "Paragraph 9, reimburse: Shelter: $____", step: "hearing", question: "Amount" },
  ReimburseRepair: { paper: "Paragraph 9, reimburse: Repair or replacement of damaged property", step: "hearing", question: "Which expenses (check all that apply)" },
  ReimburseRepairAmount: { paper: "Paragraph 9, reimburse: damaged property: $____", step: "hearing", question: "Amount" },
  ReliefOtherCosts: { paper: "Paragraph 9, reimburse: Other costs or fees I have as a result of bringing this case", step: "hearing", question: "Which expenses (check all that apply)" },
  OtherCostsAmount: { paper: "Paragraph 9, reimburse: Other costs or fees: $____", step: "hearing", question: "Amount" },
  ReliefNoFirearms: { paper: "Paragraph 9: Prohibit the Respondent from using or possessing a firearm, ammunition, or deadly weapon", step: "hearing", question: "Ask the court to order (check all that apply)" },
  ReliefSurrenderWeapons: { paper: "Paragraph 9: Order the Respondent to surrender the following firearm(s), ammunition, or deadly weapon(s)", step: "hearing", question: "Ask the court to order (check all that apply)" },
  WeaponsAttachment9b: { paper: "Paragraph 9: ____ Continued on Attachment 9(b)", step: "hearing", question: "Checked for you when you list more than 6 items; the rest go on an attached page" },
  ReliefPhoneNumber: { paper: "Paragraph 9: Order a wireless service provider to transfer to me the right to use telephone number(s)", step: "hearing", question: "Ask the court to order (check all that apply)" },
  PagesAttached: { paper: "Paragraph 10: Number of pages attached: ____", step: "sign", question: "How many pages will you attach yourself, such as sworn statements? Pages this tool adds are counted for you" },
  KnowledgePersonal: { paper: "Perjury statement a.: on the basis of my own personal knowledge", step: "sign", question: "How do you know these facts? (pick one)" },
  KnowledgeBelief: { paper: "Perjury statement b.: on the basis that I have been informed and believe that the facts stated are true", step: "sign", question: "How do you know these facts? (pick one)" },
  SignName: { paper: "Signature block: ____ PETITIONER (Type or print name)", step: "sign", question: "Your name as you will sign it" },
};

const ANIMAL_PART: Record<string, string> = { Name: "Name", AgeType: "Age/Type", SizeBreed: "Size/Breed", Color: "Color/Description" };
for (let animal = 1; animal <= 2; animal += 1) {
  for (const [part, label] of Object.entries(ANIMAL_PART)) {
    ENTRIES[`ProtectAnimal${animal}${part}`] = {
      paper: `Paragraph 9, animals the Respondent must not harm: Animal ${animal} ${label}`,
      step: "home",
      question: `Animal ${animal}: ${label}`,
    };
    ENTRIES[`ExclusiveAnimal${animal}${part}`] = {
      paper: `Paragraph 9, animals for my exclusive possession: Animal ${animal} ${label}`,
      step: "home",
      question: `Animal ${animal}: ${label}`,
    };
  }
}
for (let row = 1; row <= 5; row += 1) {
  ENTRIES[`Case${row}Name`] = { paper: `Paragraph 4, case row ${row}: Case Name`, step: "cases", question: `Case ${row}: Case name` };
  ENTRIES[`Case${row}Number`] = { paper: `Paragraph 4, case row ${row}: Case Number`, step: "cases", question: `Case ${row}: Case number` };
  ENTRIES[`Case${row}CountyState`] = { paper: `Paragraph 4, case row ${row}: County & State`, step: "cases", question: `Case ${row}: County and state` };
}
for (let incident = 1; incident <= 3; incident += 1) {
  const at = `Paragraph 8, Incident #${incident}`;
  ENTRIES[`Inc${incident}Date`] = { paper: `${at}: Date of Incident`, step: "incidents", question: `Incident ${incident}: Date` };
  ENTRIES[`Inc${incident}Time`] = { paper: `${at}: Date of Incident (time of day, written after the date)`, step: "incidents", question: `Incident ${incident}: Time of day` };
  ENTRIES[`Inc${incident}Place`] = { paper: `${at}: Place of Incident`, step: "incidents", question: `Incident ${incident}: Place` };
  for (let line = 1; line <= 3; line += 1) {
    ENTRIES[line === 1 ? `Inc${incident}What` : `Inc${incident}WhatLine${line}`] = {
      paper: `${at}: Description of Incident (line ${line})`,
      step: "incidents",
      question: `Incident ${incident}: What happened${line > 1 ? " (continues)" : ""}`,
    };
  }
  for (let line = 1; line <= 2; line += 1) {
    ENTRIES[line === 1 ? `Inc${incident}People` : `Inc${incident}PeopleLine${line}`] = {
      paper: `${at}: names of all of the people who were present (line ${line})`,
      step: "incidents",
      question: `Incident ${incident}: Who was there${line > 1 ? " (continues)" : ""}`,
    };
  }
}
for (let line = 1; line <= 6; line += 1) {
  ENTRIES[`Weapon${line}`] = { paper: `Paragraph 9, surrender list: item line ${line}`, step: "hearing", question: `Item ${line}` };
}
const PHONE_PART: Record<string, string> = {
  NumberUser: "Telephone Number and User",
  Provider: "Wireless Service Provider",
  AccountHolder: "Current Account Holder",
};
for (let phone = 1; phone <= 2; phone += 1) {
  for (const [part, label] of Object.entries(PHONE_PART)) {
    ENTRIES[`Phone${phone}${part}`] = { paper: `Paragraph 9, telephone ${phone}: ${label}`, step: "hearing", question: `Phone ${phone}: ${label}` };
  }
}

export const FIELD_INFO: Readonly<Record<string, FieldInfo>> = ENTRIES;

/** What a field or line group means on the paper form. A line group uses its first line's entry. */
export function fieldInfo(name: string): FieldInfo {
  const info = FIELD_INFO[name] ?? FIELD_INFO[groupOf(name)];
  if (!info) throw new Error(`No PO-0100 field info for ${name}`);
  return info;
}

/** Parts of the paper form that get no field, each with the reason. */
export const NOT_A_FIELD: readonly { paper: string; reason: string }[] = [
  {
    paper: "Signature block: ____ PETITIONER (Signature)",
    reason:
      "No field is added. The person signs the printed copy in ink. PO-0102 (p. 9, item 5h) says to sign and date the petition. When e-filing, the e-filing service takes a typed /s/ signature instead (e-filing tutorial, Signature step).",
  },
  {
    paper: "Signature block: DATE: ____",
    reason: "No field is added. It is dated by hand on the day it is signed, next to the signature.",
  },
  {
    paper: "Paragraph 9: Additional animals listed on Attachment 9(a) (printed twice)",
    reason:
      "Printed statement with no box or blank. When the person lists more than 2 animals, the extra animals go on an attached page titled Attachment 9(a).",
  },
  {
    paper: "Paragraph 9: Additional telephone numbers listed on Attachment 9(c)",
    reason:
      "Printed statement with no box or blank. When the person lists more than 2 phones, the extra phones go on an attached page titled Attachment 9(c).",
  },
];

export function layoutNames(): string[] {
  return PO0100_LAYOUT.map((field) => field.name);
}
