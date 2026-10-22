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
  /\b(?:hit|hits|hitting|punch(?:ed|ing)?|slap(?:ped|ping)?|push(?:ed|ing)?|shov(?:e|ed|ing)|grab(?:bed|bing)?|chok(?:e|ed|ing)|strangl(?:e|ed|ing)|kick(?:ed|ing)?|thr(?:ew|ow|own)|follow(?:ed|ing|s)?|text(?:s|ed|ing)?|call(?:ed|ing|s)?|email(?:ed|ing|s)?|messag(?:e|ed|es|ing)|broke|broken|smash(?:ed|ing)?|gun|knife|weapon|pinned|blocked|trapped|spied|posted|drove|driving|yelled|screamed|shouted|knocked|banged|slammed)\b|\b(?:showed up|waited outside|came to my|stood outside|stood close|threatened to|said (?:he|she|they) would|drove by)\b/i;

const FEAR =
  /\b(?:frighten(?:ed|ing)?|afraid|scared|scary|fearful|feared|fear|terrified|terrifying|terrorized|terror|intimidat(?:ed|ing)|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe)\b/i;

const NON_DATE =
  /\b(?:several occasions|many times|multiple times|at least [a-z0-9]+ times|\d+ times|months before|weeks before|years before|before i filed|ongoing|over time|various dates|different dates|repeatedly|every day|all the time|for months|for years)\b/i;

const PROTECTED_ACTIVITY =
  /\b(?:lawsuits?|sued|suing|court filings?|filed (?:a |the )?(?:lawsuit|case|petition|for divorce|divorce)|police reports?|reported (?:him|her|them|it) to (?:the )?police|called (?:the )?police|(?:the )?police were called|went to the police|property disputes?|boundary disputes?|filmed in public|filming in public|recording in public|child support|custody|went to court|filed in court)\b/i;

const ACT_CUES: Record<ActType, RegExp> = {
  "attempted-harm":
    /\b(?:tried to|attempted to|swung|lunged|went to hit|started to hit)\b/i,
  "threatened-harm":
    /\b(?:threats?|threatened|threatening|said (?:he|she|they) would|told me (?:he|she|they) would|harm(?:ed|s|ing)?|follow(?:ed|ing|s)?)\b/i,
  "caused-harm":
    /\b(?:hits?|hitting|punches|punched|punching|punch|pushes|pushed|pushing|push|slaps|slapped|slapping|slap|shoves|shoved|shoving|shove|grabs|grabbed|grabbing|grab|chokes|choked|choking|choke|strangles|strangled|strangling|strangle|kicks|kicked|kicking|kick|injured|injuries|injury|bruised|bruises|bruise|hurts|hurting|hurt|threw|thrown|throwing|bled|bleeding|harm(?:ed|s|ing)?)\b/i,
  "fear-of-harm":
    /\b(?:frighten(?:ed|ing)?|afraid|scared|scary|fearful|feared|fear|terrified|terrifying|terrorized|terror|intimidat(?:ed|ing)|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe|harm(?:ed|s|ing)?|threat(?:en(?:ed|ing|s)?)?|follow(?:ed|ing|s)?)\b/i,
  "forced-sex": /\b(?:sexual|rapes|raped|rape|forced me|molested|molesting|molest)\b/i,
  stalking:
    /\b(?:follows|followed|following|follow|texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|emails|emailed|emailing|email|showed up|waited|drove by|parked|watched|watching|stood close)\b/i,
  "sex-offense": /\b(?:sexual|rapes|raped|rape|molested|molesting|molest|groomed|grooming|groom)\b/i,
  "animal-cruelty": /\b(?:animals|animal|pets|pet|dogs|dog|cats|cat|horses|horse)\b/i,
  "repeated-harassment":
    /\b(?:texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|emails|emailed|emailing|email|contacts|contacted|contacting|contact|harassed|harassing|harassment|harass|follows|followed|following|follow|showed up|posted|knocks|knocked|knocking)\b/i,
};

const HARM =
  /\b(?:hits?|punched|punches|punching|punch|pushed|pushes|pushing|push|slapped|slaps|slapping|slap|shoved|shoves|shoving|shove|grabbed|grabs|grabbing|grab|choked|chokes|choking|choke|strangled|strangles|strangling|strangle|kicked|kicks|kicking|kick|threw|thrown|injur(?:y|ies|ed|ing)|bruis(?:e|es|ed|ing)|bleed(?:ing)?|bled|afraid|fear(?:ful|ed)?|frighten(?:ed|ing)?|threat(?:en(?:ed|ing|s)?)?|unsafe|scared|terrified|petrified|hurts?|hurting|hurt|harm(?:ed|s|ing)?|weapons?|guns?|knives|knife|animals?|pets?|dogs?|cats?|forced|raped|rapes|rape|sexual|blocked|blocks|blocking|block)\b/i;

const SECONDHAND =
  /\b(?:i was told|someone told me|i heard that|i did not see|i didn't see|i was not there|i wasn't there|secondhand|neighbor saw|my friend saw|my friend told me|i found out later)\b/i;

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

export function classifyDate(raw: string): "missing" | "partial" | "specific" {
  const s = normalize(raw);
  if (!s || DATE_MISSING.has(s)) return "missing";
  if (/\d{1,2}[/.\\-]\d{1,2}[/.\\-]\d{2,4}/.test(s)) return "specific";
  if (/\b(?:yesterday|today|last night|this morning)\b/.test(s)) return "specific";
  const month = hasMonth(s);
  const day = /\b\d{1,2}\b/.test(s);
  if (month && day) return "specific";
  if (NON_DATE.test(s)) return "missing";
  if (month || /\b(?:19|20)\d{2}\b/.test(s)) return "partial";
  return "missing";
}

export function classifyPlace(raw: string): "missing" | "thin" | "ok" {
  const s = normalize(raw);
  if (PLACE_MISSING.has(s)) return "missing";
  if (PLACE_THIN.has(s) || s.length < 4) return "thin";
  return "ok";
}

export function hasSpecificAct(description: string): boolean {
  return SPECIFIC_ACT.test(description);
}

export function hasFear(description: string): boolean {
  return FEAR.test(description);
}

export function hasHarmWords(description: string): boolean {
  return HARM.test(description);
}

export function hasSecondhandCue(description: string): boolean {
  return SECONDHAND.test(description);
}

export function classifyActs(
  description: string,
): "missing" | "vague" | "thin" | "ok" {
  const text = description.trim().replace(/\s+/g, " ");
  if (!text) return "missing";
  const words = text.split(/\s+/);
  const specific = hasSpecificAct(text);
  const lower = text.toLowerCase();
  const vague = VAGUE_PHRASES.some((phrase) => lower.includes(phrase));
  if (specific) return "ok";
  if (words.length < 12 || (vague && words.length < 40)) return "vague";
  if (words.length >= 40) return "ok";
  return "thin";
}

export function describesAct(act: ActType, description: string): boolean {
  return ACT_CUES[act].test(description);
}

export function hasProtectedActivity(text: string): boolean {
  return PROTECTED_ACTIVITY.test(text);
}

export function incidentCounts(incident: Incident): boolean {
  return (
    wordCount(incident.description) >= 3 ||
    classifyDate(incident.date) !== "missing" ||
    classifyPlace(incident.place) !== "missing"
  );
}
