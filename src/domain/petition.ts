import type { Incident, Petition } from "./types";

export function blankIncident(id = "inc-1"): Incident {
  return {
    id,
    date: "",
    timeOfDay: "",
    place: "",
    description: "",
    peoplePresent: "",
    presence: "",
    affidavit: false,
  };
}

export function emptyPetition(): Petition {
  return {
    practiceLabel: "My practice petition",
    petitionerName: "",
    respondentName: "",
    willUseCorrectLegalName: false,
    respondentAge: "",
    publicAddressComfort: "",
    protectedPeopleCount: "",
    relationship: "",
    relationshipDetail: "",
    grounds: [],
    acts: [],
    incidents: [blankIncident()],
    relief: [],
    indefiniteOrderReady: false,
    county: "",
    venuePetitionerLives: false,
    venueRespondentLives: false,
    venueActHappened: false,
    venueUnsure: false,
    otherCase: "",
    otherCaseNote: "",
    sameSchool: "",
    knowledge: "",
  };
}

export function clonePetition(petition: Petition): Petition {
  return structuredClone(petition);
}
