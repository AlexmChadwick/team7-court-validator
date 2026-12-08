import { C } from "./citations";
import { questionFor } from "./questions";
import type { RuleCatalogEntry } from "./types";

const onlyTruth =
  "Only add what really happened. You sign the petition under penalties for perjury, so you swear the facts are true and lying can be a crime.";

export const TRUTH_NOTE = onlyTruth;

const ENTRIES: Omit<RuleCatalogEntry, "question">[] = [
  {
    ruleId: "no-ground",
    title: "No ground is checked",
    severity: "likely-denial",
    when: "Paragraph 1 is blank and paragraph 7 is blank.",
    formSection: "Grounds",
    indianaRule:
      "The instructions say a person asks for protection as a victim of domestic or family violence, stalking, a sex offense, or repeated harassment. The same instructions list a mismatch with those definitions as a common reason an ex parte order is denied.",
    citations: [C.whoCanFile, C.factsDenial, C.groundsBoxes],
  },
  {
    ruleId: "paragraph1-unchecked",
    title: "Paragraph 1 is still blank",
    severity: "worth-checking",
    when: "Some acts in paragraph 7 are checked, but paragraph 1 is not.",
    formSection: "Grounds",
    indianaRule:
      "The petition starts by asking which ground applies. The deskbook says the court reads the facts, not only the boxes, and may deny a petition that does not allege a qualifying ground.",
    citations: [C.groundsBoxes, C.factsDictate, C.deskNoQualifying],
  },
  {
    ruleId: "missing-family-relationship",
    title: "No family or household relationship is marked",
    severity: "likely-denial",
    when: "Domestic or family violence is the only ground, and the relationship answer is “not a family or household member.”",
    formSection: "Relationship",
    indianaRule:
      "The instructions list this as a common reason an ex parte petition is denied. Domestic or family violence, as the instructions define it, is committed by a family or household member. Stalking, a sex offense, and harassment do not require that relationship.",
    citations: [C.familyDenial, C.dvDefine, C.deskFamily, C.notFamilyBoxes],
  },
  {
    ruleId: "family-acts-nonfamily",
    title: "A family-only act is checked for someone who is not family",
    severity: "worth-checking",
    when: "The respondent is not a family or household member, a domestic-violence act is checked (such as placing you in fear of physical harm), and the domestic-violence ground is not checked.",
    formSection: "Grounds",
    indianaRule:
      "The instructions define those acts as domestic or family violence committed by a family or household member. They also list a mismatch with that definition as a common reason an ex parte order is denied. Stalking, a sex offense, and harassment do not require that relationship. The court may ask which ground the checked act belongs to.",
    citations: [C.dvDefine, C.familyDenial, C.notFamilyBoxes],
  },
  {
    ruleId: "relationship-skipped",
    title: "The relationship question is blank",
    severity: "worth-checking",
    when: "Domestic or family violence is the only ground, and no relationship line is selected.",
    formSection: "Relationship",
    indianaRule:
      "The court may ask whether the respondent is a family or household member. The instructions list a missing fit with that definition as a common denial reason for an ex parte order.",
    citations: [C.familyDenial, C.beSpecific, C.dvDefine],
  },
  {
    ruleId: "relationship-other-ground",
    title: "Family relationship is not marked, and another ground is",
    severity: "info",
    when: "Domestic or family violence is checked along with stalking, a sex offense, or harassment, and no family relationship is marked.",
    formSection: "Relationship",
    indianaRule:
      "The deskbook says stalking or a sex offense can support a petition whether or not the people are family or household members. It also says the facts, not the boxes, decide whether the story is stalking or harassment. The court may ask which ground the facts support.",
    citations: [C.stalkingNoRelationship, C.deskFamily, C.factsDictate, C.deskJurisdiction],
  },
  {
    ruleId: "relationship-detail",
    title: "The “respondent is my ___” line is blank",
    severity: "worth-checking",
    when: "Blood, adoption, or marriage is selected and the blank for how you are related is empty.",
    formSection: "Relationship",
    indianaRule:
      "The form asks you to write how you are related. The instructions say to be specific.",
    citations: [C.relationshipBlank, C.beSpecific],
  },
  {
    ruleId: "stalking-under-two",
    title: "Stalking is checked, with fewer than two incidents",
    severity: "likely-denial",
    when: "Stalking is checked and fewer than two incidents are described.",
    formSection: "Incidents",
    indianaRule:
      "The instructions and the deskbook say stalking is a course of conduct, and a course of conduct means two or more incidents. The instructions list a mismatch with the stalking definition as a common reason an ex parte order is denied. The deskbook also says the facts dictate the decision, rather than the box that was checked.",
    citations: [C.stalkingDefine, C.stalkingDefineFull, C.deskStalkingCount, C.deskStalkingAgain, C.factsDenial, C.factsDictate, C.judgeOneIncident],
  },
  {
    ruleId: "stalking-fear",
    title: "The stalking description does not say how you felt",
    severity: "worth-checking",
    when: "Stalking is checked, at least one incident is described, and none of the descriptions say you felt terrorized, frightened, intimidated, or threatened.",
    formSection: "Incidents",
    indianaRule:
      "The definition quoted in the instructions has two feeling parts: a reasonable person would feel terrorized, frightened, intimidated, or threatened, and the victim actually felt that way. The court may ask about that. This check does not decide whether the feeling was proved.",
    citations: [C.stalkingDefineFull, C.deskStalkingCount],
  },
  {
    ruleId: "harassment-not-repeated",
    title: "Harassment is checked, with fewer than two incidents",
    severity: "worth-checking",
    when: "Harassment is checked and fewer than two incidents are described.",
    formSection: "Incidents",
    indianaRule:
      "The form’s own box says “repeated acts of harassment.” The deskbook says “repeated” has been defined as “more than once.” The court may ask whether the contact happened more than once. The denial list on page 7 names the definitions of domestic or family violence, stalking, and a sex offense; it does not use the word harassment in that bullet, so this check does not call a single incident a listed denial reason.",
    citations: [C.repeatedActsBox, C.harassmentRepeated, C.harassmentDefinePo, C.harassmentDefineDesk],
  },
  {
    ruleId: "harassment-no-ex-parte",
    title: "No immediate order if harassment is the only ground",
    severity: "worth-checking",
    when: "Harassment is the only ground checked in paragraph 1. Act boxes do not decide this.",
    formSection: "Relief",
    indianaRule:
      "Indiana law says the court may not issue an ex parte order, one made before the respondent is told, when the petition is about harassment. The court may issue an order after notice and a hearing, and it must hold that hearing not later than 30 days after filing. The form says the same thing in the signature section.",
    citations: [
      C.harassmentExParteStatute,
      C.harassmentExParteDesk,
      C.harassmentExParteForm,
      C.harassmentHearingInstructions,
      C.immediateNote,
    ],
  },
  {
    ruleId: "facts-dictate",
    title: "The court reads the story, not only the box",
    severity: "info",
    when: "Harassment is checked, stalking is not, at least two incidents are described, and a description says you felt frightened or threatened.",
    formSection: "Grounds",
    indianaRule:
      "The deskbook says many people filing without a lawyer may not know the difference between harassment and stalking, so the court reviews the petition to make sure the facts dictate the decision. This tool does not pick a box.",
    citations: [C.factsDictate, C.deskStalkingAgain, C.harassmentDefineDesk],
  },
  {
    ruleId: "protected-activity",
    title: "The story may include protected activity",
    severity: "worth-checking",
    when: "An incident mentions a lawsuit, a court filing, calling the police, child support, custody, a property dispute, or filming in public.",
    formSection: "Incidents",
    indianaRule:
      "The harassment definition in the instructions says harassment does not include statutorily or constitutionally protected activity. The court may ask whether that part of the story is protected activity. This check does not decide that.",
    citations: [C.harassmentDefinePo],
  },
  {
    ruleId: "dv-acts-unclear",
    title: "The domestic-violence acts are not described",
    severity: "worth-checking",
    when: "Domestic or family violence is checked, whether or not another ground is also checked, no harm, threat, fear, forced sexual act, or animal-cruelty box is checked, and the descriptions do not use those kinds of words.",
    formSection: "Grounds",
    indianaRule:
      "The instructions define domestic or family violence as physical harm, a threat of physical harm, fear of physical harm, a forced sexual act, or cruelty to an animal meant to frighten a family or household member. The court may ask which of those acts happened. The word list this tool uses is a reading aid, not the law.",
    citations: [C.dvDefine, C.factsDenial],
  },
  {
    ruleId: "no-incident-facts",
    title: "No incident is described",
    severity: "likely-denial",
    when: "No incident has a date, a place, or a description of at least a few words.",
    formSection: "Incidents",
    indianaRule:
      "Paragraph 8 asks what happened, including dates, places, and witnesses. The instructions list vague claims, and claims that do not meet the legal definitions, as common reasons an ex parte order is denied.",
    citations: [C.describeIncidents, C.vagueDenial, C.factsDenial, C.tutorialIncident, C.judgesSeeGaps],
  },
  {
    ruleId: "vague-time",
    title: "An incident has no date",
    severity: "likely-denial",
    when: "A described incident has a blank date, “unknown,” or words that are not a date, such as “several occasions,” “at least twelve times,” or “months before I filed.”",
    formSection: "Incidents",
    indianaRule:
      "The instructions list claims that lack a clear time as a common denial reason. The form’s blank is labeled “Date of Incident.”",
    citations: [C.vagueDenial, C.describeIncidents, C.tutorialIncident],
  },
  {
    ruleId: "partial-date",
    title: "A date may be too general",
    severity: "worth-checking",
    when: "A date is filled in but has no day or no year, such as a month and year only, or a month and day only. A date that counts back from today, such as “yesterday” or “two weeks ago,” is treated the same way.",
    formSection: "Incidents",
    indianaRule:
      "The court may ask for a clearer time. The instructions say claims can be denied when they lack a clear and understandable time.",
    citations: [C.vagueDenial, C.describeIncidents],
  },
  {
    ruleId: "invalid-date",
    title: "A date is not on the calendar",
    severity: "worth-checking",
    when: "An incident has a numeric or written date whose month or day is not possible on the calendar.",
    formSection: "Incidents",
    indianaRule:
      "The court may ask about a date that does not exist on the calendar. The instructions say claims can be denied when they lack a clear and understandable time.",
    citations: [C.vagueDenial, C.describeIncidents],
  },
  {
    ruleId: "clock-time",
    title: "The time of day is blank",
    severity: "worth-checking",
    when: "An incident has a specific date and no time of day, and neither the date nor the description mentions a time or a part of the day. On an upload this runs only when the file had its own time line, because the official PO-0100 has no separate time field.",
    formSection: "Incidents",
    indianaRule:
      "The form blank asks for the date. The denial list also uses the word “time.” The court may ask what time of day it happened. A missing clock time is not, by itself, treated here as the listed denial reason when a date is present.",
    citations: [C.vagueDenial, C.describeIncidents],
  },
  {
    ruleId: "vague-place",
    title: "An incident has no place",
    severity: "likely-denial",
    when: "A described incident has a blank place, or a place like “around” or “somewhere.”",
    formSection: "Incidents",
    indianaRule:
      "The instructions list claims that lack a clear place as a common denial reason. Paragraph 8 has a “Place of Incident” blank.",
    citations: [C.vagueDenial, C.describeIncidents, C.tutorialIncident],
  },
  {
    ruleId: "thin-place",
    title: "A place is only a word like “home”",
    severity: "worth-checking",
    when: "The place is only a general word or phrase, such as home, work, his house, or the parking lot. The list of general places is this tool’s own rough guide.",
    formSection: "Incidents",
    indianaRule:
      "The court may ask where it happened. A city, street, or landmark makes the place understandable. Do not write a confidential address on the public petition if you do not want the respondent to see it.",
    citations: [C.vagueDenial, C.describeIncidents, C.publicAddress],
  },
  {
    ruleId: "vague-acts",
    title: "What happened is too vague",
    severity: "likely-denial",
    when: "A description is empty, or it uses label words such as “abusive,” “was mean,” “threatened me,” or “me amenazó” and names no act, and it is under 12 words, or under 40 words with a phrase such as “was abusive” or “threatened me.” Any harm verb in any tense or spelling, even in a figure of speech, keeps this note away, and so does described conduct: force aimed at a body part, something thrown or driven at you, an injury, insults or swearing at you, or the words of a threat.",
    formSection: "Incidents",
    indianaRule:
      "The instructions list claims that lack a clear description of the acts as a common denial reason. The short word list used to spot this is a rough guide. It is not in the law.",
    citations: [C.vagueDenial, C.beSpecific, C.describeIncidents, C.tutorialIncident, C.judgesSeeGaps],
  },
  {
    ruleId: "thin-acts",
    title: "What happened could be more specific",
    severity: "worth-checking",
    when: "One note for the whole petition when a description of 12 to 39 words uses label words, has none of the vague phrases that bring the stronger note, and names no act. A description with any harm verb or described conduct, or with no label words, is not flagged.",
    formSection: "Incidents",
    indianaRule:
      "The court may ask what was said or done. The instructions say to be specific about the acts. This is one note for the petition, not a separate note for every incident.",
    citations: [C.vagueDenial, C.beSpecific],
  },
  {
    ruleId: "generic-wording",
    title: "Some wording is general, not a fact",
    severity: "worth-checking",
    when: "A description that names no act uses a label such as “he is toxic” or a summary such as “all the time.” Filler such as “it is important to note” and a template blank such as “[insert date]” or “[date]” are flagged next to an act too, and a blank is also named in the people line. Quoted words and words reported after said, told, warned, or “his exact words were” are skipped. Speech attributed with any verb (“he hissed that,” “he muttered:”, “me susurró que,” “..., he spat”) is skipped too. Only an act aimed at you, someone close to you, or your things turns off the label check; a chore, an errand, or a chance meeting (“hit the store for milk,” “called the grocery store,” “ran into me at the supermarket,” “cut my grass as a favor”) does not. A note that a detail is withheld, in brackets, in parentheses, or plain, in English or Spanish (“[name withheld for safety],” “Name left out for safety,” “Name intentionally omitted,” “Withheld,” “[nombre omitido por seguridad]”), is read before the template, witness, and place checks and is not flagged. A real blank such as “[insert name]” still is.",
    formSection: "Incidents",
    indianaRule:
      "The instructions say to be specific and list a vague description of the acts as a common reason an ex parte order is denied. The phrase list is this tool's own guide, not a rule in the law.",
    citations: [C.beSpecific, C.vagueDenial, C.tutorialIncident],
  },
  {
    ruleId: "repeated-text",
    title: "A sentence is repeated",
    severity: "worth-checking",
    when: "A sentence of 6 or more words appears twice in one description, or two incident descriptions are mostly the same sentences. Quoted words and sentences with a common speech verb (said, told, texted, swore, sent me a message, dijo, gritó, mandó un mensaje and similar) are skipped, but a threat worded some other way can still be flagged.",
    formSection: "Incidents",
    indianaRule:
      "The e-filing tutorial asks you to list each incident separately with what happened, when, and where. The court may ask whether a repeated sentence is one event or several.",
    citations: [C.tutorialIncident, C.describeIncidents],
  },
  {
    ruleId: "acts-not-described",
    title: "A checked act is not in the story",
    severity: "worth-checking",
    when: "An act box is checked, at least one incident is described, and no incident describes that act.",
    formSection: "Incidents",
    indianaRule:
      "Paragraph 8 asks you to describe what happened in each incident. The instructions say to be specific, and they list a vague description of the acts as a common reason an ex parte order is denied. The court may ask what happened that matches the checked box.",
    citations: [C.describeIncidents, C.beSpecific, C.vagueDenial],
  },
  {
    ruleId: "secondhand-no-affidavit",
    title: "The story is from someone else, with no affidavit",
    severity: "likely-denial",
    when: "The petition is based only on what someone else saw or said, and no affidavit is marked.",
    formSection: "Knowledge",
    indianaRule:
      "The instructions list a missing sworn affidavit as a common reason an ex parte order is denied when you rely solely on what another person saw or told you. The petition’s signature section says the same thing.",
    citations: [C.affidavitDenial, C.affidavitAttach, C.perjuryAffidavit],
  },
  {
    ruleId: "secondhand-unsure",
    title: "Part of the story may be secondhand",
    severity: "worth-checking",
    when: "You are not sure you were there, the wording sounds secondhand, or only some incidents were seen by someone else and no affidavit is marked.",
    formSection: "Knowledge",
    indianaRule:
      "The court may ask who saw the acts. If a part of the petition rests on what someone else saw, the instructions say to attach that person’s affidavit.",
    citations: [C.affidavitAttach, C.perjuryAffidavit],
  },
  {
    ruleId: "witness-must-attend",
    title: "An affidavit is not the only step",
    severity: "info",
    when: "You marked that a sworn affidavit will be attached.",
    formSection: "Knowledge",
    indianaRule:
      "The instructions say the people with personal knowledge also have to come to court and testify if a hearing is set.",
    citations: [C.affidavitAppear],
  },
  {
    ruleId: "witnesses-blank",
    title: "The witness line is blank",
    severity: "worth-checking",
    when: "The “people who were present” line for an incident is empty. On an upload this runs only when that line was read.",
    formSection: "Incidents",
    indianaRule:
      "The form says to list everyone who was present, including your own name if you were there.",
    citations: [C.peoplePresent, C.tutorialIncident, C.describeIncidents],
  },
  {
    ruleId: "self-not-listed",
    title: "Your own name is not on the witness line",
    severity: "worth-checking",
    when: "An incident says you were there, and its “people who were present” line has names but not your name, “me,” or “myself.” A line that says a name is left out on purpose, in brackets or plain, in English or Spanish (“[name withheld for safety],” “Name left out for safety,” “Name intentionally omitted,” “Withheld,” “Nombre omitido por seguridad”), is not flagged.",
    formSection: "Incidents",
    indianaRule:
      "The form says to list everyone who was present and that you must include your own name if you were present. The e-filing tutorial says the same.",
    citations: [C.peoplePresent, C.tutorialIncident],
  },
  {
    ruleId: "duplicate-incident",
    title: "Two incidents look the same",
    severity: "worth-checking",
    when: "Two incidents use the same date and the same description.",
    formSection: "Incidents",
    indianaRule:
      "The court may ask whether these were two incidents or one incident typed twice. For stalking, the deskbook says a course of conduct means 2 or more incidents.",
    citations: [C.deskStalkingCount, C.describeIncidents],
  },
  {
    ruleId: "same-day-incidents",
    title: "Most incidents are on one date",
    severity: "worth-checking",
    when: "At least two incidents have a date, and more than half of those dates are the same day.",
    formSection: "Incidents",
    indianaRule:
      "Paragraph 8 asks for the date of each incident. The deskbook says a course of conduct means 2 or more incidents. These sources do not say whether two events on one date count as one incident or as two. The court may ask which it is.",
    citations: [C.describeIncidents, C.deskStalkingCount],
  },
  {
    ruleId: "venue-not-met",
    title: "None of the three county reasons is marked",
    severity: "likely-denial",
    when: "You did not mark that you live in the filing county, that the respondent lives there, or that an incident happened there, and you did not mark “not sure.”",
    formSection: "County",
    indianaRule:
      "The instructions list Indiana residency or employment requirements as a common denial reason. Indiana law, as the deskbook states it, says the petition must be filed in the county where you live now or for a short time, where the respondent lives, or where the act happened. There is no minimum time you must have lived there. These sources do not spell out a separate employment test, so this check looks only at those three places.",
    citations: [C.residencyDenial, C.venue, C.venueBoxes, C.noMinimum, C.noMinimumForm],
  },
  {
    ruleId: "venue-unsure",
    title: "County reason is marked “not sure”",
    severity: "worth-checking",
    when: "None of the three county boxes is checked, and “not sure” is.",
    formSection: "County",
    indianaRule:
      "The court may ask which of the three places connects the case to the county. There is no minimum time you must have lived in the county.",
    citations: [C.venue, C.venueBoxes, C.noMinimum, C.residencyDenial],
  },
  {
    ruleId: "name-the-county",
    title: "The county name is blank",
    severity: "worth-checking",
    when: "A venue box is checked and no county is selected.",
    formSection: "County",
    indianaRule:
      "The instructions say to fill in the name of the county where the case will be filed. Paragraph 5 then says why that county.",
    citations: [C.venueBoxes, C.venue],
  },
  {
    ruleId: "ex-parte-not-automatic",
    title: "An immediate order is not automatic",
    severity: "info",
    when: "Harassment is not the only ground, and the petition asks for an order a judge may consider right away. It does not appear when every request waits for a hearing, such as parenting time, money, firearms, or a phone number.",
    formSection: "Relief",
    indianaRule:
      "The instructions say ex parte orders are not issued just because someone asks. A judge looks at whether the petition meets the legal requirements. Ex parte means the judge has heard only one side.",
    citations: [C.exParteNotAuto, C.exParteRare, C.exParteMeaning],
  },
  {
    ruleId: "hearing-only-relief",
    title: "Some requests can wait until a hearing",
    severity: "info",
    when: "Parenting time, money, firearms, or a phone number is requested.",
    formSection: "Relief",
    indianaRule:
      "The instructions say a judge can order those things only after a hearing. The form says that if you ask for them, you must also ask for a hearing within 30 days.",
    citations: [C.hearingOnly, C.firearmsHearing, C.phoneHearing, C.formHearingPromise],
  },
  {
    ruleId: "prompt-hearing-relief",
    title: "A hearing within 30 days still has to be set",
    severity: "info",
    when: "You ask to evict the respondent, to get the home, car, or personal items, or to protect an animal.",
    formSection: "Relief",
    indianaRule:
      "The instructions say a judge may order that relief right away, and must still hold a hearing within 30 days.",
    citations: [C.promptHearing, C.evictHearing, C.formHearingPromise],
  },
  {
    ruleId: "correct-legal-name",
    title: "The petition needs the respondent’s correct name",
    severity: "info",
    when: "The acknowledgment box is not checked.",
    formSection: "People",
    indianaRule:
      "The instructions say you must have the respondent’s correct name in order to file.",
    citations: [C.correctName, C.oneRespondent],
  },
  {
    ruleId: "respondent-name-missing",
    title: "The respondent’s name is blank",
    severity: "worth-checking",
    when: "The respondent name field is empty.",
    formSection: "People",
    indianaRule:
      "The instructions say a case needs the respondent’s correct name. Use the respondent’s legal name.",
    citations: [C.correctName, C.oneRespondent],
  },
  {
    ruleId: "petitioner-name-missing",
    title: "Your name is blank",
    severity: "worth-checking",
    when: "The petitioner name at the top is empty. On an upload this runs only when that line was read.",
    formSection: "People",
    indianaRule:
      "The instructions say to fill in your name and the respondent’s full name at the top of the petition.",
    citations: [C.bothNames, C.captionNames],
  },
  {
    ruleId: "party-names-same",
    title: "The petitioner and respondent names are the same",
    severity: "worth-checking",
    when: "The petitioner name and the respondent name are written the same way. Comparing the two names is this tool’s own check.",
    formSection: "People",
    indianaRule:
      "The caption puts your name on the Petitioner line and the person to be restrained on the Respondent line. The instructions say to fill in both names.",
    citations: [C.captionNames, C.bothNames],
  },
  {
    ruleId: "public-address-skipped",
    title: "The public-address question is blank",
    severity: "worth-checking",
    when: "You have not said whether the address on the petition is one you can live with being public.",
    formSection: "People",
    indianaRule:
      "The petition is a public document. The address on paragraph 6 is not secret. Home address, date of birth, and Social Security number belong on the confidential form, PO-0104.",
    citations: [C.publicDoc, C.publicAddress, C.tutorialPublicAddress, C.confidentialForm],
  },
  {
    ruleId: "public-address",
    title: "The petition address is public",
    severity: "info",
    when: "You said the address on the petition is not one you want public, or you are not sure.",
    formSection: "People",
    indianaRule:
      "Use a mailing address you feel comfortable having public. The confidential form keeps a different address for the court, clerk, and law enforcement. The Address Confidentiality Program is described in the instructions. The instruction booklet and the deskbook print different phone numbers for that program.",
    citations: [C.publicAddress, C.publicDoc, C.confidentialForm, C.confidentialAccess, C.acpPhone, C.acpPhoneDesk, C.acpEmail],
  },
  {
    ruleId: "age-missing",
    title: "The respondent’s age is blank",
    severity: "worth-checking",
    when: "Paragraph 3 is empty.",
    formSection: "People",
    indianaRule:
      "The form asks how old the respondent is. If the respondent is under 18 and still lives at home, the instructions say a hearing may be moved to juvenile court.",
    citations: [C.respondentAge, C.juvenile],
  },
  {
    ruleId: "age-unclear",
    title: "The age is not a number",
    severity: "info",
    when: "The age field is filled with something other than a number of years. “41” and “41 years old” are both a number of years.",
    formSection: "People",
    indianaRule:
      "The form asks “How old is the Respondent?” in years. The court may ask for a number.",
    citations: [C.respondentAge],
  },
  {
    ruleId: "juvenile-respondent",
    title: "The respondent is under 18",
    severity: "info",
    when: "The age entered is under 18.",
    formSection: "People",
    indianaRule:
      "The instructions say any court of record can hear the petition if the respondent is under 18 and not emancipated. If a hearing is set, the case may be transferred to juvenile court.",
    citations: [C.juvenile, C.respondentAge],
  },
  {
    ruleId: "too-many-protected",
    title: "More than nine other people are named",
    severity: "info",
    when: "The count of other protected people is greater than 9.",
    formSection: "People",
    indianaRule:
      "The instructions say the law-enforcement registry allows 9 protected household members on one order. A second petition is needed for more people.",
    citations: [C.ninePeople, C.onlyYouProtected],
  },
  {
    ruleId: "related-case-missing",
    title: "Another case is mentioned, without details",
    severity: "worth-checking",
    when: "You said there is another court case and the note is blank.",
    formSection: "County",
    indianaRule:
      "Paragraph 4 asks for other cases. The deskbook says that if a court already has a related case, the protection-order petition must be filed in that court. The court may ask for the case name, number, and county.",
    citations: [C.continuingJurisdiction, C.school],
  },
  {
    ruleId: "related-case-listed",
    title: "Bring the other case information",
    severity: "info",
    when: "You said there is another court case and wrote a note.",
    formSection: "County",
    indianaRule:
      "The court may ask whether that case means this petition has to be filed in the same court. This tool cannot tell you which court is the right one.",
    citations: [C.continuingJurisdiction, C.school],
  },
  {
    ruleId: "school-notice",
    title: "The school may need to be listed",
    severity: "info",
    when: "You and the respondent attend the same school.",
    formSection: "County",
    indianaRule:
      "The instructions say to note the school and the school corporation on paragraph 4 so the school can be notified.",
    citations: [C.school],
  },
  {
    ruleId: "sex-offense-no-charges-required",
    title: "A sex-offense petition does not require a criminal case",
    severity: "info",
    when: "A sex offense is checked.",
    formSection: "Grounds",
    indianaRule:
      "The instructions say criminal charges do not have to be filed before you ask for an order based on stalking or a sex offense. They also say a victim should seek help from police or the sheriff and the prosecutor.",
    citations: [C.chargesNotRequired],
  },
  {
    ruleId: "indefinite-order",
    title: "A lifetime order asks for conviction information",
    severity: "worth-checking",
    when: "You ask for an indefinite order and have not marked that the cause number, court, and conviction date will go on the form.",
    formSection: "Relief",
    indianaRule:
      "The form’s lifetime-order lines are for a respondent who must register as a lifetime sex or violent offender. The form asks for the cause number, court, and date of conviction. The court may ask for those facts.",
    citations: [C.lifetimeBox, C.chargesNotRequired],
  },
  {
    ruleId: "form-not-recognized",
    title: "This file was not recognized as form PO-0100",
    severity: "info",
    when: "Fewer than five key answers were read from the uploaded file.",
    formSection: "People",
    indianaRule:
      "The check looks for the July 2026 PO-0100 layout: the county line, the party names, paragraph 1, the relationship lines, and the incident lines in paragraph 8. If those lines are not readable, the file is not scored as a listed denial reason.",
    citations: [C.groundsBoxes],
  },
  {
    ruleId: "field-not-read",
    title: "A part of the form was not read",
    severity: "info",
    when: "A listed denial reason would depend on a line the upload did not contain.",
    formSection: "People",
    indianaRule:
      "A missing date, place, or act is a problem only when that line was on the form and left blank. A line the file did not include is marked not read.",
    citations: [C.vagueDenial],
  },
  {
    ruleId: "old-incidents",
    title: "The newest incident is more than six months old",
    severity: "worth-checking",
    when: "Every incident with a full date is more than 180 days before today. The 180 days is this tool’s own threshold, not a rule from the sources.",
    formSection: "Incidents",
    indianaRule:
      "The instructions say an ex parte order is rare and granted in exceptional circumstances, and that the court reads the time, place, and acts of each incident. None of the sources sets a cutoff date. The court may ask how the most recent incident relates to the request now.",
    citations: [C.exParteRare, C.exParteMeaning, C.vagueDenial],
  },
  {
    ruleId: "future-date",
    title: "A date is after today",
    severity: "worth-checking",
    when: "An incident date reads as a calendar date later than today.",
    formSection: "Incidents",
    indianaRule:
      "The instructions list a vague time as a reason an ex parte order may be denied. A date in the future may be a typo the court asks about.",
    citations: [C.vagueDenial, C.describeIncidents],
  },
  {
    ruleId: "acts-unchecked",
    title: "Paragraph 7 is blank",
    severity: "worth-checking",
    when: "A ground in paragraph 1 is checked, and none of the acts in paragraph 7 is checked. On an upload this runs only when the act lines were read.",
    formSection: "Grounds",
    indianaRule:
      "The petition asks you to check each act the respondent committed. The instructions say to read each item carefully and be specific. The court may ask which acts the ground rests on.",
    citations: [C.groundsBoxes, C.beSpecific, C.factsDenial],
  },
  {
    ruleId: "relief-none",
    title: "No relief is checked in paragraph 9",
    severity: "worth-checking",
    when: "Nothing is checked in paragraph 9. On an upload this runs only when the relief lines were read.",
    formSection: "Relief",
    indianaRule:
      "Paragraph 9 is where the petition asks the court for specific orders. The e-filing tutorial says to select each relief you would like the court to grant.",
    citations: [C.tutorialReliefFields, C.immediateNote],
  },
  {
    ruleId: "relief-detail-blank",
    title: "A checked relief line has a blank to fill in",
    severity: "worth-checking",
    when: "An uploaded form has a relief line checked, and the blank under it (names, places, a vehicle, items, animals, weapons, a phone number, or other relief) was read and is empty.",
    formSection: "Relief",
    indianaRule:
      "Several relief lines on PO-0100 end with a blank for names, places, or a description. The e-filing tutorial says some relief asks for more fields. The instructions say people not named in paragraph 9 are not protected.",
    citations: [C.tutorialReliefFields, C.familyNamesBlank, C.onlyYouProtected],
  },
  {
    ruleId: "relief-detail-unchecked",
    title: "A relief blank is filled in, and its line is not checked",
    severity: "worth-checking",
    when: "An uploaded form has words written in the blank under a relief line (names, places, a vehicle, items, animals, weapons, a phone number, or other relief), and the line itself was read as unchecked.",
    formSection: "Relief",
    indianaRule:
      "Paragraph 9 asks you to check each request that applies. The e-filing tutorial says to select each relief you want the court to grant.",
    citations: [C.reliefCheckAll, C.tutorialReliefFields],
  },
  {
    ruleId: "household-members",
    title: "Protected family members and paragraph 9 do not line up",
    severity: "worth-checking",
    when: "A family or household relief line is checked and no other protected person is counted, or other protected people are counted and no family or household relief line is checked.",
    formSection: "Relief",
    indianaRule:
      "The instructions say that if you do not list other family or household members in paragraph 9, and also on the Confidential Form, you will be the only person protected. The e-filing tutorial asks for the names and information of household members.",
    citations: [C.onlyYouProtected, C.tutorialHousehold, C.tutorialRequired, C.ninePeople],
  },
  {
    ruleId: "relief-children-mismatch",
    title: "Child-related relief with no family relationship marked",
    severity: "worth-checking",
    when: "Parenting time or child support is checked, and the respondent is marked as not a family or household member.",
    formSection: "Relief",
    indianaRule:
      "The parenting time and child support lines on PO-0100 refer to “our minor child(ren).” The court may ask how that fits the relationship marked in paragraph 2.",
    citations: [C.childrenRelief, C.hearingOnly],
  },
  {
    ruleId: "sign-and-date",
    title: "The signature block looks incomplete",
    severity: "worth-checking",
    when: "An uploaded form’s signature block was read, and the date has no calendar date or the printed name line is blank. A handwritten signature cannot be read, so this checks only the typed lines.",
    formSection: "Filing",
    indianaRule:
      "The instructions say to sign and date the petition. When e-filing, the tutorial says an electronic signature is “/s/” followed by your typed name.",
    citations: [C.signAndDate, C.signatureBlock, C.tutorialSignature],
  },
  {
    ruleId: "name-mismatch",
    title: "Your name is written two different ways",
    severity: "worth-checking",
    when: "The printed name in the signature block does not match the petitioner name at the top of an uploaded form.",
    formSection: "People",
    indianaRule:
      "The instructions say to fill in your name and the respondent’s full name at the top of the petition. The signature block repeats your printed name.",
    citations: [C.bothNames, C.signatureBlock],
  },
  {
    ruleId: "court-county",
    title: "The court or county at the top does not line up",
    severity: "worth-checking",
    when: "On an uploaded form, the court name in the caption is blank, names a different county than “COUNTY OF,” or the county is not one of Indiana’s 92 counties.",
    formSection: "County",
    indianaRule:
      "The instructions say to fill in the name of the county where the case will be filed and the court name.",
    citations: [C.countyAndCourt, C.venue],
  },
  {
    ruleId: "confidential-form",
    title: "Reminder: the Confidential Form and Notice of Exclusion",
    severity: "info",
    when: "Shown for every recognized petition, as a filing reminder.",
    formSection: "Filing",
    indianaRule:
      "The instructions say the Confidential Form must be submitted with the petition, and the Notice of Exclusion with the Confidential Form. They also say the respondent’s date of birth or Social Security number and a current address help with service and with the national registry. Those details go on the Confidential Form, not the public petition.",
    citations: [C.confidentialWithPetition, C.noticeOfExclusion, C.serviceInfo, C.registryNeedsDob, C.serviceAddress, C.tutorialRespondent],
  },
];

export const RULE_CATALOG: RuleCatalogEntry[] = ENTRIES.map((entry) => ({
  ...entry,
  question: questionFor(entry.ruleId),
}));

export function catalogById(ruleId: string): RuleCatalogEntry {
  const entry = RULE_CATALOG.find((rule) => rule.ruleId === ruleId);
  if (!entry) {
    throw new Error(`Unknown rule: ${ruleId}`);
  }
  return entry;
}
