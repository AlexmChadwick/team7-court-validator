import type { ActType, Incident } from "./types";

const DATE_MISSING = new Set([
  "",
  "unknown",
  "unsure",
  "n/a",
  "na",
  "none",
  "not sure",
  "?",
  "-",
  "--",
  "idk",
  "somewhere",
  "around",
]);

const PLACE_MISSING = new Set([
  "",
  "unknown",
  "unsure",
  "n/a",
  "na",
  "none",
  "somewhere",
  "around",
  "various",
  "anywhere",
  "?",
  "-",
]);

const PLACE_THIN = new Set([
  "home",
  "house",
  "my house",
  "my home",
  "work",
  "my work",
  "school",
  "car",
  "outside",
  "apartment",
  "the apartment",
  "town",
  "nearby",
]);

/**
 * A general place with only an article or possessive in front, such as
 * "his house" or "the parking lot". This list is the tool's own heuristic.
 */
const GENERIC_PLACE =
  /^(?:(?:at|in|on|near|outside|inside)\s+)?(?:(?:my|his|her|their|our|the|a|an)\s+)?(?:house|home|apartment|place|car|truck|work|job|school|room|bedroom|kitchen|yard|driveway|street|parking lot|store|office|porch|garage|outside)$/;

const VAGUE_PHRASES = [
  "was mean",
  "was abusive",
  "abused me",
  "was violent",
  "harassed me",
  "threatened me",
  "scared me",
  "bothered me",
  "it was bad",
  "stuff happened",
  "was bad to me",
  "inappropriate behavior",
  "stalked me",
];

const SPECIFIC_ACT =
  /\b(?:hit|hits|hitting|punch(?:ed|ing)?|slap(?:ped|ping)?|push(?:ed|ing)?|shov(?:e|ed|ing)|grab(?:bed|bing)?|chok(?:e|ed|ing)|strangl(?:e|ed|ing)|kick(?:ed|ing)?|thr(?:ew|ow|own)|follow(?:ed|ing|s)?|text(?:s|ed|ing)?|call(?:ed|ing|s)?|email(?:ed|ing|s)?|messag(?:e|ed|es|ing)|broke|broken|smash(?:ed|ing)?|gun|knife|weapon|pinned|blocked|trapped|spied|posted|drove|driving|yelled|screamed|shouted|knocked|banged|slammed|beat|beaten|beating|bit (?:me|my|him|her)|bitten|bite|dragged|dragging|stabbed|stabbing|scratched|tackled|elbowed|smothered|headbutted|spat|spit|kill|tracked|tracker|tracking|parked|watched)\b|\b(?:showed up|waited outside|came to my|stood outside|stood close|threatened to|said (?:he|she|they) would|told me (?:he|she|they) would|drove by|pulled my hair|shook me|sat outside|broke into)\b/i;

const FEAR =
  /\b(?:frighten(?:ed|ing)?|afraid|scared|scary|fearful|feared|fear|terrified|terrifying|terrorized|terror|intimidat(?:ed|ing)|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe|fearing|frightens|scares|terrifies|feel threatened|feeling threatened|(?:do|does) not feel safe|(?:don|doesn)'t feel safe|no longer feel safe)\b/i;

const NON_DATE =
  /\b(?:several occasions|many times|multiple times|at least [a-z0-9]+ times|\d+ times|months before|weeks before|years before|before i filed|ongoing|over time|various dates|different dates|repeatedly|every day|all the time|for months|for years)\b/i;

/**
 * Protected activity is about what the Respondent did: suing, filing a case,
 * reporting to the police, filming in public, or a property dispute.
 * The Petitioner calling the police or filing their own case is not the
 * Respondent's protected activity, so first-person clauses are skipped.
 */
const PROTECTED_NEUTRAL =
  /\b(?:property disputes?|boundary disputes?|filmed in public|filming in public|recording in public)\b/i;

const PROTECTED_LEGAL =
  /\b(?:lawsuits?|sued|sues|suing|court filings?|filed (?:a |the )?(?:lawsuit|case|petition|motion|complaint|for divorce|divorce|for custody|for child support)|(?:child support|custody) (?:case|filing|petition|hearing|motion)s?|took me to court|went to court|filed in court|asked (?:the|a) (?:court|judge) for)\b/i;

const PROTECTED_POLICE =
  /\b(?:called (?:the )?(?:police|cops|911)|police reports?|reported (?:me|us|it) to (?:the )?police|went to the police|made a (?:police )?report|filed a (?:police )?report)\b/i;

const SUBJECT =
  /\b(i|we|he|she|they|respondent|his (?:lawyer|attorney)|her (?:lawyer|attorney)|their (?:lawyer|attorney))\b/gi;

const AGAINST_ME = /\b(?:on me|against me|about me|reported me|sued me|took me)\b/i;

function nearestSubject(before: string): "first" | "third" | "none" {
  let last = "";
  for (const match of before.matchAll(SUBJECT)) last = (match[1] ?? "").toLowerCase();
  if (!last) return "none";
  return last === "i" || last === "we" ? "first" : "third";
}

function sentences(text: string): string[] {
  return text
    // No lookbehind: Safari before 16.4 cannot parse it, and this file is in the main bundle.
    .replace(/([.;!?])\s+/g, "$1\n")
    .split(/\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function protectedInSentence(sentence: string): boolean {
  if (PROTECTED_NEUTRAL.test(sentence)) return true;
  const legal = PROTECTED_LEGAL.exec(sentence);
  if (legal && nearestSubject(sentence.slice(0, legal.index)) !== "first") return true;
  const police = PROTECTED_POLICE.exec(sentence);
  if (police) {
    const subject = nearestSubject(sentence.slice(0, police.index));
    if (subject === "third") return true;
    if (subject === "none" && AGAINST_ME.test(sentence)) return true;
  }
  return false;
}

const ACT_CUES: Record<ActType, RegExp> = {
  "attempted-harm":
    /\b(?:tried to|attempted to|swung|lunged|went to hit|started to hit)\b/i,
  "threatened-harm":
    /\b(?:threats?|threatened|threatening|said (?:he|she|they) would|told me (?:he|she|they) would|harm(?:ed|s|ing)?|follow(?:ed|ing|s)?|kill)\b/i,
  "caused-harm":
    /\b(?:hits?|hitting|punches|punched|punching|punch|pushes|pushed|pushing|push|slaps|slapped|slapping|slap|shoves|shoved|shoving|shove|grabs|grabbed|grabbing|grab|chokes|choked|choking|choke|strangles|strangled|strangling|strangle|kicks|kicked|kicking|kick|injured|injuries|injury|bruised|bruises|bruise|hurts|hurting|hurt|threw|thrown|throwing|bled|bleeding|harm(?:ed|s|ing)?|beat|beats|beaten|beating|bit (?:me|my|him|her)|bitten|bite|bites|dragged|dragging|stabbed|stabbing|scratched|tackled|elbowed|smothered|headbutted|pulled my hair|shook me)\b/i,
  "fear-of-harm":
    /\b(?:frighten(?:ed|ing)?|afraid|scared|scary|fearful|feared|fear|terrified|terrifying|terrorized|terror|intimidat(?:ed|ing)|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe|fearing|frightens|scares|terrifies|feel threatened|feeling threatened|(?:do|does) not feel safe|(?:don|doesn)'t feel safe|no longer feel safe|harm(?:ed|s|ing)?|threat(?:en(?:ed|ing|s)?)?|follow(?:ed|ing|s)?)\b/i,
  "forced-sex": /\b(?:sexual|rapes|raped|rape|forced me|molested|molesting|molest)\b/i,
  stalking:
    /\b(?:follows|followed|following|follow|texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|emails|emailed|emailing|email|showed up|waited|drove by|parked|watched|watching|stood close)\b/i,
  "sex-offense": /\b(?:sexual|rapes|raped|rape|molested|molesting|molest|groomed|grooming|groom)\b/i,
  "animal-cruelty": /\b(?:animals|animal|pets|pet|dogs|dog|cats|cat|horses|horse)\b/i,
  "repeated-harassment":
    /\b(?:texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|emails|emailed|emailing|email|contacts|contacted|contacting|contact|harassed|harassing|harassment|harass|follows|followed|following|follow|showed up|posted|knocks|knocked|knocking)\b/i,
};

const HARM =
  /\b(?:hits?|punched|punches|punching|punch|pushed|pushes|pushing|push|slapped|slaps|slapping|slap|shoved|shoves|shoving|shove|grabbed|grabs|grabbing|grab|choked|chokes|choking|choke|strangled|strangles|strangling|strangle|kicked|kicks|kicking|kick|threw|thrown|injur(?:y|ies|ed|ing)|bruis(?:e|es|ed|ing)|bleed(?:ing)?|bled|afraid|fear(?:ful|ed)?|frighten(?:ed|ing)?|threat(?:en(?:ed|ing|s)?)?|unsafe|scared|terrified|petrified|hurts?|hurting|hurt|harm(?:ed|s|ing)?|weapons?|guns?|knives|knife|animals?|pets?|dogs?|cats?|forced|raped|rapes|rape|sexual|blocked|blocks|blocking|block|beat|beats|beaten|beating|bit (?:me|my|him|her)|bitten|bite|dragged|stabbed|scratched|tackled|elbowed|smothered|headbutted|kill)\b/i;

const SECONDHAND =
  /\b(?:i was told|someone told me|i heard that|i did not see|i didn't see|i was not there|i wasn't there|secondhand|neighbor saw|my friend saw|my friend told me|i found out later)\b/i;

/** Phone keyboards often type a curly apostrophe. The word lists use a straight one. */
function plain(value: string): string {
  return value.replace(/[\u2018\u2019]/g, "'");
}

export function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function wordCount(value: string): number {
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return 0;
  return text.split(" ").length;
}

function hasMonth(value: string): boolean {
  return /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/.test(value);
}

/** Phrases that count back from the filing day, such as "yesterday" or "two weeks ago". */
const RELATIVE_DATE =
  /\b(?:yesterday|today|tonight|last night|this (?:morning|afternoon|evening)|the other day|(?:last|this past|this|earlier this) (?:week|weekend|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple|a couple of|several|\d+) (?:days?|weeks?|months?|years?) ago)\b/;

/** A written date shape whose month or day the calendar can reject. */
const CALENDAR_SHAPE =
  /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}([/.\\-])\d{1,2}\1\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+\d{4})\b/;

export function classifyDate(raw: string): "missing" | "partial" | "specific" | "invalid" {
  const s = normalize(raw);
  if (!s || DATE_MISSING.has(s)) return "missing";
  if (parseIncidentDate(s)) return "specific";
  if (CALENDAR_SHAPE.test(s)) return "invalid";
  if (/\d{1,2}[/.\\-]\d{1,2}[/.\\-]\d{2,4}/.test(s)) return "specific";
  if (RELATIVE_DATE.test(s)) return "partial";
  const month = hasMonth(s);
  const day = /\b\d{1,2}\b/.test(s);
  if (month && day) return /\b(?:19|20)\d{2}\b/.test(s) ? "specific" : "partial";
  if (NON_DATE.test(s)) return "missing";
  if (month || /\b(?:19|20)\d{2}\b/.test(s)) return "partial";
  return "missing";
}

export function classifyPlace(raw: string): "missing" | "thin" | "ok" {
  const s = normalize(raw);
  if (PLACE_MISSING.has(s)) return "missing";
  if (PLACE_THIN.has(s) || GENERIC_PLACE.test(s) || s.length < 4) return "thin";
  return "ok";
}

export function hasSpecificAct(description: string): boolean {
  return SPECIFIC_ACT.test(plain(description));
}

export function hasFear(description: string): boolean {
  return FEAR.test(plain(description));
}

export function hasHarmWords(description: string): boolean {
  return HARM.test(plain(description));
}

const TIME_OF_DAY =
  /\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\b|\b\d{1,2}:\d{2}\b|\b(?:noon|midnight|morning|afternoon|evening|night|overnight|dawn|dusk|sunrise|sunset|lunchtime|bedtime|o'clock)\b/i;

/** True when the text already says a clock time or a part of the day. */
export function hasTimeOfDay(text: string): boolean {
  return TIME_OF_DAY.test(plain(text));
}

export function hasSecondhandCue(description: string): boolean {
  return SECONDHAND.test(plain(description));
}

export function classifyActs(
  description: string,
): "missing" | "vague" | "thin" | "ok" {
  const text = description.trim().replace(/\s+/g, " ");
  if (!text) return "missing";
  const words = text.split(/\s+/);
  const specific = hasSpecificAct(text);
  const lower = plain(text).toLowerCase();
  const vague = VAGUE_PHRASES.some((phrase) => lower.includes(phrase));
  if (specific) return "ok";
  if (words.length < 12 || (vague && words.length < 40)) return "vague";
  if (words.length >= 40) return "ok";
  return "thin";
}

export function describesAct(act: ActType, description: string): boolean {
  return ACT_CUES[act].test(plain(description));
}

export function hasProtectedActivity(text: string): boolean {
  return sentences(text).some(protectedInSentence);
}

export function incidentCounts(incident: Incident): boolean {
  return (
    wordCount(incident.description) >= 3 ||
    classifyDate(incident.date) !== "missing" ||
    classifyPlace(incident.place) !== "missing"
  );
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Reads a specific calendar date such as "September 12, 2026", "9/12/2026",
 * or "2026-09-12". Returns null for partial or relative dates.
 */
export function parseIncidentDate(raw: string): Date | null {
  const s = normalize(raw);
  if (!s) return null;
  const iso = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(s);
  if (iso) return safeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = /\b(\d{1,2})[/.\\-](\d{1,2})[/.\\-](\d{2}|\d{4})\b/.exec(s);
  if (slash) {
    const year = Number(slash[3]);
    return safeDate(year < 100 ? 2000 + year : year, Number(slash[1]), Number(slash[2]));
  }
  const named = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(s);
  if (named) return safeDate(Number(named[3]), MONTHS.indexOf(named[1] ?? "") + 1, Number(named[2]));
  const dayFirst = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})\b/.exec(s);
  if (dayFirst) return safeDate(Number(dayFirst[3]), MONTHS.indexOf(dayFirst[2] ?? "") + 1, Number(dayFirst[1]));
  return null;
}

function safeDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2200) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return date;
}
