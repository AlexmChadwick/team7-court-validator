import type { Flag } from "./types";

/**
 * What each check says to the person, in their words.
 *
 * The rule catalog (catalog.ts) keeps the legal reasoning, the court's quotes and the citations, which show under
 * "Why this matters". These are the words in front of that:
 *  - fill: the title in the fill-out flow, where the person answers questions and never sees paragraph numbers.
 *    Says what to do, or what is missing, in the screens' own words ("reasons", "they", "what you want the order to
 *    do").
 *  - upload: the title on the results of an uploaded form, where the person will change their own paper form, so it
 *    may name the part of the form ("paragraph 1").
 *  - fix: one line on what to do, under the title in the fill-out flow.
 *
 * A check with no entry here (characters the PDF can't print) keeps the title it was raised with.
 */
export interface CheckWords {
  fill: string;
  upload: string;
  fix: string;
}

const SHORTEN = "This line on the form is short. Use an abbreviation or an initial.";
const SAME = (title: string, fix: string): CheckWords => ({ fill: title, upload: title, fix });

export const CHECK_WORDS: Readonly<Record<string, CheckWords>> = {
  // Why you're asking
  "no-ground": {
    fill: "Choose at least one reason",
    upload: "No reason is checked in paragraph 1",
    fix: "Choose the reasons that match what happened: domestic violence, a sex offense, stalking or harassment.",
  },
  "paragraph1-unchecked": {
    fill: "Choose the reason that goes with what they did",
    upload: "Paragraph 1 has no reason checked",
    fix: "You chose what they did, but no reason. Choose the reason those acts belong to.",
  },
  "harassment-no-ex-parte": SAME("With harassment alone, there’s no same-day order", "You can still file. The judge decides after a hearing."),
  "sex-offense-no-charges-required": SAME("You don’t need a criminal case for a sex offense", "Say what happened, when and where."),
  "acts-unchecked": {
    fill: "Choose what they did",
    upload: "Nothing is checked in paragraph 7",
    fix: "Choose the things that match what happened.",
  },
  "family-acts-nonfamily": {
    fill: "Some of what they did counts only between family",
    upload: "A family-only act is checked for someone who isn’t family",
    fix: "Check which reason each thing they did belongs to. Stalking, a sex offense and harassment don’t need family.",
  },
  "dv-acts-unclear": {
    fill: "Say what they did that was violent or threatening",
    upload: "Domestic violence is checked, but no violent act is described",
    fix: "Choose what they did, and describe it in an incident.",
  },
  "facts-dictate": SAME("The judge reads what happened, not just the choices", "Check that the reasons you chose match what you wrote."),

  // How you know them
  "missing-family-relationship": {
    fill: "Domestic violence needs a family or household relationship",
    upload: "Domestic violence is checked, but no family relationship is",
    fix: "If they’re family or household, choose how. If not, stalking, a sex offense or harassment may fit instead.",
  },
  "relationship-skipped": {
    fill: "Choose how you know them",
    upload: "No relationship line is checked in paragraph 2",
    fix: "Domestic violence depends on how you know them. Choose the line that fits best.",
  },
  "relationship-other-ground": {
    fill: "No family relationship, but another reason is chosen",
    upload: "No family relationship is marked, but another reason is",
    fix: "The court will look at the other reasons you chose.",
  },
  "relationship-detail": {
    fill: "Say how you’re related",
    upload: "The “Respondent is my ___” line is blank",
    fix: "Write how you’re related, such as sister or former stepfather.",
  },
  "indefinite-order": {
    fill: "Add the conviction details",
    upload: "A lifetime order needs the conviction details",
    fix: "Write the cause number, court, state and date of the conviction.",
  },
  "offense-overflow": SAME("Shorten the conviction details", SHORTEN),

  // What happened, across incidents
  "no-incident-facts": {
    fill: "Describe at least one incident",
    upload: "No incident is described in paragraph 8",
    fix: "Say when and where it happened, and what they did or said.",
  },
  "stalking-under-two": {
    fill: "Stalking needs at least two incidents",
    upload: "Stalking is checked, with fewer than two incidents",
    fix: "If it happened more than once, add each time as its own incident.",
  },
  "stalking-fear": {
    fill: "Say how it made you feel",
    upload: "The stalking story doesn’t say how you felt",
    fix: "Say in your own words if you felt frightened, threatened or intimidated.",
  },
  "harassment-not-repeated": {
    fill: "Harassment needs more than one time",
    upload: "Harassment is checked, with fewer than two incidents",
    fix: "If it happened more than once, add each time as its own incident.",
  },
  "protected-activity": SAME("Part of the story may be about a case or a report", "Keep the focus on what they did to you."),
  "thin-acts": {
    fill: "Add what they did, not just how it felt",
    upload: "What happened could be more specific",
    fix: "Add one thing they did, or the words they said.",
  },
  "repeated-text": SAME("A sentence is repeated", "If it’s the same event twice, keep one. If not, say what was different."),
  "acts-not-described": {
    fill: "Describe each thing you said they did",
    upload: "A checked act isn’t in the story",
    fix: "Each thing you chose should appear in an incident. If it didn’t happen, uncheck it.",
  },
  "duplicate-incident": SAME("Two incidents look the same", "If it’s one event, remove the extra. If it’s two, say what was different."),
  "same-day-incidents": SAME("Most incidents are on the same day", "Check that these are separate events, not one told more than once."),
  "old-incidents": SAME("The latest incident was over 6 months ago", "If it still affects your safety now, say how."),
  "future-date": SAME("A date is after today", "Check how you wrote it."),

  // What happened, one incident
  "vague-time": {
    fill: "Add when it happened",
    upload: "An incident has no date",
    fix: "Write the date. If you only know the month, say so.",
  },
  "partial-date": {
    fill: "Add the full date, if you know it",
    upload: "A date may be too general",
    fix: "Give the month, day and year if you know them.",
  },
  "invalid-date": {
    fill: "Check the date",
    upload: "A date isn’t on the calendar",
    fix: "That month or day doesn’t exist. Check how you wrote it.",
  },
  "incident-date-overflow": SAME("Shorten the date", SHORTEN),
  "clock-time": {
    fill: "Add the time of day, if you remember it",
    upload: "The time of day is blank",
    fix: "Something like “about 9 p.m.” or “in the morning” is enough.",
  },
  "incident-time-overflow": SAME("Shorten the time", SHORTEN),
  "vague-place": {
    fill: "Add where it happened",
    upload: "An incident has no place",
    fix: "A city and the kind of place is enough.",
  },
  "thin-place": {
    fill: "Say which place you mean",
    upload: "A place is only a word like “home”",
    fix: "Add the city, or whose home or work it was.",
  },
  "vague-acts": {
    fill: "Say exactly what they did or said",
    upload: "An incident doesn’t say what they did",
    fix: "Words like “abusive” or “threatened me” aren’t enough on their own. Write what they did, or the words they used.",
  },
  "generic-wording": {
    fill: "Swap general words for what happened",
    upload: "Some wording is general, not a fact",
    fix: "Replace words like “toxic” or “all the time” with what they did. Fill in any blank like [date].",
  },
  "witnesses-blank": {
    fill: "Add who was there",
    upload: "The people-present line is blank",
    fix: "List everyone who was there, including you if you were.",
  },
  "self-not-listed": {
    fill: "Add yourself to who was there",
    upload: "Your name isn’t on the people-present line",
    fix: "You said you were there, so include “me” or your name.",
  },

  // How you know what happened
  "secondhand-no-affidavit": {
    fill: "Someone else saw it, so attach their sworn statement",
    upload: "The story is secondhand, with no affidavit",
    fix: "If you didn’t see it yourself, the person who did needs to sign a sworn statement.",
  },
  "secondhand-unsure": {
    fill: "Say whether you saw each incident yourself",
    upload: "Part of the story may be secondhand",
    fix: "For anything you didn’t see, attach a sworn statement from someone who did.",
  },
  "witness-must-attend": SAME("Whoever signs the affidavit may need to come to court", "Let them know about the hearing."),

  // Court and names
  "court-county": {
    fill: "The court and the county don’t match",
    upload: "The court or county at the top doesn’t match",
    fix: "The clerk’s office can tell you the court’s name for your county.",
  },
  "court-name-overflow": SAME("Shorten the court’s name", SHORTEN),
  "name-the-county": {
    fill: "Choose the county",
    upload: "The county at the top is blank",
    fix: "Choose the county where you’ll file.",
  },
  "county-overflow": SAME("Shorten the county", SHORTEN),
  "venue-not-met": {
    fill: "Say why this county is the right one",
    upload: "No county reason is checked in paragraph 5",
    fix: "Choose at least one: you live there, they live there, or something happened there.",
  },
  "venue-unsure": {
    fill: "You’re not sure about the county",
    upload: "The county reason is “not sure”",
    fix: "Ask the clerk’s office which county can take your petition.",
  },
  "petitioner-name-missing": {
    fill: "Add your name",
    upload: "Your name is blank at the top",
    fix: "Write your full name.",
  },
  "petitioner-name-overflow": SAME("Shorten your name to fit", SHORTEN),
  "respondent-name-missing": {
    fill: "Add their name",
    upload: "Their name is blank at the top",
    fix: "The court uses it to find them and give them the order.",
  },
  "respondent-name-overflow": SAME("Shorten their name to fit", SHORTEN),
  "correct-legal-name": {
    fill: "The court needs their correct legal name",
    upload: "The petition needs their correct legal name",
    fix: "Use the name on their ID, if you know it.",
  },
  "party-names-same": {
    fill: "Both names are the same",
    upload: "Your name and theirs are the same",
    fix: "Check that your name and theirs are each in the right place.",
  },
  "age-missing": {
    fill: "Add their age, if you know it",
    upload: "Their age is blank",
    fix: "Write it as a number of years.",
  },
  "age-unclear": {
    fill: "Write their age as a number",
    upload: "The age isn’t a number",
    fix: "For example: 34.",
  },
  "juvenile-respondent": SAME("They’re under 18", "Ask the clerk’s office how cases with someone under 18 are handled."),
  "respondent-age-overflow": SAME("Shorten their age to fit", SHORTEN),
  "public-address-skipped": {
    fill: "Say if you’re OK sharing this address",
    upload: "The public-address question is blank",
    fix: "This address isn’t kept private. Use one you’re comfortable with them seeing.",
  },
  "public-address": SAME(
    "This address will be public",
    "To keep your home address private, use a PO box here and put your home address on the Confidential Form.",
  ),
  "related-case-missing": {
    fill: "Add the other court case",
    upload: "Another case is mentioned, without details",
    fix: "Write its name, number, and county and state.",
  },
  "related-case-listed": SAME("Bring the other case’s details when you file", "Tell the clerk about it."),
  "school-notice": {
    fill: "The school may be told about the order",
    upload: "The school may need to be listed",
    fix: "Name the school and the school corporation.",
  },

  // What you're asking for
  "relief-none": {
    fill: "Choose what you want the order to do",
    upload: "Nothing is checked in paragraph 9",
    fix: "Choose at least one thing for the judge to order.",
  },
  "relief-children-mismatch": {
    fill: "Requests about children need a family relationship",
    upload: "Child-related requests, but no family relationship",
    fix: "Check the relationship you chose and the requests about your children.",
  },
  "ex-parte-not-automatic": SAME("A same-day order isn’t automatic", "The judge decides from what you wrote."),
  "hearing-only-relief": SAME("Some requests wait for a hearing", "Parenting time, money, weapons and phone numbers are decided at a hearing."),
  "prompt-hearing-relief": SAME("A hearing will still be set within 30 days", "Ask the clerk for the hearing date when you file."),
  "relief-detail-blank": {
    fill: "Fill in the details for what you asked for",
    upload: "A checked request has a blank to fill in",
    fix: "Some requests need names, places or other details.",
  },
  "relief-detail-unchecked": {
    fill: "Details are written for a request you didn’t choose",
    upload: "A request’s blank is filled in, but it isn’t checked",
    fix: "Choose the request if you want the judge to consider it.",
  },
  "amount-overflow": SAME("Shorten the amount", SHORTEN),
  "household-members": {
    fill: "Who you want protected doesn’t line up",
    upload: "Protected family members and paragraph 9 don’t line up",
    fix: "Name each family or household member you want protected.",
  },
  "too-many-protected": {
    fill: "One order protects up to 9 other people",
    upload: "More than nine other people are named",
    fix: "Ask the clerk’s office how to protect more people.",
  },

  // Sign
  "sign-and-date": {
    fill: "Add your name as you’ll sign it",
    upload: "The signature part looks incomplete",
    fix: "Your name is printed under the signature line. You’ll sign and date it by hand.",
  },
  "name-mismatch": SAME("Your name is written two ways", "Write your name the same way at the top and where you sign."),
  "sign-name-overflow": SAME("Shorten the name you’ll sign with", SHORTEN),

  // Filing, and reading an uploaded file
  "confidential-form": SAME("Bring the Confidential Form and Notice of Exclusion", "You file them with the petition. This site doesn’t fill them out."),
  "form-not-recognized": SAME("This may not be form PO-0100", "Check that you chose your petition, or try a clearer copy."),
  "field-not-read": SAME("Part of the form couldn’t be read", "Check those parts on your copy."),
};

export type CheckFlow = "fill" | "upload";

/** The check's title for this flow, or the title it was raised with when it has no wording here. */
export function checkTitle(flag: Pick<Flag, "ruleId" | "title">, flow: CheckFlow): string {
  return CHECK_WORDS[flag.ruleId]?.[flow] ?? flag.title;
}

/** One line on what to do, or the check's own question when it has no wording here. */
/**
 * Rules whose advice depends on the words found ("It is important to note that" adds words but no facts). Their
 * fixed line in CHECK_WORDS talks about other words, so the visible fix line uses the engine's own advice
 * (QA-464 finding 8).
 */
const TEXT_DEPENDENT_FIX = new Set(["generic-wording", "repeated-text", "vague-acts"]);

export function checkFix(flag: Pick<Flag, "ruleId" | "question"> & Partial<Pick<Flag, "whatYouCanAdd">>): string {
  const advice = flag.whatYouCanAdd?.trim();
  if (advice && TEXT_DEPENDENT_FIX.has(flag.ruleId)) return advice;
  return CHECK_WORDS[flag.ruleId]?.fix ?? flag.question;
}
