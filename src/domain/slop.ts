import { stripIdioms } from "./idioms";
/**
 * Generic, filler, or copied wording in an incident description. These checks never block a
 * petition. Each hit names the phrase and a plain fix, so the filer can replace it with what
 * happened, in their own words. Quoted speech is skipped: a respondent's own words are facts.
 * Labels, summaries, and filler are flagged only when the description names no act at all. A
 * description that says what was done can keep the filer's own words around it.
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
  filler: "You can cut it. The facts around it stay.",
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

/** The same labels in Spanish: "es un narcisista toxico", "era muy controladora". */
const LABEL_ES =
  /\b(?:es|era|fue|ha sido|se pone|se volvio|se volvió|es muy|era muy)\s+(?:(?:muy|tan|super|bien|un|una|el|la|bastante|demasiado)\s+)*(?:abusiv[oa]|t[oó]xic[oa]|manipulador[a]?|controlador[a]?|violent[oa]|agresiv[oa]|peligros[oa]|narcisista|loc[oa]|psic[oó]pata|monstruo|abusador[a]?|celos[oa]|obsesiv[oa]|mala persona)\b/gi;

const LABEL_STANDALONE_ES =
  /\b(?:patr[oó]n de (?:abuso|maltrato|control|violencia|acoso)|control coercitivo|abuso (?:emocional|psicol[oó]gico|verbal|mental|narcisista)|maltrato (?:emocional|psicol[oó]gico|verbal)|vivo en un infierno|un infierno|me hace la vida imposible|me arruin[oó] la vida|mi vida es miserable)\b/gi;

/**
 * "all the time", "constantly", "countless times": a summary in place of one dated example.
 * Phrases that also describe repetition inside one event ("over and over", "again and again",
 * "nonstop", "sin parar", "una y otra vez") are left out on purpose.
 */
const FREQUENCY =
  /\b(?:all the time|constantly|every single day|every day and night|day and night|24\/7|countless times|too many times to count|more times than i can count|numerous times|never stops|on (?:multiple|several|many|numerous|countless) occasions|todo el tiempo|constantemente|incontables veces)\b/gi;

/** Padding and stock phrases that add words and no facts. */
const FILLER =
  /\b(?:it is important to note(?: that)?|it's important to note(?: that)?|it is worth noting(?: that)?|it's worth noting(?: that)?|it should be noted(?: that)?|it goes without saying(?: that)?|needless to say|to be honest|to be perfectly honest|in conclusion|in summary|to summarize|all in all|for all intents and purposes|the fact of the matter is|with that being said|that being said|having said that|as previously (?:stated|mentioned)|as stated above|as mentioned above|i would like to (?:state|say|mention|emphasize|point out)|i want to emphasize|i am writing (?:this|to)|to whom it may concern|this petition is (?:being filed )?to|in today's world|navigate (?:this|these) (?:difficult|challenging)|a myriad of|plethora of|multifaceted|delve into|tapestry of|testament to|as an ai|as a language model|i hope this (?:helps|finds you)|furthermore|moreover)\b/gi;

/**
 * Blanks left from a template, a sample, or a draft. Only real placeholders match: "[insert ...]",
 * "[fill in ...]", "[describe ...]", or a bare "[date]", "[time]" or "[place]". A bracketed note such
 * as "[Respondent]", "[name]", "[address]", "[location]" or "[her name is withheld for safety]" is
 * how a filer hides a detail on purpose, so it is never flagged.
 */
const TEMPLATE =
  /(?:\[\s*(?:insert|fill in|describe|enter)\b[^\]]{0,40}\]|\[\s*(?:date|time|place)\s*\]|<\s*(?:insert|fill in|describe|enter)\b[^>]{0,40}>|<\s*(?:date|time|place)\s*>|\{\s*(?:insert|fill in|describe|enter)\b[^}]{0,40}\}|\{\s*(?:date|time|place)\s*\}|\b(?:xx\/xx(?:\/xx(?:xx)?)?|lorem ipsum|tbd|to be determined|fill in (?:here|later|the date|the place)|describe (?:what happened|the incident) here|insert (?:date|name|place|details?) here|enter (?:date|details?) here)\b)/gi;

/**
 * Everyday action verbs, past, present and base forms. A description with any of these says what was
 * done, so labels and summaries are left alone and "no-act" stays quiet. Tested on accent-folded text
 * (see `fold`), because a JavaScript \\b does not see an accented letter as a word letter.
 */
const ACTION =
  /\b(?:said|says|say|saying|told|tells|tell|telling|asked|asks|ask|wrote|writes|write|sent|sends|send|took|takes|came|comes|went|goes|walked|walks|ran|runs|waited|waits|waiting|stood|stands|standing|sat|sits|left|leaves|entered|enters|opened|opens|closed|closes|locked|stole|steals|steal|damaged|damages|destroyed|destroys|cut|cuts|recorded|records|filmed|films|photographed|showed|shows|tried|tries|refused|refuses|put|puts|grabbed|grabs|grab|threw|throws|throw|hit|hits|followed|follows|follow|called|calls|call|texted|texts|text|messaged|messages|message|posted|posts|yelled|yells|yell|screamed|screams|scream|cursed|curses|swore|pointed|points|aimed|aims|held|holds|pulled|pushed|pushes|push|kept|keeps|drove|arrived|arrives|knocked|knocks|broke|watched|watches|tracked|tracks|punch|punched|punches|kick|kicked|kicks|slap|slapped|slaps|choke|choked|chokes|strangle|strangled|strangles|beat|kill|kills|shoved|shoves|shove|bit|bites|bite|spit|spat|spits|slammed|slams|slam|dragged|drags|drag|pinned|pins|pin|squeezed|squeezes|squeeze|shook|shakes|shake|twisted|twists|twist|stabbed|stabs|shot|shoots|dijo|decia|vino|fue|llego|tomo|mando|mandaba|escribio|escribia|grito|gritaba|amenazo|amenazaba|golpeo|pego|empujo|agarro|persiguio|siguio|rompio|saco|encerro|encierro)\b/;

/**
 * An incident act: an action verb aimed at the filer, someone close to them, or their things ("took my keys", "came to
 * my work", "me dijo", "told the kids"). A chore or errand ("opens the kitchen window", "fue a la tienda por leche")
 * names a verb but no incident, so it does not switch off the label and summary checks.
 */
const INCIDENT_ACT = new RegExp(
  String.raw`${ACTION.source}(?:\s+[a-z']+){0,3}?\s+(?:me|us|my|our|mine|myself|mi|mis|nos|nuestr[oa]s?|(?:the|our|my|mis|los|las) (?:kids|children|baby|son|daughter|hij[oa]s?|nin[oa]s?))\b|\b(?:me|nos) ${ACTION.source}`,
);

/** Lower-case text with accents removed, so \\b and the word lists above read Spanish verbs correctly. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const blank = (quoted: string) => " ".repeat(quoted.length);

/**
 * Removes text inside quotation marks, keeping its length so offsets stay readable. Double, curly,
 * and angle quotes are removed, and so are single quotes ('...' or ‘...’) that open after the start,
 * a space, or a colon and close before a space, punctuation, or the end, so an apostrophe in
 * "don't" never opens one. A double quote that is never closed runs to the end of its sentence.
 */
export function withoutQuotes(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/"[^"\n]{0,400}"|“[^”\n]{0,400}”|«[^»\n]{0,400}»/g, blank)
    // An apostrophe between letters ("don't") stays inside a single-quoted span.
    .replace(/(^|[\s:(])('(?:[^'\n]|'(?=\p{L})){1,400}')(?=[\s.,;:!?)]|$)/gu, (_all, lead: string, quoted: string) => lead + blank(quoted))
    .replace(/["“][^.!?\n]*[.!?]?/g, blank);
}

/**
 * A detail the filer left out on purpose: a bracketed or parenthesized note that says withheld, redacted, for safety,
 * confidential, or undisclosed ("[name withheld for safety]", "[name withheld: location to be determined]"), a bare
 * "[name]", "[address]" or "[location]", or a plain "name withheld for safety". These are choices, not blanks, so they
 * are read before any template, witness, or place check and never asked to be filled in.
 */
const WITHHELD =
  /\[[^\]]{0,80}\b(?:withheld|redacted|for safety|confidential|undisclosed|omitted|private|not shared|left out)\b[^\]]{0,80}\]|\([^)]{0,80}\b(?:withheld|redacted|for safety|confidential|undisclosed|omitted|not shared|left out)\b[^)]{0,80}\)|\[\s*(?:my |her |his |their |the )?(?:name|names|address|location|street|home|school|work(?:place)?|city)\s*\]|\b(?:(?:my|her|his|their|the|a) )?(?:name|names|address|location)s? (?:is |are )?(?:withheld|redacted|kept private|not shared)(?: for (?:safety|my safety|her safety|their safety|privacy))?\b|\bwithheld for (?:safety|privacy)\b/gi;

/** True when the text holds a detail left out on purpose, such as "[name withheld for safety]". */
export function hasWithheldNote(text: string): boolean {
  WITHHELD.lastIndex = 0;
  const found = WITHHELD.test(text);
  WITHHELD.lastIndex = 0;
  return found;
}

/** The text with notes about withheld details blanked out, so a template check never reads them as blanks. */
export function withoutWithheld(text: string): string {
  return text.replace(WITHHELD, blank);
}

/** True when the text is a placeholder left from a template, such as "[insert place]". */
export function hasTemplateBlank(text: string): boolean {
  TEMPLATE.lastIndex = 0;
  const found = TEMPLATE.test(withoutWithheld(text).replace(/\s+/g, " "));
  TEMPLATE.lastIndex = 0;
  return found;
}

/** Template placeholders in any field, for the date, place, and people lines. */
export function findTemplateBlanks(text: string): SlopHit[] {
  const hits: SlopHit[] = [];
  collect(TEMPLATE, withoutWithheld(text).replace(/\s+/g, " "), "template", hits, new Set());
  return hits;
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
}

/** Generic, filler, template, or summary wording in one incident description, in the order of the kinds above. */
export function findSlop(description: string, options: SlopOptions): SlopHit[] {
  const raw = description.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const text = withoutWithheld(withoutQuotes(raw));
  const hits: SlopHit[] = [];
  const seen = new Set<string>();
  collect(TEMPLATE, text, "template", hits, seen);
  // A description that already says what was done keeps the filer's own words around it.
  const namesAct = options.hasAct || INCIDENT_ACT.test(stripIdioms(fold(raw)));
  if (!namesAct) {
    collect(LABEL, text, "label", hits, seen);
    collect(LABEL_STANDALONE, text, "label", hits, seen);
    collect(LABEL_ES, text, "label", hits, seen);
    collect(LABEL_STANDALONE_ES, text, "label", hits, seen);
    collect(FREQUENCY, text, "frequency", hits, seen);
  }
  // Filler is never the filer's testimony, so it is flagged next to an act too. A sentence that reports what the
  // respondent said or wrote is testimony, so filler words inside it are left alone.
  const plainSentences = (text.match(/[^.!?]+[.!?]*/g) ?? []).filter(
    (sentence) => !REPORTED_SPEECH.test(fold(sentence.replace(FILLER, " "))),
  );
  collect(FILLER, plainSentences.join(" "), "filler", hits, seen);
  const words = raw.split(" ").length;
  if (!namesAct && words >= 40) hits.push({ kind: "no-act", phrase: "", fix: SLOP_FIXES["no-act"] });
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

/** A sentence that reports what someone said or wrote. A threat said again is evidence, not filler. */
const REPORTED_SPEECH = new RegExp(
  [
    // English speech and writing verbs, and plain attribution without quotation marks ("his exact words were").
    "\\b(?:said|says|saying|say|told|tells|telling|tell|texted|texts|texting|messaged|messages|message|wrote|writes|writing|yelled|yells|yelling|screamed|screams|screaming|shouted|shouts|shouting|threatened|threatens|threatening|swore|swears|swearing|sent me|called me|asked|emailed|posted|warned|warns|warning|promised|promises|vowed|vows|insisted|insists|claimed|claims|admitted|bragged|whispered|replied|answered|repeated|words were|word was|exact words|in his words|in her words|quote)\\b",
    // Spanish verbs that only report speech.
    "\\b(?:dijo|dijeron|decia|decian|diciendo|dije|dijimos|le dije|conte|escribio|escribe|escriben|escribia|amenazo|amenaza|amenazan|amenazaba|amenazando|mensaje|mensajes|juro|prometio|advirtio|aviso que|sus palabras fueron)\\b",
    // Spanish forms that are also nouns or figures of speech count only with a person or "que": "me grito que", "dice que",
    // never "un grito" or "el reloj dice".
    "\\b(?:me|te|le|les|nos) (?:grito|grita|gritan|gritaba|gritaban|gritando|gritaron|dice|dicen|mando|manda|mandan|mandaba)\\b",
    "\\b(?:grito|grita|gritan|gritaba|gritando|gritaron|dice|dicen) (?:que|a (?:mi|su|sus|mis|la|el|los|las))\\b",
  ].join("|"),
);

function wordCount(text: string): number {
  const key = sentenceKey(text);
  return key ? key.split(" ").length : 0;
}

/**
 * Sentences of 6 or more words that appear more than once, inside one description or across
 * several. Quoted words and sentences that report speech are skipped. Across two incidents, a
 * sentence counts only when the repeated sentences make up most of both descriptions, so a
 * threat or detail that really happened twice is not flagged. Whole descriptions that are
 * identical are left out when `skipWhole` says they are already reported elsewhere.
 */
export function repeatedSentences(descriptions: string[], skipWhole: (a: number, b: number) => boolean = () => false): RepeatedSentence[] {
  const found = new Map<string, RepeatedSentence>();
  const totals = descriptions.map((description) => wordCount(withoutQuotes(description)));
  descriptions.forEach((description, index) => {
    const parts = withoutQuotes(description.replace(/\s+/g, " ")).match(/[^.!?]+[.!?]*/g) ?? [];
    for (const part of parts) {
      if (REPORTED_SPEECH.test(fold(part))) continue;
      const key = sentenceKey(part);
      if (!key || key.split(" ").length < 6) continue;
      const entry = found.get(key);
      if (entry) entry.places.push(index);
      else found.set(key, { sentence: part.replace(/\s+/g, " ").trim(), places: [index] });
    }
  });
  // Words two descriptions share through repeated sentences.
  const shared = new Map<string, number>();
  for (const [key, entry] of found) {
    const unique = [...new Set(entry.places)];
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const pair = `${unique[i]}|${unique[j]}`;
        shared.set(pair, (shared.get(pair) ?? 0) + key.split(" ").length);
      }
    }
  }
  const mostlyTheSame = (a: number, b: number) => {
    const words = shared.get(`${Math.min(a, b)}|${Math.max(a, b)}`) ?? 0;
    return words * 2 > totals[a] && words * 2 > totals[b];
  };
  return [...found.values()].flatMap((entry) => {
    const places = entry.places;
    if (places.length < 2) return [];
    const counts = (place: number) => places.filter((other) => other === place).length;
    const pairs = (place: number) =>
      places.some((other) => other !== place && mostlyTheSame(place, other) && !skipWhole(Math.min(place, other), Math.max(place, other)));
    // Inside one description any repeat counts. Across descriptions, only when they are mostly the same.
    const keep = places.filter((place) => counts(place) > 1 || pairs(place));
    return keep.length >= 2 ? [{ sentence: entry.sentence, places: keep }] : [];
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
  if (template.length) {
    const hidesDetail = template.some((phrase) => /name|address|location|street|home/i.test(phrase));
    parts.push(
      `${quoteList(template)} ${template.length > 1 ? "look" : "looks"} like a blank from a template. Put in the real detail, or delete it.${hidesDetail ? " If you left a name or address out on purpose for safety, keep it out." : ""}`,
    );
  }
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
  if (filler.length) {
    parts.push(
      `${quoteList(filler)} ${filler.length > 1 ? "add" : "adds"} words but no facts. ${filler.length > 1 ? "You can cut them. The facts around them stay." : SLOP_FIXES.filler}`,
    );
  }
  const extra = (["template", "label", "frequency", "filler"] as const).reduce(
    (sum, kind) => sum + Math.max(0, hits.filter((hit) => hit.kind === kind).length - MAX_PHRASES),
    0,
  );
  if (extra > 0) parts.push(`${extra} more ${extra === 1 ? "phrase like these is" : "phrases like these are"} not listed.`);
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
  return `${shown.join(" ")}${more} If this happened more than once, keep it in each incident. Make sure each one has its own date, place, and what was done.`;
}
