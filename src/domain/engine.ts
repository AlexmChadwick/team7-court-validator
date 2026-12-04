import { catalogById, TRUTH_NOTE } from "./catalog";
import type {
  ActType,
  Flag,
  ReliefId,
  Ground,
  Incident,
  Petition,
  Severity,
} from "./types";
import { ACT_OPTIONS } from "./labels";
import {
  classifyActs,
  classifyDate,
  classifyPlace,
  describesAct,
  hasFear,
  hasHarmWords,
  hasProtectedActivity,
  hasSecondhandCue,
  hasSpecificAct,
  hasTimeOfDay,
  incidentCounts,
  normalize,
  parseIncidentDate,
} from "./text";
import { questionFor } from "./questions";
import { describeRepeats, describeSlop, findSlop, findTemplateBlanks, hasTemplateBlank, hasWithheldNote, repeatedSentences } from "./slop";
import { INDIANA_COUNTIES } from "./counties";

const HARM_ACTS: readonly ActType[] = [
  "attempted-harm",
  "threatened-harm",
  "caused-harm",
  "fear-of-harm",
  "forced-sex",
  "animal-cruelty",
];

const HEARING_ONLY = new Set([
  "parenting-arrangements",
  "parenting-supervised",
  "parenting-deny",
  "attorney-fees",
  "rent",
  "mortgage",
  "child-support",
  "maintenance",
  "reimburse",
  "other-costs",
  "no-firearms",
  "surrender-weapons",
  "phone-number",
]);

const PROMPT_HEARING = new Set([
  "evict",
  "possession-home",
  "possession-vehicle",
  "possession-items",
  "protect-animal",
  "exclusive-animal",
  "other-safety",
]);

const SECTION_ORDER = [
  "People",
  "Relationship",
  "Grounds",
  "Incidents",
  "Relief",
  "County",
  "Knowledge",
  "Filing",
];

function severityRank(severity: Severity): number {
  switch (severity) {
    case "likely-denial":
      return 0;
    case "worth-checking":
      return 1;
    case "info":
      return 2;
    default: {
      const neverSeverity: never = severity;
      return neverSeverity;
    }
  }
}

function hasGround(petition: Petition, ground: Ground): boolean {
  return petition.grounds.includes(ground);
}

function harassmentOnly(petition: Petition): boolean {
  return petition.grounds.length > 0 && petition.grounds.every((ground) => ground === "harassment");
}

function requestsImmediateOrder(petition: Petition): boolean {
  return petition.relief.some((id) => !HEARING_ONLY.has(id));
}

function stalkingSelected(petition: Petition): boolean {
  return hasGround(petition, "stalking") || petition.acts.includes("stalking");
}

function harassmentSelected(petition: Petition): boolean {
  return (
    hasGround(petition, "harassment") ||
    petition.acts.includes("repeated-harassment")
  );
}

function domesticSelected(petition: Petition): boolean {
  return hasGround(petition, "domestic");
}

function sexSelected(petition: Petition): boolean {
  return hasGround(petition, "sex-offense") || petition.acts.includes("sex-offense");
}

function counted(petition: Petition): Incident[] {
  return petition.incidents.filter(incidentCounts);
}

function combinedNarrative(incidents: Incident[]): string {
  return incidents.map((incident) => incident.description).join(" ");
}

function makeFlag(
  ruleId: string,
  plainLanguage: string,
  whatYouCanAdd: string,
  idSuffix = "",
): Flag {
  const rule = catalogById(ruleId);
  return {
    id: idSuffix ? `${rule.ruleId}:${idSuffix}` : rule.ruleId,
    ruleId: rule.ruleId,
    severity: rule.severity,
    title: rule.title,
    plainLanguage,
    indianaRule: rule.indianaRule,
    citations: rule.citations,
    whatYouCanAdd: `${whatYouCanAdd} ${TRUTH_NOTE}`,
    formSection: rule.formSection,
    question: questionFor(rule.ruleId),
  };
}

function incidentLabel(index: number): string {
  return `Incident ${index + 1}`;
}

const GROUND_READS = ["GroundDomestic", "GroundSexOffense", "GroundStalking", "GroundHarassment"];
const ACT_READS = [
  "ActAttemptedHarm",
  "ActThreatenedHarm",
  "ActCausedHarm",
  "ActFear",
  "ActForcedSex",
  "ActStalking",
  "ActSexOffense",
  "ActAnimal",
  "ActHarassment",
];
const RELATION_READS = [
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
];
const VENUE_READS = ["VenuePetitioner", "VenueRespondent", "VenueAct", "VenueUnsure"];
const INCIDENT_READS = [1, 2, 3].flatMap((slot) => [
  `Inc${slot}Date`,
  `Inc${slot}Place`,
  `Inc${slot}What`,
]);

const RELIEF_READS = [
  "ReliefNoViolenceMe",
  "ReliefNoViolenceFamily",
  "ReliefNoTracking",
  "ReliefNoContact",
  "ReliefStayAwayMe",
  "ReliefStayAwayFamily",
  "ReliefEvict",
  "ReliefPossessionHome",
  "ReliefPossessionVehicle",
  "ReliefPossessionItems",
];

const FAMILY_RELIEF: readonly ReliefId[] = ["no-violence-family", "stay-away-family"];
const CHILD_RELIEF: readonly ReliefId[] = [
  "parenting-arrangements",
  "parenting-supervised",
  "parenting-deny",
  "child-support",
];

/** Relief lines whose blank asks for names or a description, in plain words. */
const RELIEF_DETAIL_LABELS: Partial<Record<ReliefId, string>> = {
  "no-violence-family": "the names of the family or household members",
  "stay-away-family": "the places frequented by family or household members",
  "possession-vehicle": "the vehicle description",
  "possession-items": "the personal items",
  "protect-animal": "the animals to protect",
  "exclusive-animal": "the animals",
  "other-safety": "the other relief requested",
  "surrender-weapons": "the firearms or weapons list",
  "phone-number": "the telephone number and user",
};

/** A whole number of years, optionally written as "41 years old" or "about 40". */
const AGE_IN_YEARS = /^(?:about |around |approximately )?(\d{1,3})(?:\s*(?:years?|yrs?\.?)(?:\s*old)?)?$/i;

const OLD_INCIDENT_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ReviewOptions {
  /** Today’s date, for the incident-age checks. Defaults to the current date. */
  today?: Date;
}

function startOfDayUtc(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function comparableName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\/s\//g, " ")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((part) => part.length > 1)
    .sort()
    .join(" ");
}

export function countyKey(value: string): string {
  return value.toLowerCase().replace(/\bcounty\b/g, "").replace(/[^a-z]/g, "");
}

function readNames(petition: Petition): Set<string> | null {
  if (!petition.readFieldNames) return null;
  return new Set(petition.readFieldNames);
}

function allowDenial(
  read: Set<string> | null,
  names: readonly string[],
  note: string,
  notes: string[],
): boolean {
  if (!read) return true;
  if (names.some((name) => read.has(name))) return true;
  notes.push(note);
  return false;
}

/** True when a people-present line names the petitioner or says "me". */
function listsSelf(people: string, petitionerName: string): boolean {
  if (
    /\b(?:me|myself|i|petitioner|self|yo|yo misma|yo mismo|la peticionaria|el peticionario|us|we|both of us|just us|the two of us|just the two of us|nosotr(?:os|as))\b/i.test(
      people,
    )
  ) {
    return true;
  }
  const peopleTokens = new Set(
    people
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter(Boolean),
  );
  const minLen = petitionerName.trim().length <= 2 ? 1 : 2;
  return petitionerName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^\p{L}]+/u)
    .filter((part) => part.length > minLen)
    .some((part) => peopleTokens.has(part.toLowerCase()));
}

function incidentSlot(incident: Incident, index: number): number {
  const match = /^upload-(\d+)$/.exec(incident.id);
  if (match?.[1]) return Number(match[1]);
  return index + 1;
}

function actNames(acts: readonly ActType[]): string {
  return acts
    .map((act) => ACT_OPTIONS.find((option) => option.id === act)?.label ?? act)
    .join("; ");
}

export function review(petition: Petition, options: ReviewOptions = {}): Flag[] {
  if (petition.formRecognized === false) {
    return [
      makeFlag(
        "form-not-recognized",
        "We could not recognize this as form PO-0100. Too little of the July 2026 form was readable, so this file is not scored as a listed denial reason. Use the guided questions instead.",
        "Start the questions and answer them in your own words. You can also upload a clearer copy of the official form.",
      ),
    ];
  }

  const flags: Flag[] = [];
  const unreadNotes: string[] = [];
  const read = readNames(petition);
  const incidents = counted(petition);
  const narrative = combinedNarrative(incidents);

  if (petition.grounds.length === 0 && petition.acts.length === 0) {
    if (allowDenial(read, [...GROUND_READS, ...ACT_READS], "paragraph 1 and the act lines", unreadNotes)) flags.push(
      makeFlag(
        "no-ground",
        "Nothing is checked for why you are asking for protection. The form starts with four choices: domestic or family violence, a sex offense, stalking, or repeated harassment.",
        "On the form, check the line that matches what happened. If you are not sure which line fits, an advocate can listen to the story with you. Do not check a box that does not match the facts.",
      ),
    );
  } else if (petition.grounds.length === 0) {
    flags.push(
      makeFlag(
        "paragraph1-unchecked",
        "Some acts are checked later on the form, and paragraph 1 is still blank. The court may ask which ground you are using.",
        "Read the four lines in paragraph 1 and check the ones that match the facts.",
      ),
    );
  }

  if (
    petition.grounds.length > 0 &&
    petition.acts.length === 0 &&
    (read === null || ACT_READS.some((name) => read.has(name)))
  ) {
    flags.push(
      makeFlag(
        "acts-unchecked",
        "A ground is checked in paragraph 1, and none of the acts in paragraph 7 is checked. The form asks which acts the respondent committed.",
        "The court’s instructions ask you to check each act in paragraph 7 that matches what happened, and only those.",
      ),
    );
  }

  const familyMarked =
    petition.relationship !== "" && petition.relationship !== "not-family";
  const otherQualifying =
    hasGround(petition, "stalking") ||
    hasGround(petition, "sex-offense") ||
    hasGround(petition, "harassment") ||
    stalkingSelected(petition) ||
    sexSelected(petition) ||
    harassmentSelected(petition);

  if (domesticSelected(petition) && !familyMarked) {
    if (petition.relationship === "not-family" && !otherQualifying) {
      if (allowDenial(read, RELATION_READS, "the relationship lines", unreadNotes)) flags.push(
        makeFlag(
          "missing-family-relationship",
          "You checked domestic or family violence, and you also said the respondent is not a family or household member. The instructions list that mismatch as a common reason an ex parte order is denied. The court may ask about the relationship.",
          "If one of the relationship lines on the form is true, check that line. If none of them is true, look at whether the facts are stalking, a sex offense, or repeated harassment instead. An advocate can help you sort that out.",
        ),
      );
    } else if (petition.relationship === "" && !otherQualifying) {
      flags.push(
        makeFlag(
          "relationship-skipped",
          "Domestic or family violence is checked, and the relationship lines are blank. The court may ask whether the respondent is a family or household member.",
          "Check the one line that best matches. The instructions say to be specific.",
        ),
      );
    } else if (!familyMarked && otherQualifying) {
      flags.push(
        makeFlag(
          "relationship-other-ground",
          "Domestic or family violence is checked, and no family or household line is checked. Another ground is also checked. Stalking, a sex offense, and harassment do not require that relationship. The court may still ask which ground the facts support.",
          "Leave the family lines blank if none of them is true. Describe the acts in your own words so the court can see which ground fits.",
        ),
      );
    }
  }

  if (
    (petition.relationship === "blood-adoption" ||
      petition.relationship === "marriage") &&
    petition.relationshipDetail.trim().length === 0
  ) {
    flags.push(
      makeFlag(
        "relationship-detail",
        "You said you are related by blood, adoption, or marriage, and the “the respondent is my ___” blank is empty. The court may ask how you are related.",
        "Write the relationship in ordinary words, such as “brother” or “former step-parent,” if that is true.",
      ),
    );
  }

  if (stalkingSelected(petition) && incidents.length < 2) {
    if (allowDenial(read, INCIDENT_READS, "the incident lines", unreadNotes)) flags.push(
      makeFlag(
        "stalking-under-two",
        incidents.length === 0
          ? "Stalking is checked, and no incident is described. The instructions say stalking is a course of conduct, which means two or more incidents."
          : "Stalking is checked, and this petition describes one incident. The instructions say a course of conduct means two or more incidents. The court may ask about another incident. One incident may still matter under a different ground. This tool does not choose a ground for you.",
        "Describe each separate incident that really happened, with its own date, place, and what was done or said. If there was only one incident, do not invent a second one. Talk with an advocate about whether another line on the form fits.",
      ),
    );
  }

  if (
    stalkingSelected(petition) &&
    incidents.length > 0 &&
    !incidents.some((incident) => hasFear(incident.description))
  ) {
    flags.push(
      makeFlag(
        "stalking-fear",
        "Stalking is checked, and the descriptions do not say whether you felt terrorized, frightened, intimidated, or threatened. The definition the instructions quote includes that feeling. The court may ask how the conduct affected you.",
        "If you did feel that way, you can say so in plain words. If you did not, do not write that you did.",
      ),
    );
  }

  if (harassmentSelected(petition) && incidents.length < 2) {
    flags.push(
      makeFlag(
        "harassment-not-repeated",
        "Harassment is checked, and fewer than two incidents are described. The form says “repeated acts.” The deskbook says “repeated” means more than once. The court may ask whether the contact happened again.",
        "List each separate time it happened. If it happened once, say that plainly and talk with an advocate before you pick a box.",
      ),
    );
  }

  if (harassmentOnly(petition)) {
    flags.push(
      makeFlag(
        "harassment-no-ex-parte",
        "Harassment is the only ground on this petition. The form itself asks the court for an immediate ex parte order. Indiana law says the court may not issue that one-sided order for harassment. The court may hold a hearing within 30 days and decide then. This is not a statement that the petition will be denied.",
        "You can still file and ask for a hearing. Do not expect an order the same day based on harassment alone. If the facts also include domestic or family violence, stalking, or a sex offense, the deskbook says the court looks at those other facts too.",
      ),
    );
  } else if (
    (petition.grounds.length > 0 || petition.acts.length > 0) &&
    requestsImmediateOrder(petition)
  ) {
    flags.push(
      makeFlag(
        "ex-parte-not-automatic",
        "This petition asks for an order a judge may consider right away, after hearing only your side. The instructions say that does not happen just because someone asks. A judge reads the facts.",
        "Fill in dates, places, and what happened. Bring any evidence you have if a hearing is set. These checks are not that evidence.",
      ),
    );
  }

  const familyOnlyActs = petition.acts.filter((act) => HARM_ACTS.includes(act));
  if (
    petition.relationship === "not-family" &&
    !domesticSelected(petition) &&
    familyOnlyActs.length > 0
  ) {
    flags.push(
      makeFlag(
        "family-acts-nonfamily",
        `These acts are checked, and the respondent is not a family or household member: ${actNames(familyOnlyActs)}. The instructions define those acts as domestic or family violence by a family or household member. The domestic-violence ground does not have to be checked for the court to ask about that. Stalking, a sex offense, and harassment do not require that relationship.`,
        "If a family or household line is true, check it and the domestic-violence ground. If none of those lines is true, talk with an advocate about which ground fits. Uncheck an act that did not happen.",
      ),
    );
  }

  if (
    harassmentSelected(petition) &&
    !stalkingSelected(petition) &&
    incidents.length >= 2 &&
    incidents.some((incident) => hasFear(incident.description))
  ) {
    flags.push(
      makeFlag(
        "facts-dictate",
        "You checked harassment, not stalking. The descriptions include more than one incident and say you felt frightened or threatened. The deskbook says the court uses the facts, not the box, to tell stalking from harassment. This tool will not re-label your petition.",
        "Read the plain-language definitions of stalking and harassment. If you are unsure which box fits, show the story to an advocate before you file. Check only what is true.",
      ),
    );
  }

  const harmActChecked = petition.acts.some((act) => HARM_ACTS.includes(act));
  if (
    domesticSelected(petition) &&
    !harmActChecked &&
    incidents.length > 0 &&
    !hasHarmWords(narrative)
  ) {
    flags.push(
      makeFlag(
        "dv-acts-unclear",
        "Domestic or family violence is checked, and the descriptions do not mention physical harm, a threat, fear of physical harm, a forced sexual act, or harm to an animal. The court may ask which of those acts happened.",
        "Describe the act in ordinary words. You do not have to use legal terms. If the conduct was unwanted contact without those acts, an advocate can help you look at the stalking and harassment lines.",
      ),
    );
  }

  if (sexSelected(petition)) {
    flags.push(
      makeFlag(
        "sex-offense-no-charges-required",
        "A sex offense is checked. The instructions say you do not have to wait for a criminal charge to ask for a protection order. They also say to seek help from the police or sheriff and the prosecutor.",
        "You can describe what happened in your own words, with the date and place. You do not have to write the number of a law.",
      ),
    );
  }

  if (incidents.length === 0) {
    if (allowDenial(read, INCIDENT_READS, "the incident lines", unreadNotes)) flags.push(
      makeFlag(
        "no-incident-facts",
        "Paragraph 8 is where the court reads what happened. This petition does not yet describe an incident with a date, a place, or a short account.",
        "Add each incident you want the court to know about. Include the date, the place, and what was done or said.",
      ),
    );
  }

  const thinLabels: string[] = [];
  const genericSeen = new Set<string>();
  petition.incidents.forEach((incident, index) => {
    if (!incidentCounts(incident)) return;
    const label = incidentLabel(index);
    // A template blank such as "[insert date]" or "[insert place]" is no answer at all.
    const dateQuality = hasTemplateBlank(incident.date) ? "missing" : classifyDate(incident.date);
    // A place the filer hides on purpose ("[address]", "withheld") is a choice, not a blank: the thin-place note asks
    // for a public kind of place and city without asking for the address.
    const placeWithheld = hasWithheldNote(incident.place) || /\b(?:withheld|redacted|confidential|undisclosed)\b/i.test(incident.place);
    const placeQuality = hasTemplateBlank(incident.place) ? "missing" : placeWithheld ? "thin" : classifyPlace(incident.place);
    const actQuality = classifyActs(incident.description);

    const slot = incidentSlot(incident, index);
    if (dateQuality === "missing") {
      if (allowDenial(read, [`Inc${slot}Date`], `${label} date`, unreadNotes)) flags.push(
        makeFlag(
          "vague-time",
          `${label} does not give a date. The instructions list a missing time as a reason an ex parte order may be denied.`,
          "Add the date if you know it. If you know only the month and year, put that and expect the court to ask for the day.",
          incident.id,
        ),
      );
    } else if (dateQuality === "invalid") {
      flags.push(
        makeFlag(
          "invalid-date",
          `${label} has a date that is not on the calendar (“${incident.date.trim()}”).`,
          "Is the month, day, and year written the way you meant them?",
          incident.id,
        ),
      );
    } else if (dateQuality === "partial") {
      flags.push(
        makeFlag(
          "partial-date",
          `${label} has a date that may be too general (“${incident.date.trim()}”). The court may ask for the full date.`,
          "Add the month, day, and year if you know them. If you do not know part of it, say what you do know.",
          incident.id,
        ),
      );
    } else if (
      incident.timeOfDay.trim().length === 0 &&
      !hasTimeOfDay(incident.description) &&
      !hasTimeOfDay(incident.date) &&
      (read === null || read.has(`Inc${slot}Time`))
    ) {
      flags.push(
        makeFlag(
          "clock-time",
          `${label} has a date and no time of day. The official PO-0100 has no separate time line, so the court reads the time, if any, in the description. The court may ask whether it was morning, afternoon, or night.`,
          "If you remember the time of day, the description is where it goes. If you do not remember, leave it out.",
          incident.id,
        ),
      );
    }

    if (placeQuality === "missing") {
      if (allowDenial(read, [`Inc${slot}Place`], `${label} place`, unreadNotes)) flags.push(
        makeFlag(
          "vague-place",
          `${label} does not name a place the court can understand. The instructions list a missing place as a reason an ex parte order may be denied.`,
          "Name a public kind of place and a city, such as “the parking lot of a grocery store in Fort Wayne.” Keep a home address off the public petition if you do not want the respondent to have it. That address goes on the confidential form.",
          incident.id,
        ),
      );
    } else if (placeQuality === "thin") {
      flags.push(
        makeFlag(
          "thin-place",
          `${label} says the place was “${incident.place.trim()}.” The court may ask for a city, street, or landmark.`,
          "Add enough detail to show where it happened without putting a confidential home address on the public form.",
          incident.id,
        ),
      );
    }

    if (actQuality === "missing" || actQuality === "vague") {
      if (allowDenial(read, [`Inc${slot}What`], `${label} description`, unreadNotes)) flags.push(
        makeFlag(
          "vague-acts",
          `${label} does not yet describe the acts in a clear way. Words like “abusive,” “threatened me,” or “harassed me,” with no detail, are the kind of gap the instructions call vague.`,
          "Write what the person did or said. For example, name the contact, the words of a threat, or the physical act. You can use everyday words.",
          incident.id,
        ),
      );
    } else if (actQuality === "thin") {
      thinLabels.push(label);
    }

    // A vague-acts card already asks for the act, so only a template blank is added to it. A thin-acts note is one line
    // for the whole petition, so labels and summaries in this description still get their own card. A "no act" note
    // would repeat either one, so it is left out. Two incidents with the same description get one card.
    const asksForAct = actQuality === "missing" || actQuality === "vague";
    const seenPhrases = new Set<string>();
    const slop = [
      ...findSlop(incident.description, { hasAct: hasSpecificAct(incident.description) }).filter(
        (hit) => hit.kind === "template" || (!asksForAct && hit.kind !== "no-act"),
      ),
      ...findTemplateBlanks(incident.peoplePresent),
    ].filter((hit) => {
      const key = `${hit.kind}|${hit.phrase.toLowerCase()}`;
      if (seenPhrases.has(key)) return false;
      seenPhrases.add(key);
      return true;
    });
    const genericKey = normalize(`${incident.description}|${incident.peoplePresent}`);
    if (slop.length > 0 && !genericSeen.has(genericKey)) {
      genericSeen.add(genericKey);
      flags.push(
        makeFlag(
          "generic-wording",
          `${label} has wording a reader cannot check. The instructions ask you to be specific about what was done or said, when, and where.`,
          `${describeSlop(slop)} Keep your own words.`,
          incident.id,
        ),
      );
    }

    if (
      incident.peoplePresent.trim().length === 0 &&
      (read === null || read.has(`Inc${slot}People`))
    ) {
      flags.push(
        makeFlag(
          "witnesses-blank",
          incident.presence === "i-was-there"
            ? `${label} says you were there, and the line for people present is blank. The form says to include your own name if you were present.`
            : `${label} has a blank line for people present. The court’s instructions ask who was present for each incident, and the e-filing tutorial asks for at least one witness per incident, including yourself if you were there.`,
          "The court’s instructions ask for the names of everyone who was present, including you if you were there. Write the full name of each person.",
          incident.id,
        ),
      );
    }

    if (
      incident.presence === "i-was-there" &&
      incident.peoplePresent.trim().length > 0 &&
      petition.petitionerName.trim().length > 1 &&
      // A name left out on purpose may be the filer's own, so it is never a reason to ask for names.
      !hasWithheldNote(incident.peoplePresent) &&
      !listsSelf(incident.peoplePresent, petition.petitionerName)
    ) {
      flags.push(
        makeFlag(
          "self-not-listed",
          `${label} says you were there, and the line for people present does not include your name. The form says you must include your own name if you were present.`,
          "The court’s instructions ask for the names of everyone who was present, including you if you were there. Write the full name of each person.",
          incident.id,
        ),
      );
    }
  });

  if (thinLabels.length > 0) {
    flags.push(
      makeFlag(
        "thin-acts",
        `${thinLabels.join(", ")} ${thinLabels.length === 1 ? "describes" : "describe"} what happened without a concrete act. The court may ask what was done or said. This is one note for the whole petition.`,
        "Name the act in ordinary words: what the person did, what was said, and what happened next.",
      ),
    );
  }

  if (incidents.length > 0 && petition.acts.length > 0) {
    const undescribed = petition.acts.filter(
      (act) => !incidents.some((incident) => describesAct(act, incident.description)),
    );
    if (undescribed.length > 0) {
      flags.push(
        makeFlag(
          "acts-not-described",
          `These act boxes are checked, and no incident describes them: ${actNames(undescribed)}. The court may ask what happened that matches each box.`,
          "Either describe that act in an incident, with a date and a place, or uncheck the box if it did not happen.",
        ),
      );
    }
  }

  if (hasProtectedActivity(narrative)) {
    flags.push(
      makeFlag(
        "protected-activity",
        "The story mentions a lawsuit, a court filing, a police report, a property dispute, or filming in public. The harassment definition quoted in the instructions says harassment does not include statutorily or constitutionally protected activity. The court may ask whether that part of the story is protected activity. This tool does not decide that.",
        "Write what the person did to you, separate from a case, a report, or a dispute about property. If you are unsure, show the story to an advocate before you file.",
      ),
    );
  }

  const dated = incidents.filter((incident) => classifyDate(incident.date) === "specific");
  if (dated.length >= 2) {
    const counts = new Map<string, number>();
    for (const incident of dated) {
      const parsed = parseIncidentDate(incident.date);
      const key = parsed ? parsed.toISOString().slice(0, 10) : normalize(incident.date);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const top = Math.max(...counts.values());
    if (top > dated.length / 2) {
      flags.push(
        makeFlag(
          "same-day-incidents",
          "Most of the incidents are on the same date. The court may ask whether they were separate incidents or one event described more than once.",
          "If they were different events on that date, say what made each one separate. If it was one event, describe it once.",
        ),
      );
    }
  }

  const seen = new Map<string, string[]>();
  incidents.forEach((incident, index) => {
    const parsed = parseIncidentDate(incident.date);
    const date = parsed ? parsed.toISOString().slice(0, 10) : normalize(incident.date);
    const description = normalize(incident.description);
    if (!date || !description) return;
    const key = `${date}|${description}`;
    const list = seen.get(key) ?? [];
    list.push(incidentLabel(index));
    seen.set(key, list);
  });
  for (const labels of seen.values()) {
    if (labels.length > 1) {
      flags.push(
        makeFlag(
          "duplicate-incident",
          `${labels.join(" and ")} use the same date and the same description. The court may ask whether this was one incident listed twice.`,
          "If they were different events, change the date or write how the second one was different. If you pasted the same story twice, delete the extra copy.",
        ),
      );
      break;
    }
  }

  const parsedKey = (incident: { date: string }) => {
    const parsed = parseIncidentDate(incident.date);
    return parsed ? parsed.toISOString().slice(0, 10) : normalize(incident.date);
  };
  const descriptions = petition.incidents.map((incident) => incident.description);
  // Two whole incidents with the same date and story are already the duplicate-incident card.
  const repeats = repeatedSentences(descriptions, (a, b) => {
    const first = petition.incidents[a];
    const second = petition.incidents[b];
    return (
      normalize(first.description) === normalize(second.description) &&
      parsedKey(first) !== "" &&
      parsedKey(first) === parsedKey(second)
    );
  });
  if (repeats.length > 0) {
    flags.push(
      makeFlag(
        "repeated-text",
        "The same sentence is written more than once. The court may ask whether it is one event or several.",
        describeRepeats(repeats, incidentLabel),
      ),
    );
  }

  const solelySecondhand =
    petition.knowledge === "information-belief" ||
    (incidents.length > 0 &&
      incidents.every((incident) => incident.presence === "someone-else"));
  const anyAffidavit = petition.incidents.some((incident) => incident.affidavit);
  const secondhandBits = incidents.filter(
    (incident) =>
      incident.presence === "someone-else" ||
      incident.presence === "unsure" ||
      hasSecondhandCue(incident.description),
  );
  const missingAffidavit = secondhandBits.filter((incident) => !incident.affidavit);

  if (solelySecondhand && !anyAffidavit && (incidents.length > 0 || petition.knowledge === "information-belief")) {
    if (
      allowDenial(
        read,
        ["Knowledge", "Inc1Presence", "Inc2Presence", "Inc3Presence", "Inc1People", "Inc2People", "Inc3People"],
        "who saw the incident",
        unreadNotes,
      )
    ) flags.push(
      makeFlag(
        "secondhand-no-affidavit",
        "This petition says the facts come from what someone else saw or told you, and no sworn affidavit is marked. The instructions list that missing affidavit as a common reason an ex parte order is denied.",
        "If someone else saw it, ask that person about a sworn affidavit and about coming to court. If you saw it yourself, mark that and describe what you saw. Do not ask anyone to sign a statement that is not true.",
      ),
    );
  } else if (
    missingAffidavit.length > 0 ||
    petition.knowledge === "both" ||
    incidents.some(
      (incident) =>
        incident.presence === "i-was-there" &&
        hasSecondhandCue(incident.description),
    )
  ) {
    flags.push(
      makeFlag(
        "secondhand-unsure",
        "Part of the story may rest on what another person saw. The court may ask who has personal knowledge, and whether an affidavit is attached for that part.",
        "For each incident, say whether you were there. For the parts you did not see, the instructions say to attach an affidavit from the person who did.",
      ),
    );
  }

  if (anyAffidavit) {
    flags.push(
      makeFlag(
        "witness-must-attend",
        "You marked that a sworn affidavit will be attached. The instructions say that person also has to come to a hearing and testify.",
        "Tell the witness the hearing date as soon as you have it. Bring the affidavit to court.",
      ),
    );
  }

  const anyVenue =
    petition.venuePetitionerLives ||
    petition.venueRespondentLives ||
    petition.venueActHappened;
  if (!anyVenue && !petition.venueUnsure) {
    if (allowDenial(read, VENUE_READS, "the county lines in paragraph 5", unreadNotes)) flags.push(
      makeFlag(
        "venue-not-met",
        "None of the three county reasons is marked: you live in the filing county, the respondent lives there, or an incident happened there. The instructions list residency requirements as a common denial reason. The court may ask which county can hear the case.",
        "Mark every line that is true. You do not have to have lived in the county for a minimum number of days. If you work in Indiana and do not live here, these sources do not say whether a job alone is enough. Ask the clerk which county can take the filing. The clerk cannot give legal advice.",
      ),
    );
  } else if (!anyVenue && petition.venueUnsure) {
    flags.push(
      makeFlag(
        "venue-unsure",
        "You are not sure why the case would be filed in this county. The court may ask whether you live there, the respondent lives there, or an act happened there.",
        "Pick the county that matches at least one of those three facts. There is no minimum time you must have lived there.",
      ),
    );
  }

  if (anyVenue && petition.county.trim().length === 0) {
    flags.push(
      makeFlag(
        "name-the-county",
        "A reason for the county is marked, and the county name is blank. The court may ask where you plan to file.",
        "Choose the Indiana county that matches paragraph 5.",
      ),
    );
  }

  if (petition.relief.some((item) => HEARING_ONLY.has(item))) {
    flags.push(
      makeFlag(
        "hearing-only-relief",
        "You asked for something the instructions say a judge can order only after a hearing. That includes parenting time, money, firearms, and a phone number. Asking does not mean it will be ordered. It does mean a hearing has to be set.",
        "Keep the request if you want the court to consider it. Plan to go to the hearing. If you miss the hearing, the form says the court may end an ex parte order or dismiss the case.",
      ),
    );
  }

  if (petition.relief.some((item) => PROMPT_HEARING.has(item))) {
    flags.push(
      makeFlag(
        "prompt-hearing-relief",
        "You asked for relief the instructions say a judge may order right away, with a hearing still required within 30 days. Examples are leaving the home, turning over a car or personal items, and orders about an animal.",
        "Be ready for a hearing date even if an order is signed the day you file. Ask the clerk for the date before you leave.",
      ),
    );
  }

  if (petition.relief.includes("indefinite") && !petition.indefiniteOrderReady) {
    flags.push(
      makeFlag(
        "indefinite-order",
        "You asked for an order that does not end. The form ties that request to a conviction that requires lifetime sex or violent offender registration. The court may ask for the cause number, the court, and the conviction date.",
        "If that conviction exists, plan to write those details on the form. If it does not, leave the lifetime line unchecked. A two-year order is the usual length the instructions describe, unless the judge sets a different time.",
      ),
    );
  }

  if (petition.respondentName.trim().length < 2) {
    flags.push(
      makeFlag(
        "respondent-name-missing",
        "The respondent’s name is blank. The instructions say you need the person’s correct name to file. Use the respondent’s correct legal name.",
        "Type the respondent’s correct legal name here.",
      ),
    );
  }

  if (
    petition.petitionerName.trim().length < 2 &&
    (read === null || read.has("PetitionerName"))
  ) {
    flags.push(
      makeFlag(
        "petitioner-name-missing",
        "Your name at the top of the petition is blank. The instructions say to fill in your name and the respondent’s full name. The Petitioner line is for your own name.",
        "Type your own legal name here.",
      ),
    );
  }

  if (
    comparableName(petition.petitionerName).length > 0 &&
    comparableName(petition.petitionerName) === comparableName(petition.respondentName)
  ) {
    flags.push(
      makeFlag(
        "party-names-same",
        "The petitioner name and the respondent name are written the same way. The Petitioner line is for the person asking for protection, and the Respondent line is for the person to be restrained. The court may ask whether a name is on the wrong line. This tool compares the two names with its own check.",
        "Check that your name is on the Petitioner line and the other person’s name is on the Respondent line.",
      ),
    );
  }

  if (!petition.willUseCorrectLegalName) {
    flags.push(
      makeFlag(
        "correct-legal-name",
        "The box about using the respondent’s correct legal name is unchecked. The court needs that name to process the petition.",
        "Check the box to confirm you will use the respondent’s correct legal name.",
      ),
    );
  }

  if (petition.publicAddressComfort === "") {
    flags.push(
      makeFlag(
        "public-address-skipped",
        read
          ? "Paragraph 6, the public mailing address, looks blank. The e-filing tutorial says that without an attorney you must enter a public mailing address, and that it will not be kept secret."
          : "The question about a public mailing address is blank. The petition is a public document, and a copy may be sent to the respondent.",
        "Decide on a mailing address you can live with other people seeing. Put home address, date of birth, and Social Security number on the confidential form, not here.",
      ),
    );
  } else if (
    petition.publicAddressComfort === "no" ||
    petition.publicAddressComfort === "unsure"
  ) {
    flags.push(
      makeFlag(
        "public-address",
        "You do not want the petition address to be public, or you are not sure. Paragraph 6 is not confidential. PO-0104 is the confidential form. The instructions also describe the Attorney General’s Address Confidentiality Program.",
        "Use a safe mailing address on the public form, such as a post office box you control. Call or email the Address Confidentiality Program using the numbers printed on the forms if you need that program. This tool does not enroll you.",
      ),
    );
  }

  const ageText = petition.respondentAge.trim();
  if (!ageText) {
    flags.push(
      makeFlag(
        "age-missing",
        "The respondent’s age is blank. The form asks for it. The court may ask, especially if the respondent might be under 18.",
        "Write the age in years on the form if you know it. You do not need a date of birth on the public petition.",
      ),
    );
  } else if (!AGE_IN_YEARS.test(ageText)) {
    flags.push(
      makeFlag(
        "age-unclear",
        `The age says “${ageText},” which is not a number of years. The court may ask for an age.`,
        "Use a whole number of years if you know it.",
      ),
    );
  } else {
    const age = Number(AGE_IN_YEARS.exec(ageText)?.[1]);
    if (age < 18) {
      flags.push(
        makeFlag(
          "juvenile-respondent",
          "The age entered is under 18. The instructions say the case can be heard in any court of record, and a hearing may be moved to juvenile court if the respondent is not emancipated.",
          "Tell the clerk the respondent’s age. The clerk can tell you about the local process. The clerk cannot give legal advice.",
        ),
      );
    }
  }

  const protectedCount = Number(petition.protectedPeopleCount);
  if (Number.isFinite(protectedCount) && protectedCount > 9) {
    flags.push(
      makeFlag(
        "too-many-protected",
        "You listed more than nine other people to protect. The instructions say one order can include only nine protected household members in the law-enforcement registry.",
        "Ask the clerk about a second petition for the additional people. List each person on the confidential form as well as the petition.",
      ),
    );
  }

  if (petition.otherCase === "yes" && petition.otherCaseNote.trim().length === 0) {
    flags.push(
      makeFlag(
        "related-case-missing",
        "You said there is another court case, and the details are blank. The court may ask for the case name, number, and county. If another court already has a related case, the deskbook says the petition must be filed there.",
        "Write what you know. If you do not know the case number, say the kind of case and the county, and bring any papers you have.",
      ),
    );
  } else if (petition.otherCase === "yes") {
    flags.push(
      makeFlag(
        "related-case-listed",
        "You noted another court case. The court may ask whether this petition has to be filed in that same court. This tool cannot answer that.",
        "Put the case name, number, and county on paragraph 4 of the petition. Ask the clerk where to file if a divorce, paternity, or other case is already open.",
      ),
    );
  }

  if (petition.sameSchool === "yes") {
    flags.push(
      makeFlag(
        "school-notice",
        "You and the respondent go to the same school. The instructions say to list the school and the school corporation so the school can be notified.",
        "Write the school name on paragraph 4 of the form.",
      ),
    );
  }

  const today = startOfDayUtc(options.today ?? new Date());
  const datedTimes = incidents
    .map((incident, index) => ({ index, date: parseIncidentDate(incident.date) }))
    .filter((item): item is { index: number; date: Date } => item.date !== null);
  const future = datedTimes.filter((item) => item.date.getTime() > today);
  if (future.length > 0) {
    flags.push(
      makeFlag(
        "future-date",
        `${future.map((item) => incidentLabel(item.index)).join(", ")} ${future.length === 1 ? "has a date" : "have dates"} after today. The court may ask whether the date is a typo.`,
        "The court’s instructions ask for the date each incident happened. Check that each date is written the way you meant it.",
      ),
    );
  }
  const past = datedTimes.filter((item) => item.date.getTime() <= today);
  if (past.length > 0 && past.length === datedTimes.length) {
    const newest = Math.max(...past.map((item) => item.date.getTime()));
    const days = Math.floor((today - newest) / DAY_MS);
    if (days > OLD_INCIDENT_DAYS) {
      flags.push(
        makeFlag(
          "old-incidents",
          `The most recent dated incident is about ${Math.round(days / 30)} months old. The instructions say an ex parte order is granted only in exceptional circumstances. The court may ask how the most recent incident relates to your safety now. This tool uses its own 180-day threshold; the sources do not set a cutoff.`,
          "The court’s instructions ask for each incident, with its date. If something more recent happened, it belongs in paragraph 8 like the others. If nothing more recent happened, do not add anything.",
        ),
      );
    }
  }

  if (petition.relief.length === 0 && (read === null || RELIEF_READS.some((name) => read.has(name)))) {
    flags.push(
      makeFlag(
        "relief-none",
        "Nothing is checked in paragraph 9. Paragraph 9 is where the petition asks the court for specific orders, such as no contact or staying away.",
        "The court’s instructions ask you to check each order you want the court to consider.",
      ),
    );
  }

  const details = petition.formDetails;
  const reliefDetails = details?.reliefDetails ?? {};
  const blankDetails = petition.relief.filter((id) => {
    const label = RELIEF_DETAIL_LABELS[id];
    const text = reliefDetails[id];
    return label !== undefined && text !== undefined && text.trim().length === 0;
  });
  if (blankDetails.length > 0) {
    flags.push(
      makeFlag(
        "relief-detail-blank",
        `These relief lines are checked, and the blank under them looks empty: ${blankDetails.map((id) => RELIEF_DETAIL_LABELS[id]).join("; ")}. The court may ask what the order should cover.`,
        "The form asks for those details on the lines under each checked request. If a line was checked by mistake, it can be unchecked.",
      ),
    );
  }

  const uncheckedDetails = (Object.keys(RELIEF_DETAIL_LABELS) as ReliefId[]).filter((id) => {
    const text = reliefDetails[id];
    return text !== undefined && text.trim().length > 0 && !petition.relief.includes(id);
  });
  if (uncheckedDetails.length > 0) {
    flags.push(
      makeFlag(
        "relief-detail-unchecked",
        `Words are written under these relief lines, and the line itself is not checked: ${uncheckedDetails.map((id) => RELIEF_DETAIL_LABELS[id]).join("; ")}. Paragraph 9 asks you to check each request you want the court to consider.`,
        "If you want the court to consider that request, check its line. If the writing is left over, it can be removed.",
      ),
    );
  }

  const familyRelief = petition.relief.some((id) => FAMILY_RELIEF.includes(id));
  const countText = petition.protectedPeopleCount.trim();
  const otherPeople = countText === "" ? null : Number(countText);
  const namesText = reliefDetails["no-violence-family"];
  const namesWritten = namesText !== undefined && namesText.trim().length > 0;
  if (familyRelief && otherPeople === 0 && !namesWritten) {
    flags.push(
      makeFlag(
        "household-members",
        "A family or household relief line is checked, and no other protected person is counted. The instructions say that if no other family or household member is named in paragraph 9, you are the only person protected.",
        "The court’s instructions ask for the names of each family or household member you want protected, in paragraph 9 and on the Confidential Form.",
      ),
    );
  } else if (
    otherPeople !== null &&
    Number.isFinite(otherPeople) &&
    otherPeople > 0 &&
    !familyRelief &&
    (read === null || read.has("ReliefNoViolenceFamily"))
  ) {
    flags.push(
      makeFlag(
        "household-members",
        `You counted ${otherPeople} other ${otherPeople === 1 ? "person" : "people"} to protect, and neither family or household relief line in paragraph 9 is checked. The instructions say people not named in paragraph 9 are not protected by the order.`,
        "The court’s instructions ask you to name the family or household members you want protected in paragraph 9 and on the Confidential Form.",
      ),
    );
  }

  const childRelief = petition.relief.filter((id) => CHILD_RELIEF.includes(id));
  if (childRelief.length > 0 && petition.relationship === "not-family") {
    flags.push(
      makeFlag(
        "relief-children-mismatch",
        "Parenting time or child support is checked, and the respondent is marked as not a family or household member. Those lines on the form refer to “our minor child(ren).” The court may ask how they fit together.",
        "Check that the relationship line in paragraph 2 and the child-related requests in paragraph 9 both say what you meant.",
      ),
    );
  }

  if (details) {
    const dateText = details.signDate;
    const nameText = details.signName;
    const missingParts: string[] = [];
    if (dateText !== undefined && !/\d/.test(dateText)) missingParts.push("the date");
    if (nameText !== undefined && nameText.trim().length === 0) missingParts.push("your typed or printed name");
    if (missingParts.length > 0) {
      flags.push(
        makeFlag(
          "sign-and-date",
          `The signature block is missing ${missingParts.join(" and ")}. The instructions say to sign and date the petition. This tool cannot read a handwritten signature, so it checks only the typed lines.`,
          "The court’s instructions ask you to sign and date the petition. On e-filing, a signature is “/s/” followed by your typed name.",
        ),
      );
    }
    if (
      nameText !== undefined &&
      nameText.trim().length > 0 &&
      petition.petitionerName.trim().length > 0 &&
      comparableName(nameText) !== comparableName(petition.petitionerName)
    ) {
      flags.push(
        makeFlag(
          "name-mismatch",
          "The printed name in the signature block is not written the same way as the petitioner name at the top of the form. The court may ask whether they are the same person.",
          "The court’s instructions ask for your name at the top. Check that both places show your name the same way.",
        ),
      );
    }

    const court = details.courtName;
    if (court !== undefined) {
      const county = petition.county.trim();
      const problems: string[] = [];
      if (court.trim().length === 0) problems.push("the court name is blank");
      if (county && !INDIANA_COUNTIES.some((name) => countyKey(name) === countyKey(county))) {
        problems.push(`“${county}” is not one of Indiana’s 92 counties`);
      } else if (county && court.trim()) {
        const courtCounty = INDIANA_COUNTIES.find((name) =>
          new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}\\b`, "i").test(court),
        );
        if (courtCounty && countyKey(courtCounty) !== countyKey(county)) {
          problems.push(`the court says ${courtCounty} and the county line says ${county}`);
        }
      }
      if (problems.length > 0) {
        flags.push(
          makeFlag(
            "court-county",
            `At the top of the form, ${problems.join(", and ")}. The instructions say to fill in the county where the case will be filed and the court name.`,
            "The court’s instructions ask for the county and the court name at the top of the petition. The clerk can tell you the court name for that county.",
          ),
        );
      }
    }
  }

  if (incidents.length > 0 || petition.grounds.length > 0) {
    flags.push(
      makeFlag(
        "confidential-form",
        "The instructions say the Confidential Form (PO-0104) is filed with the petition, and the Notice of Exclusion is filed with the Confidential Form. The respondent’s date of birth or Social Security number and a current address, if you know them, go on the Confidential Form. The instructions say they help with service and with the national registry.",
        "The court’s instructions ask for those forms at the time of filing. Paragraph 6 of the petition is public, so it takes a mailing address you are comfortable sharing.",
      ),
    );
  }

  if (unreadNotes.length > 0) {
    const unique = [...new Set(unreadNotes)];
    flags.push(
      makeFlag(
        "field-not-read",
        `These parts were not read from the file, so they are marked not read instead of a listed denial reason: ${unique.join("; ")}.`,
        "Fill those answers in the guided questions, or upload a copy where those lines are readable.",
      ),
    );
  }

  flags.sort((a, b) => {
    const bySeverity = severityRank(a.severity) - severityRank(b.severity);
    if (bySeverity !== 0) return bySeverity;
    const bySection =
      SECTION_ORDER.indexOf(a.formSection) - SECTION_ORDER.indexOf(b.formSection);
    if (bySection !== 0) return bySection;
    return a.title.localeCompare(b.title);
  });

  return flags;
}

export function ruleIds(flags: Flag[]): string[] {
  return [...new Set(flags.map((flag) => flag.ruleId))];
}
