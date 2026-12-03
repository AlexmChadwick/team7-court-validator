/**
 * Generic, filler, or copied wording in an incident description. These checks never block a
 * petition. Each hit names the phrase and a plain fix, so the filer can replace it with what
 * happened, in their own words. Quoted speech is skipped: a respondent's own words are facts.
 */

export type SlopKind = "label" | "frequency" | "filler" | "template" | "no-act";

export interface SlopHit {
  kind: SlopKind;
  /** The words as the filer wrote them, trimmed. Empty for "no-act". */
  phrase: string;
  fix: string;
}

export const SLOP_FIXES: Readonly<Record<SlopKind, string>> = {
  label: "That is a label, not a fact. Say what the person did or said that made you use this word.",
  frequency:
    "Pick one time you remember well and give its date, place, and what happened. Add other times as their own incidents only if they really happened.",
  filler: "Cut this phrase and start with what happened.",
  template: "This looks like a blank from a template. Put in the real detail, or delete it.",
  "no-act": "This is long but does not say what the person did. Name the act: what was done or said, and what happened next.",
};

const SUBJECT =
  String.raw`(?:he|she|they|respondent|the respondent|my (?:ex|ex-husband|ex-wife|ex-boyfriend|ex-girlfriend|ex-partner|husband|wife|boyfriend|girlfriend|partner|spouse|father|mother|dad|mom|stepfather|stepmother|son|daughter|brother|sister|neighbor|neighbour|roommate|landlord|coworker|co-worker))`;
const BE = String.raw`(?:is|was|are|were|has been|have been|had been|'s|’s|can be|gets|got|became|has become)`;
const INTENSIFIER = String.raw`(?:(?:very|so|really|extremely|incredibly|super|always|just|completely|totally|clearly|a very|a really|an extremely|such an?|a)\s+)*`;
const LABEL_WORD = String.raw`(?:abusive|toxic|manipulative|controlling|crazy|psycho|psychotic|unstable|dangerous|violent|aggressive|obsessive|obsessed|unhinged|evil|a monster|a narcissist|narcissistic|a stalker|an abuser|abuser|threatening|harassing|hostile|out of control|mentally ill|a danger|a threat|a bad person|a liar|insane)`;

/** "he is abusive", "my ex is so toxic", "she was very controlling". */
const LABEL = new RegExp(
  String.raw`\b${SUBJECT}\s+${BE}\s+${INTENSIFIER}${LABEL_WORD}\b(?!\s+(?:me|us|my|our|to|him|her|them|the|a|an|at|with|toward|towards|about|over|and threatened)\b)`,
  "gi",
);

/** Labels that need no subject: they summarize instead of describing. */
const LABEL_STANDALONE =
  /\b(?:gaslight(?:s|ed|ing)?|narcissistic abuse|emotional(?:ly)? abus(?:e|ed|ive|ing)|mental(?:ly)? abus(?:e|ed|ive|ing)|verbal(?:ly)? abus(?:e|ed|ive|ing)|psychological(?:ly)? abus(?:e|ed|ive|ing)|pattern of (?:abuse|abusive behavior|harassment|control|controlling behavior|intimidation|behavior)|coercive control|love[- ]bomb(?:ed|ing)?|trauma[- ]bond(?:ed|ing)?|made my life (?:a )?(?:hell|miserable)|living hell|ruined my life)\b/gi;

/** "all the time", "constantly", "countless times": a summary in place of one dated example. */
const FREQUENCY =
  /\b(?:all the time|constantly|nonstop|non-stop|every single day|every day and night|day and night|24\/7|countless times|too many times to count|more times than i can count|numerous times|over and over(?: again)?|again and again|never stops|on (?:multiple|several|many|numerous|countless) occasions|time after time|todo el tiempo|constantemente|sin parar|incontables veces|una y otra vez)\b/gi;

/** Padding and stock phrases that add words and no facts. */
const FILLER =
  /\b(?:it is important to note(?: that)?|it's important to note(?: that)?|it is worth noting(?: that)?|it's worth noting(?: that)?|it should be noted(?: that)?|it goes without saying(?: that)?|needless to say|to be honest|to be perfectly honest|in conclusion|in summary|to summarize|all in all|for all intents and purposes|the fact of the matter is|with that being said|that being said|having said that|as previously (?:stated|mentioned)|as stated above|as mentioned above|i would like to (?:state|say|mention|emphasize|point out)|i want to emphasize|i am writing (?:this|to)|to whom it may concern|this petition is (?:being filed )?to|in today's world|navigate (?:this|these) (?:difficult|challenging)|a myriad of|plethora of|multifaceted|delve into|tapestry of|testament to|as an ai|as a language model|i hope this (?:helps|finds you)|furthermore|moreover)\b/gi;

/** Blanks left from a template, a sample, or a draft. */
const TEMPLATE =
  /(?:\[(?:insert|date|time|place|name|location|describe|respondent|petitioner|your|his|her|add|fill)[^\]]{0,40}\]|<(?:insert|date|name|place|describe)[^>]{0,40}>|\{(?:date|name|place|insert)[^}]{0,40}\}|\b(?:xx\/xx(?:\/xx(?:xx)?)?|lorem ipsum|tbd|to be determined|fill in (?:here|later|the date|the place)|describe (?:what happened|the incident) here|insert (?:date|name|place|details?) here|enter (?:date|details?) here)\b)/gi;

/** Everyday action verbs. A long description with any of these is describing something, so "no-act" stays quiet. */
const ACTION =
  /\b(?:said|says|saying|told|tells|telling|asked|asks|wrote|writes|sent|sends|took|takes|came|comes|went|goes|walked|ran|run|waited|waiting|stood|standing|sat|left|leaves|entered|opened|closed|locked|stole|took|damaged|destroyed|tore|cut|burned|recorded|filmed|photographed|pictures|photos|video|showed|tried|refused|put|grabbed|threw|hit|followed|called|texted|messaged|posted|yelled|screamed|cursed|swore|pointed|aimed|held|pulled|pushed|kept|took|drove|arrived|knocked|broke|entered|watched|tracked|dijo|vino|fue|llego|lleg[oó]|tom[oó]|mand[oó]|escribi[oó])\b/i;

/** Removes text inside quotation marks, keeping its length so offsets stay readable. */
export function withoutQuotes(text: string): string {
  return text.replace(/"[^"\n]{0,400}"|“[^”\n]{0,400}”|«[^»\n]{0,400}»/g, (quoted) => " ".repeat(quoted.length));
}

function collect(re: RegExp, text: string, kind: SlopKind, hits: SlopHit[], seen: Set<string>) {
  re.lastIndex = 0;
  for (const match of text.matchAll(re)) {
    const phrase = match[0].trim().replace(/\s+/g, " ");
    const key = `${kind}|${phrase.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ kind, phrase, fix: SLOP_FIXES[kind] });
  }
}

export interface SlopOptions {
  /** True when the description already names a concrete act, such as hit, followed, or texted. */
  hasAct: boolean;
  /** True when the incident has a full calendar date. A dated act with "constantly" is not flagged. */
  dated?: boolean;
}

/** Generic, filler, template, or summary wording in one incident description, in the order of the kinds above. */
export function findSlop(description: string, options: SlopOptions): SlopHit[] {
  const raw = description.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const text = withoutQuotes(raw);
  const hits: SlopHit[] = [];
  const seen = new Set<string>();
  collect(TEMPLATE, text, "template", hits, seen);
  collect(LABEL, text, "label", hits, seen);
  collect(LABEL_STANDALONE, text, "label", hits, seen);
  if (!(options.hasAct && options.dated)) collect(FREQUENCY, text, "frequency", hits, seen);
  collect(FILLER, text, "filler", hits, seen);
  const words = raw.split(" ").length;
  if (!options.hasAct && words >= 40 && !ACTION.test(raw)) hits.push({ kind: "no-act", phrase: "", fix: SLOP_FIXES["no-act"] });
  return hits;
}

function sentenceKey(sentence: string): string {
  return sentence
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9áéíóúñü' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface RepeatedSentence {
  /** The first time the sentence appears, as written. */
  sentence: string;
  /** 0-based description indexes where it appears, in order, with repeats. */
  places: number[];
}

/**
 * Sentences of 6 or more words that appear more than once across the descriptions, inside one
 * description or across several. Whole descriptions that are identical are left out when
 * `skipWhole` says they are already reported elsewhere.
 */
export function repeatedSentences(descriptions: string[], skipWhole: (a: number, b: number) => boolean = () => false): RepeatedSentence[] {
  const found = new Map<string, RepeatedSentence>();
  descriptions.forEach((description, index) => {
    const parts = description.replace(/\s+/g, " ").match(/[^.!?]+[.!?]*/g) ?? [];
    for (const part of parts) {
      const key = sentenceKey(part);
      if (key.split(" ").length < 6) continue;
      const entry = found.get(key);
      if (entry) entry.places.push(index);
      else found.set(key, { sentence: part.trim(), places: [index] });
    }
  });
  return [...found.values()].filter((entry) => {
    if (entry.places.length < 2) return false;
    const [first, ...rest] = entry.places;
    return !rest.every((other) => other !== first && skipWhole(first, other));
  });
}

function quoteList(phrases: string[]): string {
  const quoted = phrases.map((phrase) => `“${phrase}”`);
  if (quoted.length <= 2) return quoted.join(" and ");
  return `${quoted.slice(0, -1).join(", ")}, and ${quoted[quoted.length - 1]}`;
}

const MAX_PHRASES = 3;

/** The fix line for a finding card: each kind of wording found, quoted, then its fix. */
export function describeSlop(hits: SlopHit[]): string {
  const parts: string[] = [];
  const of = (kind: SlopKind) => hits.filter((hit) => hit.kind === kind).map((hit) => hit.phrase).slice(0, MAX_PHRASES);
  const template = of("template");
  if (template.length) parts.push(`${quoteList(template)} ${template.length > 1 ? "look" : "looks"} like a blank from a template. Put in the real detail, or delete it.`);
  const labels = of("label");
  if (labels.length) {
    parts.push(
      `${quoteList(labels)} ${labels.length > 1 ? "are labels" : "is a label"}, not ${labels.length > 1 ? "facts" : "a fact"}. Say what the person did or said that made you use ${labels.length > 1 ? "these words" : "this word"}.`,
    );
  }
  const frequency = of("frequency");
  if (frequency.length) {
    parts.push(`${quoteList(frequency)} ${frequency.length > 1 ? "sum" : "sums"} up many times at once. ${SLOP_FIXES.frequency}`);
  }
  const filler = of("filler");
  if (filler.length) parts.push(`${quoteList(filler)} ${filler.length > 1 ? "add" : "adds"} words but no facts. ${SLOP_FIXES.filler}`);
  if (hits.some((hit) => hit.kind === "no-act")) parts.push(SLOP_FIXES["no-act"]);
  return parts.join(" ");
}

/** The fix line for repeated sentences, with where each one appears. */
export function describeRepeats(repeats: RepeatedSentence[], labelFor: (index: number) => string): string {
  const shown = repeats.slice(0, 2).map((repeat) => {
    const words = repeat.sentence.split(" ");
    const short = words.length > 12 ? `${words.slice(0, 12).join(" ")}...` : repeat.sentence;
    const where = [...new Set(repeat.places)].map(labelFor);
    const place = where.length === 1 ? `more than once in ${where[0]}` : `in ${where.join(" and ")}`;
    return `“${short}” appears ${place}.`;
  });
  const more = repeats.length > 2 ? ` ${repeats.length - 2} more ${repeats.length - 2 === 1 ? "sentence is" : "sentences are"} repeated too.` : "";
  return `${shown.join(" ")}${more} Say it once. If each time was different, write what was different about it: the date, the place, and what was done or said.`;
}
