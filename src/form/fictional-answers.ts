import { emptyPetition } from "../domain/petition";
import { blankAnimal, emptyExtras, type FormAnswers } from "./answers";

/**
 * A made-up petition for tests and the QA sample. Every person, place, number, and case is fictional.
 * It fills nearly every blank on the form so a round trip covers them.
 */
export function fictionalAnswers(): FormAnswers {
  const petition = emptyPetition();
  petition.practiceLabel = "Fictional sample petition";
  petition.petitionerName = "Rowan Example";
  petition.respondentName = "Avery Sample";
  petition.willUseCorrectLegalName = true;
  petition.respondentAge = "41";
  petition.publicAddressComfort = "yes";
  petition.protectedPeopleCount = "1";
  petition.relationship = "marriage";
  petition.relationshipDetail = "brother-in-law";
  petition.grounds = ["domestic", "stalking"];
  petition.acts = ["threatened-harm", "fear-of-harm", "stalking"];
  petition.incidents = [
    {
      id: "inc-1",
      date: "March 3, 2026",
      timeOfDay: "about 5:40 p.m.",
      place: "Bus stop outside the public library on Fictional Avenue in Bloomington",
      description:
        "Avery followed me from the library doors to the bus stop and stood close behind me. Avery said I would be sorry if I went to court. I was frightened and called my sister to stay on the phone with me until the bus came.",
      peoplePresent: "Rowan Example, Avery Sample, a bus driver",
      presence: "i-was-there",
      affidavit: false,
    },
    {
      id: "inc-2",
      date: "March 9, 2026",
      timeOfDay: "about 7:15 a.m.",
      place: "Parking lot of my workplace on Sample Road in Bloomington",
      description:
        "Avery was waiting next to my car when I arrived for work. Avery said that I could not hide and that Avery knew my schedule. I went back inside and a coworker walked me to my car at the end of the day.",
      peoplePresent: "Rowan Example, Avery Sample",
      presence: "i-was-there",
      affidavit: false,
    },
    {
      id: "inc-3",
      date: "March 14, 2026",
      timeOfDay: "about 9:30 p.m.",
      place: "Sidewalk outside my apartment building in Bloomington",
      description:
        "Avery stood across the street from my building for about an hour and took pictures of my window. I saw Avery from inside and was afraid to leave. I called the police non-emergency line.",
      peoplePresent: "Rowan Example, Avery Sample",
      presence: "i-was-there",
      affidavit: false,
    },
  ];
  petition.relief = [
    "no-violence-me",
    "no-violence-family",
    "no-contact",
    "stay-away-me",
    "stay-away-family",
    "possession-vehicle",
    "possession-items",
    "protect-animal",
    "other-safety",
    "reimburse",
    "other-costs",
    "no-firearms",
    "surrender-weapons",
    "phone-number",
  ];
  petition.county = "Monroe";
  petition.venuePetitionerLives = true;
  petition.venueRespondentLives = true;
  petition.venueActHappened = true;
  petition.otherCase = "yes";
  petition.sameSchool = "yes";
  petition.knowledge = "personal";

  const extras = emptyExtras();
  extras.courtName = "Monroe Circuit";
  extras.cases = [
    { name: "Example v. Sample", number: "00X00-2601-DC-000000", countyState: "Monroe, Indiana" },
    { name: "State v. Sample", number: "00X00-2602-CM-000000", countyState: "Monroe, Indiana" },
  ];
  extras.schoolName = "Fictional Community College, Fictional College District";
  extras.publicAddress = "PO Box 0000";
  extras.publicAddressLine2 = "Bloomington, IN 47400 (fictional)";
  extras.familyNames = "Morgan Example (my sister)";
  extras.stayAwayPlaceType = "my workplace";
  extras.stayAwayAddress = "Fictional Clinic, Sample Road, Bloomington";
  extras.familyPlaces = "Fictional Elementary School, Bloomington, where Morgan works";
  extras.residenceOwners = "Rowan Example";
  extras.vehicle = "2015 gray sedan, fictional plate ABC000";
  extras.personalItems = "My laptop, my work badge, and my house keys";
  extras.protectAnimals = [
    { name: "Pepper", ageType: "5 year old cat", sizeBreed: "Small, short hair", color: "Gray with white paws" },
  ];
  extras.exclusiveAnimals = [blankAnimal()];
  extras.otherSafety = "Order the Respondent not to post about me on social media.";
  extras.counseling = { on: true, amount: "240.00" };
  extras.otherCostsAmount = "35.00";
  extras.weapons = ["One handgun", "Ammunition for the handgun"];
  extras.phones = [
    { numberUser: "(000) 000-0000, Rowan Example", provider: "Fictional Wireless", accountHolder: "Avery Sample" },
  ];
  extras.ownPagesAttached = "";
  return { petition, extras };
}
