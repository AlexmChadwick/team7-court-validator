import type { Incident } from "./types";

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
  /\b(?:hit|hits|hitting|punch(?:ed|ing)?|slap(?:ped|ping)?|push(?:ed|ing)?|shov(?:e|ed|ing)|grab(?:bed|bing)?|chok(?:e|ed|ing)|strangl(?:e|ed|ing)|kick(?:ed|ing)?|thr(?:ew|ow|own)|follow(?:ed|ing|s)?|text(?:s|ed|ing)?|call(?:ed|ing|s)?|email(?:ed|ing|s)?|messag(?:e|ed|es|ing)|broke|broken|gun|knife|weapon|pinned|blocked|trapped|spied|posted|drove|driving)\b|\b(?:showed up|waited outside|came to my|stood outside|stood close)\b/i;

const FEAR =
  /\b(?:frightened|frightening|afraid|scared|fearful|terrified|terrorized|intimidat(?:ed|ing)|felt threatened|was in fear|in fear|feared for)\b/i;

const HARM =
  /\b(?:hit|punch|push|slap|shove|grab|choke|strangl|kick|threw|injur|bruis|bleed|afraid|fear|frighten|threat|hurt|weapon|gun|knife|animal|pet|dog|cat|forced|rape|sexual|block)\w*/i;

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

export function classifyDate(raw: string): "missing" | "partial" | "specific" {
  const s = normalize(raw);
  if (DATE_MISSING.has(s)) return "missing";
  if (/\d{1,2}[/.\\-]\d{1,2}[/.\\-]\d{2,4}/.test(s)) return "specific";
  if (/\b(?:yesterday|today|last night|this morning)\b/.test(s)) return "specific";
  const month =
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/.test(s);
  const day = /\b\d{1,2}\b/.test(s);
  if (month && day) return "specific";
  return "partial";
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
  if (!specific && words.length < 8) return "vague";
  if (!specific && vague && words.length < 40) return "vague";
  if (words.length < 12 || !specific) return "thin";
  return "ok";
}

export function incidentCounts(incident: Incident): boolean {
  return (
    wordCount(incident.description) >= 3 ||
    classifyDate(incident.date) !== "missing" ||
    classifyPlace(incident.place) !== "missing"
  );
}
