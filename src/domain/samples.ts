import type { Incident, Petition } from "./types";
import { emptyPetition } from "./petition";

function filledIncident(incident: Incident): Incident {
  return incident;
}

const shared = (): Petition => ({
  ...emptyPetition(),
  willUseCorrectLegalName: true,
  publicAddressComfort: "yes",
  protectedPeopleCount: "0",
  otherCase: "no",
  sameSchool: "no",
  knowledge: "personal",
  indefiniteOrderReady: false,
});

export const danaPetition: Petition = {
  ...shared(),
  practiceLabel: "Dana’s practice petition",
  petitionerName: "Dana Morales",
  respondentName: "Alex Quinn",
  respondentAge: "34",
  relationship: "not-family",
  grounds: ["stalking"],
  acts: ["stalking"],
  county: "Marion",
  venuePetitionerLives: true,
  venueActHappened: true,
  relief: ["no-contact", "stay-away-me"],
  incidents: [
    filledIncident({
      id: "dana-1",
      date: "March 3, 2026",
      timeOfDay: "5:40 p.m.",
      place: "Bus stop in front of the public library in Indianapolis",
      description:
        "He followed me from the library doors to the bus stop and stood close behind me for several minutes. I was frightened and asked him to leave me alone. He did not answer and stayed there until the bus came.",
      peoplePresent: "Dana Morales",
      presence: "i-was-there",
      affidavit: false,
    }),
  ],
};

export const rileyPetition: Petition = {
  ...shared(),
  practiceLabel: "Riley’s practice petition",
  petitionerName: "Riley Santos",
  respondentName: "Jordan Hale",
  respondentAge: "36",
  relationship: "",
  grounds: ["domestic"],
  acts: ["threatened-harm"],
  county: "",
  knowledge: "information-belief",
  relief: ["no-contact"],
  incidents: [
    {
      id: "riley-1",
      date: "many times",
      timeOfDay: "",
      place: "around",
      description: "He was abusive and threatened me.",
      peoplePresent: "a neighbor",
      presence: "someone-else",
      affidavit: false,
    },
  ],
};

export const caseyPetition: Petition = {
  ...shared(),
  practiceLabel: "Casey’s practice petition",
  petitionerName: "Casey Nguyen",
  respondentName: "Taylor Brooks",
  respondentAge: "29",
  relationship: "not-family",
  grounds: ["harassment"],
  acts: ["repeated-harassment"],
  county: "Allen",
  venuePetitionerLives: true,
  venueActHappened: true,
  relief: ["no-contact", "no-firearms"],
  incidents: [
    {
      id: "casey-1",
      date: "January 8, 2026",
      timeOfDay: "9:15 p.m.",
      place: "Parking lot of the grocery store on Coliseum Boulevard in Fort Wayne",
      description:
        "Taylor sent me 47 text messages after I asked them to stop. The messages called me names and said they were outside my work. I felt frightened and did not leave the building until a coworker walked me to my car.",
      peoplePresent: "Casey Nguyen, a coworker",
      presence: "i-was-there",
      affidavit: false,
    },
    {
      id: "casey-2",
      date: "January 11, 2026",
      timeOfDay: "7:05 a.m.",
      place: "Sidewalk outside my apartment building in Fort Wayne",
      description:
        "Taylor was waiting by the door when I left for work and followed me for two blocks while filming me on a phone. I went back inside and called a friend to walk with me.",
      peoplePresent: "Casey Nguyen",
      presence: "i-was-there",
      affidavit: false,
    },
  ],
};

export const morganPetition: Petition = {
  ...shared(),
  practiceLabel: "Morgan’s practice petition",
  petitionerName: "Morgan Ellis",
  respondentName: "Sam Patel",
  respondentAge: "41",
  relationship: "spouse",
  grounds: ["domestic"],
  acts: ["caused-harm", "fear-of-harm"],
  county: "Monroe",
  venuePetitionerLives: true,
  venueActHappened: true,
  relief: ["no-violence-me", "no-contact", "stay-away-me"],
  incidents: [
    {
      id: "morgan-1",
      date: "April 2, 2026",
      timeOfDay: "8:30 p.m.",
      place: "Kitchen of our apartment on the 400 block of Oak Street in Bloomington",
      description:
        "Sam pushed me into the kitchen wall and slapped my face. I was afraid he would hit me again. My sister was in the next room and came in when she heard me yell.",
      peoplePresent: "Morgan Ellis, my sister",
      presence: "i-was-there",
      affidavit: false,
    },
    {
      id: "morgan-2",
      date: "April 18, 2026",
      timeOfDay: "6:10 p.m.",
      place: "Parking area behind the apartment on the 400 block of Oak Street in Bloomington",
      description:
        "Sam blocked the car door with his body so I could not leave, then grabbed my wrist hard enough that it hurt the next day. I was frightened and went to a friend’s house afterward.",
      peoplePresent: "Morgan Ellis",
      presence: "i-was-there",
      affidavit: false,
    },
  ],
};

export interface SamplePetition {
  id: string;
  title: string;
  person: string;
  summary: string;
  lesson: string;
  petition: Petition;
}

export const SAMPLES: SamplePetition[] = [
  {
    id: "dana",
    title: "Dana: one stalking incident",
    person: "Dana Morales",
    summary:
      "A synthetic stalking petition. One specific incident, no family relationship, Marion County.",
    lesson: "Stalking asks for two or more incidents. Dana’s story has one.",
    petition: danaPetition,
  },
  {
    id: "riley",
    title: "Riley: vague domestic-violence story",
    person: "Riley Santos",
    summary:
      "A synthetic petition with the relationship lines left blank, no real date or place, a secondhand account, and no county.",
    lesson: "Several gaps from the instruction booklet’s denial list show up together.",
    petition: rileyPetition,
  },
  {
    id: "casey",
    title: "Casey: harassment only",
    person: "Casey Nguyen",
    summary:
      "Two described incidents of unwanted contact, harassment checked, and a request about firearms.",
    lesson:
      "Harassment alone does not get an immediate ex parte order. A hearing comes first.",
    petition: caseyPetition,
  },
  {
    id: "morgan",
    title: "Morgan: fuller domestic-violence story",
    person: "Morgan Ellis",
    summary:
      "A spouse, two incidents with dates, places, and acts, filed in the county where Morgan lives.",
    lesson: "A more complete story should not be flagged as a listed denial reason.",
    petition: morganPetition,
  },
];

export function getSample(id: string): Petition | undefined {
  const sample = SAMPLES.find((item) => item.id === id);
  return sample ? structuredClone(sample.petition) : undefined;
}

/** Fictional people typed onto the official PO-0100 (Rev. 07/2026). */
export const UPLOAD_SAMPLES: { href: string; label: string }[] = [
  { href: "/samples/dana.pdf", label: "Dana, typed PO-0100 (one stalking incident)" },
  { href: "/samples/riley.pdf", label: "Riley, typed PO-0100 (vague, many gaps)" },
  { href: "/samples/casey.pdf", label: "Casey, typed PO-0100 (harassment only)" },
  { href: "/samples/morgan.pdf", label: "Morgan, typed PO-0100 (fuller story)" },
  { href: "/samples/dana-scan.pdf", label: "Dana, scanned PO-0100 (read with OCR)" },
];
