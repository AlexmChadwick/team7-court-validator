/** Participant cues shared by the incident and reported-speech checks. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'");
}

const PERSON = /^(?:he|she|they|respondent|the respondent|ella|ellos|ellas)\b|^el(?=\s+(?:(?:me|nos)\b|\w+\s+(?:que|a)\b))|^(?:my|the|a|mi)\s+(?:ex[\w-]*|partner|spouse|husband|wife|(?:boy|girl)friend|mother|father|mom|dad|brother|sister|neighbor|roommate|coworker|pareja|espos[oa]|novi[oa]|madre|padre|herman[oa]|vecin[oa])\b/i;
const ADVERB = /^(?:still|already|sometimes|siempre|todavia|aun|ya)\s+/i;
const NAME = /^[A-Z][a-z]+(?:[ -][A-Z][a-z]+)*\b/;
const NON_NAME = /^(?:the|a|an|it|i|we|my|our|el|la|los|las|un|una|mi|mis|yo|nosotros|me|nos|se)\b/i;
const STATE = /^(?:is|are|was|were|be|been|being|am|felt|feels|siento|sentia|sentir|dol(?:ian?|io)|duelen?|gust(?:o|a|an|aba|aban)|es|son|era|eran|fue|fueron|esta|estaba)\b/;
const AUXILIARY = /^(?:(?:has|have|had|will|would|can|could|did|does|do|ha|han|habia|habian|hubiera|keep|keeps|kept|sigue|siguen|seguia|esta|estaba|was|were|is|are|been)\s+)*(?=\w)/;
const SUMMARY_ADJECTIVE = /^(?:abusiv[oa]s?|violent[oa]s?|toxic[oa]s?)\b/;
const LABEL_PREDICATE = /^(?:hurt\w*|attack\w*|assault\w*|abus\w*|harass\w*|threaten\w*|stalk\w*|bother\w*|mistreat\w*|scar(?:e|ed|es|ing)|intimidat\w*|maltrat\w*|amenaz\w*|acos\w*|asust\w*|molest\w*)$/;
const ES_FINITE = /(?:a|an|e|en|o|io|ara|era|aba|aban|ia|ian|aron|ieron|ado|ido|ando|iendo)$/;
const TARGET = "(?:me|us|mine|myself|ourselves|my(?! favorite\\b)|our(?! favorite\\b)|mis|mi|nuestr[oa]s?|conmigo|el mio|la mia|the (?:kids|children|baby)|(?:los|las) (?:ninos|ninas|hijos|hijas))";
const OBJECT = new RegExp(`^(?:[a-z]+ly\\s+|(?:both|all|one of)\\s+)?${TARGET}\\b`);
const DIRECTION = new RegExp(`\\b(?:at|to|on|into|over|under|against|around|across from|next to|outside|past|behind|through|towards?|by|near|in|from|with|a|hacia|contra|sobre|junto a|en|con|debajo de)\\s+${TARGET}\\b`);
const PERSONAL_A = /^(?:[a-z]+mente\s+)?a\s+(?!(?:la|el|los|las|un|una)\b)[a-z]+\b/;

function subjectLength(clause: string): number {
  return clause.match(PERSON)?.[0].length ?? (!NON_NAME.test(clause) ? clause.match(NAME)?.[0].length ?? 0 : 0);
}

const SUMMARY_OBJECT = /^(?:(?:me|us|a mi|conmigo)(?:\s+|$))?(?:(?:emotionally|again|constantly|all the time|todo el tiempo)\s*)?$/;
const GAME = /\b(?:at (?:chess|checkers|cards|poker|dominoes)|(?:en|a) (?:las damas|el ajedrez|las cartas|el domino))\b/;
const FIRST_PERSON = /^(?:i|we|yo|nosotros|nosotras)\b/i;

function directed(raw: string, hasActor: boolean): boolean {
  const predicate = raw.toLowerCase().replace(/^no\s+/, "")
    .replace(/^'(?:s|d|ll|ve|re)\s+/, "")
    .replace(/^(?:did|does|do|could|would|should|has|have|had)n't\s+/, "");
  const clitic = /^(?:se\s+)?(?:me|nos)\s+/.exec(predicate);
  const verbPhrase = predicate.slice(clitic?.[0].length ?? 0).replace(/^se\s+/, "").replace(AUXILIARY, "");
  const verb = verbPhrase.match(/^[a-z]+/)?.[0];
  if (!verb || SUMMARY_ADJECTIVE.test(verbPhrase) || STATE.test(verbPhrase) || (STATE.test(predicate) && !/(?:ed|ing|ado|ido|ando|iendo)$/.test(verb)) || GAME.test(verbPhrase)) return false;
  const rest = verbPhrase.slice(verb.length).trim();
  if (/^se porto mal\b/.test(predicate)) return false;
  if (LABEL_PREDICATE.test(verb) && SUMMARY_OBJECT.test(rest)) return false;
  if (clitic && ES_FINITE.test(verb)) return true;
  const spanish = ES_FINITE.test(verb);
  if (spanish && PERSONAL_A.test(rest)) return true;
  if (!hasActor && !spanish) return false;
  return OBJECT.test(rest) || DIRECTION.test(rest) || /\bconmigo\b/.test(rest) ||
    (hasActor && /^[a-z]+\s+[A-Z][a-z]+\b/.test(raw) && !/^(?:a|an|the|i)\b/.test(rest)) ||
    /\b(?:so|until|as|para que|hasta que|mientras)\s+(?:i|we|yo|no (?:podia|pude|pudier[ao]))\b/.test(rest) ||
    /^(?:that )?(?:i|we)\s+.*\b(?:my|our)\b/.test(rest) ||
    /^(?:to|para)\s+\w+\s+(?:me|us)\b/.test(rest);
}

/** A plausible directed action anywhere in the account is enough to suppress act advice. */
export function hasDirectedClause(description: string): boolean {
  const sentences = fold(description).split(/[.!?;:\n]+/).map((sentence) => sentence.trim());
  let precedingActor = false;
  for (const sentence of sentences) {
    // An immediate affected-subject event can be the result of an action in the preceding sentence.
    // Require its own predicate and object so unrelated states do not supply a missing act.
    if (precedingActor && /^(?:my|our|mi|mis)\s+\w+\s+\w+\s+(?:(?:against|into|contra)\s+)?(?:the|a|el|la|un|una)\s+\w+/i.test(sentence)) return true;
    const subject = subjectLength(sentence);
    precedingActor = Boolean(subject) && !STATE.test(sentence.slice(subject).trim().toLowerCase());
    let inheritedActor = false;
    for (const segment of sentence.split(/,?\s+(?:and|but|then|y|pero|luego)\s+|,\s*(?=(?:he|she|they|el|ella|ellos|ellas|me|nos)\b)/i)) {
      const clause = segment.trim().replace(ADVERB, "");
      const actor = subjectLength(clause);
      const implicit = !NON_NAME.test(clause) || /^(?:me|nos|se)\b/i.test(clause);
      if (FIRST_PERSON.test(clause)) {
        inheritedActor = false;
        continue;
      }
      if (actor && !STATE.test(clause.toLowerCase()) && directed(clause.slice(actor).trim(), true)) return true;
      // In Spanish a capitalized first word may be the verb rather than a name.
      if (implicit && !PERSON.test(clause) && directed(clause, inheritedActor && !actor)) return true;
      inheritedActor = Boolean(actor) || (implicit && inheritedActor);
    }
  }
  return false;
}

/** Locate speech inside an attribution rather than treating every occurrence of “that” or “que” as speech. */
export function reportedSpeechStart(sentence: string, speechVerb: RegExp, filler: RegExp): number {
  const folded = fold(sentence);
  const tags = /(?:^|[,:]\s*|\b(?:and|but|y|pero)\s+)\s*([^,:.!?]+)/gi;
  const content = /^(?:i|you|we|he|she|they|it|nobody|no one|nadie|yo|tu|usted|el|ella|no)\s+\w+/;
  for (const match of folded.matchAll(tags)) {
    const clause = match[1];
    const lower = clause.toLowerCase();
    const offset = match.index + match[0].length - clause.length;
    const startsWithFiller = lower.match(filler)?.some((phrase) => lower.startsWith(phrase));
    if (startsWithFiller) continue;
    const actor = subjectLength(clause);
    const after = folded[offset + clause.length];
    if (/^(?:(?:his|her|their) (?:exact )?words were|sus palabras fueron)\b/.test(lower)) return offset;
    const firstPerson = lower.match(/^(?:i|we|yo|nosotros|nosotras)\s+/)?.[0].length ?? 0;
    const possibleName = !NON_NAME.test(clause) ? lower.match(/^[a-z]+\s+(?=[a-z]+\s)/)?.[0].length ?? 0 : 0;
    const starts = [...new Set([actor || firstPerson, 0, possibleName])];
    for (const start of starts) {
      const body = lower.slice(start).trimStart();
      const clitic = body.match(/^(?:me|le|les|nos|te)\s+/)?.[0] ?? "";
      if (!start && !clitic && NON_NAME.test(clause)) continue;
      const predicate = body.slice(clitic.length).replace(AUXILIARY, "");
      const verb = predicate.match(/^[a-z]+/)?.[0];
      if (!verb || STATE.test(predicate)) continue;
      const rest = predicate.slice(verb.length).trimStart();
      const comma = /,\s*$/.test(folded.slice(0, offset));
      if (actor && start && comma && !rest && /^(?:[.!?]|$)/.test(after ?? "")) return 0;
      const complement = rest.match(/^(?:me |to me |at me |in my ear )?(that|que)(?:\s+|$)/);
      const words = complement ? rest.slice(complement[0].length) : rest;
      const fillerLead = words.match(filler)?.some((phrase) => words.startsWith(phrase));
      const indirect = complement?.[1] === "que" ||
        (complement?.[1] === "that" && (content.test(words) || fillerLead || (!words && after === ",")));
      const message = /^(?:(?:me|us)\s+.*\bmessage\b|(?:un|unos|varios) mensajes?\b)(?:\s+\w+){0,4}\s+(?:that|que|diciendo)\b/.test(rest);
      if (speechVerb.test(verb) || ((start || clitic || ES_FINITE.test(verb)) &&
        (indirect || message || content.test(words) || fillerLead || after === ":"))) {
        return offset + clause.length - rest.length;
      }
    }
  }
  return -1;
}
