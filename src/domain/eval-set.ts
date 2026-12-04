import type { Incident, Petition } from "./types";
import { emptyPetition } from "./petition";
import {
  caseyPetition,
  danaPetition,
  morganPetition,
  rileyPetition,
} from "./samples";

/** Fixed "today" for the evaluation set, so date rules do not drift with the calendar. */
export const EVAL_TODAY = new Date(2026, 5, 1, 12);

export interface EvalCase {
  id: string;
  note: string;
  petition: Petition;
  /** When set, the rule ids must match exactly. */
  exact?: string[];
  includes?: string[];
  excludes?: string[];
}

function withChanges(base: Petition, patch: Partial<Petition>): Petition {
  return { ...structuredClone(base), ...patch };
}

function mapIncidents(
  base: Petition,
  map: (incident: Incident, index: number) => Incident,
): Petition {
  const next = structuredClone(base);
  next.incidents = next.incidents.map(map);
  return next;
}

const fearlessFollow =
  "He followed me from the store entrance to the bus stop and waited beside me until the bus arrived.";

const textingOnly =
  "Sam texted me more than thirty times after I asked him to stop, then texted again the next morning from the sidewalk outside the library.";

const thinStory =
  "The situation felt awful for a long time. I also felt unsafe and the whole situation was very difficult.";

export const EVAL_CASES: EvalCase[] = [
  {
    id: "empty",
    note: "Blank petition",
    petition: emptyPetition(),
    exact: [
      "no-ground",
      "no-incident-facts",
      "venue-not-met",
      "petitioner-name-missing",
      "respondent-name-missing",
      "correct-legal-name",
      "public-address-skipped",
      "age-missing",
      "relief-none",
    ],
  },
  {
    id: "dana",
    note: "One stalking incident is flagged",
    petition: structuredClone(danaPetition),
    exact: ["stalking-under-two", "ex-parte-not-automatic", "confidential-form"],
  },
  {
    id: "riley",
    note: "Vague domestic-violence petition hits the listed denial gaps",
    petition: structuredClone(rileyPetition),
    exact: [
      "relationship-skipped",
      "vague-time",
      "vague-acts",
      "secondhand-no-affidavit",
      "venue-not-met",
      "ex-parte-not-automatic",
      "confidential-form",
    ],
  },
  {
    id: "riley-not-family",
    note: "Domestic violence checked while the respondent is marked not family",
    petition: withChanges(rileyPetition, { relationship: "not-family" }),
    exact: [
      "missing-family-relationship",
      "vague-time",
      "vague-acts",
      "secondhand-no-affidavit",
      "venue-not-met",
      "ex-parte-not-automatic",
      "confidential-form",
    ],
  },
  {
    id: "casey",
    note: "Harassment-only petition does not get an ex parte order",
    petition: structuredClone(caseyPetition),
    exact: ["harassment-no-ex-parte", "facts-dictate", "hearing-only-relief", "confidential-form"],
  },
  {
    id: "morgan",
    note: "A fuller petition has no listed denial flag",
    petition: structuredClone(morganPetition),
    exact: ["ex-parte-not-automatic", "confidential-form"],
    excludes: ["stalking-under-two", "missing-family-relationship", "vague-acts", "venue-not-met"],
  },
  {
    id: "paragraph-1-blank",
    note: "Acts checked without paragraph 1",
    petition: withChanges(morganPetition, { grounds: [], acts: ["caused-harm"] }),
    includes: ["paragraph1-unchecked"],
    excludes: ["no-ground"],
  },
  {
    id: "relationship-skipped",
    note: "Domestic violence with the relationship left blank",
    petition: withChanges(morganPetition, { relationship: "", relationshipDetail: "" }),
    includes: ["relationship-skipped"],
    excludes: ["missing-family-relationship"],
  },
  {
    id: "relationship-other-ground",
    note: "Domestic violence plus stalking, no family line",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["domestic", "stalking"],
      acts: ["caused-harm", "stalking"],
    }),
    includes: ["relationship-other-ground"],
    excludes: ["missing-family-relationship", "stalking-under-two"],
  },
  {
    id: "relationship-detail",
    note: "Blood relationship without the blank filled in",
    petition: withChanges(morganPetition, {
      relationship: "blood-adoption",
      relationshipDetail: "",
    }),
    includes: ["relationship-detail"],
  },
  {
    id: "stalking-two-incidents",
    note: "Two stalking incidents are not an under-two flag",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["stalking"],
      acts: ["stalking"],
    }),
    includes: ["ex-parte-not-automatic"],
    excludes: ["stalking-under-two", "missing-family-relationship"],
  },
  {
    id: "stalking-fear",
    note: "Two stalking incidents with no feeling words",
    petition: withChanges(
      mapIncidents(morganPetition, (incident, index) => ({
        ...incident,
        date: index === 0 ? "May 1, 2026" : "May 4, 2026",
        description: fearlessFollow,
      })),
      {
        relationship: "not-family",
        grounds: ["stalking"],
        acts: ["stalking"],
      },
    ),
    includes: ["stalking-fear"],
    excludes: ["stalking-under-two"],
  },
  {
    id: "harassment-once",
    note: "One harassment incident",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["harassment"],
      acts: ["repeated-harassment"],
      incidents: [structuredClone(morganPetition.incidents[0])],
      relief: ["no-contact"],
    }),
    includes: ["harassment-not-repeated", "harassment-no-ex-parte"],
    excludes: ["ex-parte-not-automatic", "facts-dictate"],
  },
  {
    id: "harassment-plus-domestic",
    note: "Harassment plus domestic violence can still be ex parte on the other ground",
    petition: withChanges(morganPetition, {
      grounds: ["domestic", "harassment"],
      acts: ["caused-harm", "repeated-harassment"],
    }),
    includes: ["ex-parte-not-automatic"],
    excludes: ["harassment-no-ex-parte"],
  },
  {
    id: "dv-acts-unclear",
    note: "Domestic violence box with only texting described",
    petition: withChanges(
      mapIncidents(morganPetition, (incident) => ({
        ...incident,
        description: textingOnly,
      })),
      { grounds: ["domestic"], acts: [] },
    ),
    includes: ["dv-acts-unclear"],
  },
  {
    id: "partial-date",
    note: "Month and year without a day",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, date: "March 2026" } : incident,
    ),
    includes: ["partial-date"],
    excludes: ["vague-time"],
  },
  {
    id: "invalid-date",
    note: "A numeric date that is not on the calendar",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, date: "02/30/2026" } : incident,
    ),
    includes: ["invalid-date"],
    excludes: ["partial-date", "future-date"],
  },
  {
    id: "clock-time",
    note: "A full date with no time of day",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, timeOfDay: "" } : incident,
    ),
    includes: ["clock-time"],
  },
  {
    id: "blank-place",
    note: "A place template needs a real answer",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, place: "<insert the address for safety officer>" } : incident,
    ),
    includes: ["vague-place"],
  },
  {
    id: "thin-place",
    note: "Home counts as a place answer",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, place: "home" } : incident,
    ),
    excludes: ["thin-place", "vague-place"],
  },
  {
    id: "thin-acts",
    note: "A readable description with no concrete act",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, description: thinStory } : incident,
    ),
    includes: ["thin-acts"],
    excludes: ["vague-acts"],
  },
  {
    id: "generic-wording",
    note: "A clear incident with a template blank left in",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, description: `${incident.description} On [insert date] he came back.` } : incident,
    ),
    includes: ["generic-wording"],
    excludes: ["vague-acts", "thin-acts", "repeated-text"],
  },
  {
    id: "generic-wording-label-with-act",
    note: "A label next to a described act is the filer's own words, not a gap",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, description: `${incident.description} He is so toxic. He is violent.` }
        : incident,
    ),
    excludes: ["generic-wording"],
  },
  {
    id: "generic-wording-single-quote",
    note: "A label inside single quotes is what the respondent said",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, description: "He yelled 'she is crazy and dangerous' to the neighbors." } : incident,
    ),
    excludes: ["generic-wording"],
  },
  {
    id: "generic-wording-unclosed-quote",
    note: "An unclosed quote runs to the end of the sentence",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, description: 'He slapped me and texted "you are crazy, my wife is psycho, I will end you' } : incident,
    ),
    excludes: ["generic-wording"],
  },
  {
    id: "generic-wording-withheld-name",
    note: "A name left out in brackets for safety is not a template blank",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, description: "He hit my sister [her name is withheld for safety] with a bottle at the party." }
        : incident,
    ),
    excludes: ["generic-wording"],
  },
  {
    id: "generic-wording-quoted",
    note: "A label inside the respondent's quoted words is a fact, not a label",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, description: `${incident.description} He shouted “my wife is crazy and dangerous” at the neighbors.` }
        : incident,
    ),
    excludes: ["generic-wording"],
  },
  {
    id: "repeated-text",
    note: "The same sentence pasted twice into one incident",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, description: `${incident.description} I did not sleep at home for a week after that. I did not sleep at home for a week after that.` }
        : incident,
    ),
    includes: ["repeated-text"],
    excludes: ["duplicate-incident", "generic-wording"],
  },
  {
    id: "repeated-threat-across-incidents",
    note: "A threat said in two different incidents is evidence, not a repeat",
    petition: mapIncidents(morganPetition, (incident) => ({
      ...incident,
      description: `${incident.description} He said he would kill me if I called the police. I did not sleep at home for a week after that.`,
    })),
    excludes: ["repeated-text", "generic-wording"],
  },
  {
    id: "secondhand-with-affidavit",
    note: "A secondhand incident with an affidavit is not the denial flag",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, presence: "someone-else", affidavit: true, peoplePresent: "a neighbor" }
        : incident,
    ),
    includes: ["witness-must-attend"],
    excludes: ["secondhand-no-affidavit"],
  },
  {
    id: "secondhand-unsure",
    note: "Unsure whether the petitioner was present",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, presence: "unsure", affidavit: false } : incident,
    ),
    includes: ["secondhand-unsure"],
    excludes: ["secondhand-no-affidavit"],
  },
  {
    id: "witnesses-blank",
    note: "Present, but no names listed",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, peoplePresent: "" } : incident,
    ),
    includes: ["witnesses-blank"],
  },
  {
    id: "duplicate-incident",
    note: "The same date and description twice",
    petition: mapIncidents(morganPetition, (incident) => ({
      ...incident,
      date: "April 2, 2026",
      description: morganPetition.incidents[0].description,
    })),
    includes: ["duplicate-incident", "same-day-incidents"],
  },
  {
    id: "venue-unsure",
    note: "Not sure which county fact applies",
    petition: withChanges(morganPetition, {
      venuePetitionerLives: false,
      venueRespondentLives: false,
      venueActHappened: false,
      venueUnsure: true,
    }),
    includes: ["venue-unsure"],
    excludes: ["venue-not-met"],
  },
  {
    id: "name-the-county",
    note: "Lives in the county, county name blank",
    petition: withChanges(morganPetition, { county: "" }),
    includes: ["name-the-county"],
    excludes: ["venue-not-met"],
  },
  {
    id: "prompt-hearing",
    note: "Eviction request still needs a hearing within 30 days",
    petition: withChanges(morganPetition, {
      relief: ["no-contact", "evict"],
    }),
    includes: ["prompt-hearing-relief"],
  },
  {
    id: "public-address",
    note: "Petitioner is not comfortable with a public address",
    petition: withChanges(morganPetition, { publicAddressComfort: "no" }),
    includes: ["public-address"],
  },
  {
    id: "age-unclear",
    note: "Age is not a number",
    petition: withChanges(morganPetition, { respondentAge: "old" }),
    includes: ["age-unclear"],
    excludes: ["age-missing", "juvenile-respondent"],
  },
  {
    id: "juvenile",
    note: "Respondent under 18",
    petition: withChanges(morganPetition, { respondentAge: "16" }),
    includes: ["juvenile-respondent"],
  },
  {
    id: "too-many-protected",
    note: "More than nine protected people",
    petition: withChanges(morganPetition, { protectedPeopleCount: "12" }),
    includes: ["too-many-protected"],
  },
  {
    id: "related-case-missing",
    note: "Another case with no details",
    petition: withChanges(morganPetition, { otherCase: "yes", otherCaseNote: "" }),
    includes: ["related-case-missing"],
    excludes: ["related-case-listed"],
  },
  {
    id: "related-case-listed",
    note: "Another case with a note",
    petition: withChanges(morganPetition, {
      otherCase: "yes",
      otherCaseNote: "A divorce case in Monroe County",
    }),
    includes: ["related-case-listed"],
    excludes: ["related-case-missing"],
  },
  {
    id: "school",
    note: "Same school",
    petition: withChanges(morganPetition, { sameSchool: "yes" }),
    includes: ["school-notice"],
  },
  {
    id: "sex-offense-info",
    note: "Sex offense does not require a filed criminal case",
    petition: withChanges(morganPetition, {
      grounds: ["domestic", "sex-offense"],
      acts: ["caused-harm", "sex-offense"],
    }),
    includes: ["sex-offense-no-charges-required"],
  },
  {
    id: "indefinite-order",
    note: "Lifetime order without conviction details ready",
    petition: withChanges(morganPetition, {
      relief: ["no-contact", "indefinite"],
      indefiniteOrderReady: false,
    }),
    includes: ["indefinite-order"],
  },
  {
    id: "family-acts-nonfamily",
    note: "Fear of harm is checked, the respondent is not family, and domestic violence is not the ground",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["harassment"],
      acts: ["repeated-harassment", "fear-of-harm"],
    }),
    includes: ["family-acts-nonfamily", "harassment-no-ex-parte"],
    excludes: ["missing-family-relationship", "ex-parte-not-automatic"],
  },
  {
    id: "harassment-act-not-ground",
    note: "A harassment act box does not make the petition harassment-only",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["stalking"],
      acts: ["stalking", "repeated-harassment"],
    }),
    excludes: ["harassment-no-ex-parte"],
  },
  {
    id: "harassment-hearing-only",
    note: "Harassment is the only ground, and nothing a judge can consider right away is requested",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      grounds: ["harassment"],
      acts: ["repeated-harassment"],
      relief: ["no-firearms"],
    }),
    includes: ["harassment-no-ex-parte", "hearing-only-relief"],
    excludes: ["ex-parte-not-automatic"],
  },
  {
    id: "hearing-only-no-ex-parte",
    note: "A money request does not ask for an immediate order",
    petition: withChanges(morganPetition, { relief: ["child-support"] }),
    includes: ["hearing-only-relief"],
    excludes: ["ex-parte-not-automatic"],
  },
  {
    id: "dv-acts-with-other-ground",
    note: "Domestic violence plus harassment still checks whether a domestic-violence act is described",
    petition: withChanges(
      mapIncidents(morganPetition, (incident) => ({
        ...incident,
        description: textingOnly,
      })),
      { grounds: ["domestic", "harassment"], acts: ["repeated-harassment"] },
    ),
    includes: ["dv-acts-unclear"],
    excludes: ["harassment-no-ex-parte"],
  },
  {
    id: "acts-not-described",
    note: "Animal cruelty is checked and no incident mentions an animal",
    petition: withChanges(morganPetition, {
      acts: ["caused-harm", "fear-of-harm", "animal-cruelty"],
    }),
    includes: ["acts-not-described"],
  },
  {
    id: "non-date",
    note: "“Several occasions” is not a date",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, date: "several occasions" } : incident,
    ),
    includes: ["vague-time"],
    excludes: ["partial-date"],
  },
  {
    id: "same-day",
    note: "Two different events on one date",
    petition: mapIncidents(morganPetition, (incident) => ({
      ...incident,
      date: "April 2, 2026",
    })),
    includes: ["same-day-incidents"],
    excludes: ["duplicate-incident"],
  },
  {
    id: "protected-activity",
    note: "A lawsuit in the story is worth checking against the harassment definition",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? {
            ...incident,
            description: `${incident.description} He also filed a lawsuit about the apartment.`,
          }
        : incident,
    ),
    includes: ["protected-activity"],
  },
  {
    id: "stalking-unsafe",
    note: "“I felt unsafe” is enough for the stalking feeling words",
    petition: withChanges(
      mapIncidents(morganPetition, (incident, index) => ({
        ...incident,
        date: index === 0 ? "May 1, 2026" : "May 4, 2026",
        description: `${fearlessFollow} I felt unsafe.`,
      })),
      {
        relationship: "not-family",
        grounds: ["stalking"],
        acts: ["stalking"],
      },
    ),
    excludes: ["stalking-fear", "thin-acts", "vague-acts"],
  },
  {
    id: "beat-is-concrete",
    note: "A short description with a concrete physical act is not vague",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, description: "He beat me with a belt in the living room." }
        : incident,
    ),
    excludes: ["vague-acts", "thin-acts", "acts-not-described"],
  },
  {
    id: "dragged-is-harm",
    note: "Dragging someone is a described physical act for the domestic-violence checks",
    petition: withChanges(
      mapIncidents(morganPetition, (incident) => ({
        ...incident,
        description: "Quinn dragged me down the hallway by my arm and pulled my hair.",
      })),
      { acts: [] },
    ),
    excludes: ["vague-acts", "dv-acts-unclear"],
  },
  {
    id: "told-me-kill",
    note: "A reported threat to kill is concrete and counts as a described threat",
    petition: withChanges(
      mapIncidents(morganPetition, (incident, index) =>
        index === 0
          ? { ...incident, description: "He told me he would kill me if I left." }
          : incident,
      ),
      { acts: ["caused-harm", "threatened-harm"] },
    ),
    excludes: ["vague-acts", "acts-not-described"],
  },
  {
    id: "a-bit-is-not-a-bite",
    note: "“A bit” does not turn a vague sentence into a physical act",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, description: "He was a bit abusive to me." } : incident,
    ),
    includes: ["vague-acts"],
  },
  {
    id: "stalking-curly-apostrophe",
    note: "“I didn’t feel safe” typed with a phone apostrophe still counts as a feeling word",
    petition: withChanges(
      mapIncidents(morganPetition, (incident, index) => ({
        ...incident,
        date: index === 0 ? "May 1, 2026" : "May 4, 2026",
        description: `${fearlessFollow} I didn\u2019t feel safe.`,
      })),
      {
        relationship: "not-family",
        grounds: ["stalking"],
        acts: ["stalking"],
      },
    ),
    excludes: ["stalking-fear"],
  },
  {
    id: "stalking-fearing",
    note: "“Fearing” is a feeling word for the stalking definition",
    petition: withChanges(
      mapIncidents(morganPetition, (incident, index) => ({
        ...incident,
        date: index === 0 ? "May 1, 2026" : "May 4, 2026",
        description: `${fearlessFollow} I stayed on the bench fearing what he would do next.`,
      })),
      {
        relationship: "not-family",
        grounds: ["stalking"],
        acts: ["stalking"],
      },
    ),
    excludes: ["stalking-fear"],
  },
  {
    id: "secondhand-curly-apostrophe",
    note: "“I wasn’t there” with a phone apostrophe is a secondhand cue",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? {
            ...incident,
            description: `${incident.description} I wasn\u2019t there for the start of it.`,
          }
        : incident,
    ),
    includes: ["secondhand-unsure"],
  },
  {
    id: "thin-place-possessive",
    note: "“His house” is a general place with no city or street",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, place: "his house" } : incident,
    ),
    excludes: ["thin-place", "vague-place"],
  },
  {
    id: "thin-place-parking-lot",
    note: "“The parking lot” does not say which one",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, place: "the parking lot" } : incident,
    ),
    excludes: ["thin-place", "vague-place"],
  },
  {
    id: "place-with-city",
    note: "A general place with a city is not thin",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, place: "his house in Muncie" } : incident,
    ),
    excludes: ["thin-place", "vague-place"],
  },
  {
    id: "date-no-year",
    note: "A month and day with no year is not a full date",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, date: "April 2" } : incident,
    ),
    includes: ["partial-date"],
    excludes: ["vague-time", "future-date", "same-day-incidents"],
  },
  {
    id: "time-in-description",
    note: "The time of day is written in the description, so the blank time line is not flagged",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? {
            ...incident,
            timeOfDay: "",
            description: `Around 9 p.m. ${incident.description}`,
          }
        : incident,
    ),
    excludes: ["clock-time"],
  },
  {
    id: "part-of-day-in-description",
    note: "“Late that night” is a time of day in the description",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, timeOfDay: "", description: `${incident.description} This was late that night.` }
        : incident,
    ),
    excludes: ["clock-time"],
  },
  {
    id: "age-years-old",
    note: "“41 years old” is a number of years",
    petition: withChanges(morganPetition, { respondentAge: "41 years old" }),
    excludes: ["age-unclear", "age-missing", "juvenile-respondent"],
  },
  {
    id: "age-years-old-juvenile",
    note: "“16 years old” is still under 18",
    petition: withChanges(morganPetition, { respondentAge: "16 years old" }),
    includes: ["juvenile-respondent"],
    excludes: ["age-unclear"],
  },
  {
    id: "petitioner-name-missing",
    note: "The petitioner line at the top is blank",
    petition: withChanges(morganPetition, { petitionerName: "" }),
    includes: ["petitioner-name-missing"],
    excludes: ["respondent-name-missing", "party-names-same"],
  },
  {
    id: "party-names-same",
    note: "The filer typed their own name on the respondent line too",
    petition: withChanges(morganPetition, { respondentName: "ellis, morgan" }),
    includes: ["party-names-same"],
    excludes: ["respondent-name-missing", "petitioner-name-missing"],
  },
  {
    id: "party-names-shared-surname",
    note: "Spouses who share a last name are not the same name",
    petition: withChanges(morganPetition, { respondentName: "Sam Ellis" }),
    excludes: ["party-names-same"],
  },
  {
    id: "self-not-listed",
    note: "Present for the incident, and only a sister is on the witness line",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, peoplePresent: "my sister" } : incident,
    ),
    excludes: ["self-not-listed", "witnesses-blank"],
  },
  {
    id: "self-listed-as-me",
    note: "“Me and my sister” includes the petitioner",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0 ? { ...incident, peoplePresent: "me and my sister" } : incident,
    ),
    excludes: ["self-not-listed", "witnesses-blank"],
  },
  {
    id: "self-not-listed-not-present",
    note: "Someone else saw it, so the petitioner's name is not expected on the line",
    petition: mapIncidents(morganPetition, (incident, index) =>
      index === 0
        ? { ...incident, presence: "someone-else", affidavit: true, peoplePresent: "a neighbor" }
        : incident,
    ),
    excludes: ["self-not-listed"],
  },
  {
    id: "unrecognized-upload",
    note: "An upload that is not PO-0100 is not scored as a listed denial",
    petition: { ...emptyPetition(), formRecognized: false, readFieldNames: [] },
    exact: ["form-not-recognized"],
  },
  {
    id: "unread-fields",
    note: "A recognized upload does not turn unread lines into listed denials",
    petition: {
      ...emptyPetition(),
      petitionerName: "Ada Example",
      respondentName: "Bea Placeholder",
      respondentAge: "40",
      county: "Marion",
      willUseCorrectLegalName: true,
      publicAddressComfort: "yes",
      otherCase: "no",
      sameSchool: "no",
      knowledge: "personal",
      formRecognized: true,
      readFieldNames: ["PetitionerName", "RespondentName", "RespondentAge", "County"],
    },
    exact: ["field-not-read"],
  },
  {
    id: "old-incidents",
    note: "Every dated incident is more than six months before the review date",
    petition: mapIncidents(morganPetition, (incident, index) => ({
      ...incident,
      date: index === 0 ? "March 2, 2025" : "March 18, 2025",
    })),
    includes: ["old-incidents"],
    excludes: ["future-date"],
  },
  {
    id: "recent-and-old-incidents",
    note: "One recent incident keeps the older one from reading as stale",
    petition: mapIncidents(morganPetition, (incident, index) => ({
      ...incident,
      date: index === 0 ? "March 2, 2025" : "May 20, 2026",
    })),
    excludes: ["old-incidents", "future-date"],
  },
  {
    id: "future-date",
    note: "An incident date after the review date",
    petition: mapIncidents(morganPetition, (incident, index) => ({
      ...incident,
      date: index === 0 ? "April 2, 2026" : "12/01/2026",
    })),
    includes: ["future-date"],
    excludes: ["old-incidents"],
  },
  {
    id: "relief-none",
    note: "Nothing checked in paragraph 9",
    petition: withChanges(morganPetition, { relief: [] }),
    includes: ["relief-none"],
  },
  {
    id: "relief-detail-blank",
    note: "A checked vehicle line with an empty description on an upload",
    petition: withChanges(morganPetition, {
      relief: [...morganPetition.relief, "possession-vehicle"],
      formDetails: { reliefDetails: { "possession-vehicle": "" } },
    }),
    includes: ["relief-detail-blank"],
  },
  {
    id: "relief-detail-filled",
    note: "A described vehicle, and a blank residence line, are not flagged",
    petition: withChanges(morganPetition, {
      relief: [...morganPetition.relief, "possession-vehicle"],
      formDetails: { reliefDetails: { "possession-vehicle": "2015 blue sedan" } },
    }),
    excludes: ["relief-detail-blank"],
  },
  {
    id: "relief-detail-unchecked",
    note: "A vehicle is described on an upload, and the vehicle line is not checked",
    petition: withChanges(morganPetition, {
      formDetails: {
        reliefDetails: { "possession-vehicle": "2015 blue sedan", "possession-items": "" },
      },
    }),
    includes: ["relief-detail-unchecked"],
    excludes: ["relief-detail-blank"],
  },
  {
    id: "family-names-unchecked",
    note: "Household names are written under the family line, and the line is not checked",
    petition: withChanges(morganPetition, {
      formDetails: { reliefDetails: { "no-violence-family": "A. E., age 7" } },
    }),
    includes: ["relief-detail-unchecked"],
  },
  {
    id: "household-members-unnamed",
    note: "Family relief checked with nobody else counted or named",
    petition: withChanges(morganPetition, {
      relief: [...morganPetition.relief, "no-violence-family"],
      protectedPeopleCount: "0",
    }),
    includes: ["household-members"],
  },
  {
    id: "household-members-named",
    note: "Family relief checked and the names are written under it",
    petition: withChanges(morganPetition, {
      relief: [...morganPetition.relief, "no-violence-family"],
      protectedPeopleCount: "0",
      formDetails: { reliefDetails: { "no-violence-family": "A. E., age 7" } },
    }),
    excludes: ["household-members", "relief-detail-blank"],
  },
  {
    id: "household-members-counted",
    note: "Other protected people counted with no family relief line checked",
    petition: withChanges(morganPetition, { protectedPeopleCount: "2" }),
    includes: ["household-members"],
  },
  {
    id: "relief-children-mismatch",
    note: "Child support requested while the respondent is marked not family",
    petition: withChanges(morganPetition, {
      relationship: "not-family",
      relief: [...morganPetition.relief, "child-support"],
    }),
    includes: ["relief-children-mismatch"],
  },
  {
    id: "relief-children-family",
    note: "Child support requested by a spouse is not a mismatch",
    petition: withChanges(morganPetition, { relief: [...morganPetition.relief, "child-support"] }),
    excludes: ["relief-children-mismatch"],
  },
  {
    id: "unsigned-upload",
    note: "An upload with the signature date and printed name blank",
    petition: withChanges(morganPetition, {
      formDetails: { signDate: "", signName: "", courtName: "Monroe Circuit" },
    }),
    includes: ["sign-and-date"],
    excludes: ["name-mismatch", "court-county"],
  },
  {
    id: "signed-upload",
    note: "A dated, printed signature block that matches the caption name",
    petition: withChanges(morganPetition, {
      formDetails: { signDate: "10/30/2026", signName: "/s/ Morgan Ellis", courtName: "Monroe Circuit" },
    }),
    exact: ["ex-parte-not-automatic", "confidential-form"],
  },
  {
    id: "name-mismatch",
    note: "The printed name does not match the petitioner name",
    petition: withChanges(morganPetition, {
      formDetails: { signDate: "10/30/2026", signName: "Jordan Ellis" },
    }),
    includes: ["name-mismatch"],
    excludes: ["sign-and-date"],
  },
  {
    id: "court-blank",
    note: "The caption court line is blank on an upload",
    petition: withChanges(morganPetition, { formDetails: { courtName: "" } }),
    includes: ["court-county"],
  },
  {
    id: "court-other-county",
    note: "The caption court names a different county than the county line",
    petition: withChanges(morganPetition, { formDetails: { courtName: "Lake Superior" } }),
    includes: ["court-county"],
  },
  {
    id: "county-not-indiana",
    note: "A county line that is not an Indiana county",
    petition: withChanges(morganPetition, { county: "Cook", formDetails: { courtName: "Cook Circuit" } }),
    includes: ["court-county"],
  },
  {
    id: "no-confidential-reminder-when-empty",
    note: "No reminder before anything is filled in",
    petition: { ...emptyPetition(), relief: ["no-contact"] },
    excludes: ["confidential-form"],
  },
];
