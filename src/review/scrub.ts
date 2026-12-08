/**
 * A second scrub of the text that goes to the automated review, run after the existing redaction
 * (src/redact/, which this file does not change). It masks:
 *  - every name part from the form's own name fields, at any length, with Unicode-aware word edges and
 *    accent-insensitive matching ("Bo", "li", "Ñúñez");
 *  - Spanish street addresses (Calle, Avenida, Carrera, Colonia and the like, with a number);
 *  - licence plates after plate, placa, tag or license;
 *  - a name after a kinship word (brother, girlfriend, son, Mrs.) or a nickname cue (goes by, call him).
 */

const REDACTED = "[REDACTED]";

/** Words in a name field that are roles, not names. Masking them would hide ordinary sentences. */
const NOT_A_NAME = new Set(
  [
    "my", "our", "his", "her", "their", "the", "and", "or", "of", "a", "an", "mr", "mrs", "ms", "miss", "dr",
    "neighbor", "neighbour", "son", "daughter", "brother", "sister", "mother", "father", "mom", "dad", "wife",
    "husband", "friend", "cousin", "aunt", "uncle", "grandma", "grandmother", "grandpa", "grandfather", "partner",
    "kids", "children", "child", "baby", "roommate", "coworker", "boss", "none", "nobody", "no", "one", "unknown",
    "school", "high", "middle", "elementary", "academy", "north", "south", "east", "west", "central", "street", "st",
    "road", "rd", "avenue", "ave", "drive", "dr", "lane", "ln", "court", "ct", "apartment", "apt", "house", "home",
    "mi", "mis", "su", "sus", "el", "la", "los", "las", "y", "o", "de", "del", "vecino", "vecina", "hijo", "hija",
    "hermano", "hermana", "madre", "padre", "esposa", "esposo", "amigo", "amiga", "compañera", "compañero",
    "prima", "primo", "tia", "tía", "tio", "tío", "abuela", "abuelo", "pareja", "nadie", "ninguno",
  ].map((word) => word),
);

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Drops role words ("my son", "neighbor") from the known-name list before the existing masking, which treats them as names. */
export function withoutRoleWords(names: readonly string[]): string[] {
  return names
    .map((name) =>
      name
        .split(/(\s+)/)
        .filter((token) => !token.trim() || !NOT_A_NAME.has(foldAccents(token.replace(/[^\p{L}\p{M}]/gu, ""))))
        .join("")
        .trim(),
    )
    .filter(Boolean);
}

/** Accent-insensitive letter classes for the letters that carry accents in English and Spanish names. */
const ACCENTS: Record<string, string> = {
  a: "aàáâãäå", e: "eèéêë", i: "iìíîï", o: "oòóôõö", u: "uùúûü", n: "nñ", c: "cç", y: "yýÿ",
};

function foldAccents(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function letterPattern(letter: string): string {
  const base = foldAccents(letter);
  const variants = ACCENTS[base];
  if (!variants) return escapeRegExp(letter);
  const upper = variants.toUpperCase();
  return `[${variants}${upper}]\\p{M}*`;
}

/** Name parts from the form's name fields: split on anything that is not a letter, drop roles, keep any length. */
export function nameParts(names: readonly (string | null | undefined)[]): string[] {
  const parts = new Map<string, string>();
  for (const name of names) {
    if (!name) continue;
    for (const part of name.split(/[^\p{L}\p{M}]+/u)) {
      if (!part) continue;
      const folded = foldAccents(part);
      if (NOT_A_NAME.has(folded)) continue;
      if (!parts.has(folded)) parts.set(folded, part);
    }
  }
  return [...parts.values()].sort((a, b) => b.length - a.length);
}

export function maskFormNames(text: string, names: readonly (string | null | undefined)[]): string {
  let out = text.normalize("NFC");
  for (const part of nameParts(names)) {
    const body = Array.from(part.normalize("NFC")).map(letterPattern).join("");
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}\\p{M}])(${body})(?![\\p{L}\\p{N}\\p{M}])`, "giu");
    out = out.replace(pattern, `$1${REDACTED}`);
  }
  return out;
}

const ES_STREET = "(?:calle|avenida|avda\\.?|av\\.?|carrera|cra\\.?|camino|carretera|blvd\\.?|boulevard|privada|priv\\.?|colonia|col\\.?|fraccionamiento|fracc\\.?)";

/**
 * A Spanish street word, then up to about 40 characters on the same line that end in a house number:
 * "Calle 5 de Mayo 123", "Avenida Juárez 45 Depto 3". A redacted piece inside is taken along.
 */
const ES_ADDRESS = new RegExp(
  `(^|[^\\p{L}\\p{N}])(${ES_STREET}\\.?\\s+(?:(?![\\n,.;])[\\p{L}\\p{N}\\s.º°'\\[\\]#;-]){0,40}?\\d+[\\p{L}]?(?:\\s*#\\s*\\d+(?:\\s*-\\s*\\d+)?)?(?:\\s+(?:apt|apto|apartamento|depto|int)\\.?\\s*\\w+)?(?![\\p{L}\\p{N}]))`,
  "giu",
);

/** The earlier redaction can mask the street word itself: "[REDACTED] de Mayo 123". */
const ES_REDACTED_STREET = /\[REDACTED\]\s+(?:de\s+|del\s+)?\p{Lu}[\p{L}\p{M}]*\s+\d+(?:\s+(?:apt|apto|apartamento|depto|int)\.?\s*\w+)?(?![\p{L}\p{N}])/gu;

const PLATE = new RegExp(
  `((?:licen[cs]e\\s+plate|plates?|placa|tag)\\s*(?:is|es|:|#|no\\.?)?\\s*)((?=[A-Z0-9 -]*\\d)[A-Z0-9]+(?:[ -][A-Z0-9]+)?)(?![\\p{L}\\p{N}])`,
  "gu",
);


/** Words that follow a kinship word or title without being a name ("my brother said", "his mom was"). */
const AFTER_CUE_STOP = new Set([
  "said", "says", "told", "tells", "was", "were", "is", "are", "had", "has", "came", "come", "went", "goes", "go",
  "took", "called", "calls", "saw", "see", "hit", "pushed", "yelled", "texted", "threatened", "started", "kept",
  "would", "will", "and", "or", "but", "who", "that", "then", "also", "too", "the", "a", "an", "my", "me", "him",
  "her", "them", "us", "it", "of", "in", "at", "on", "to", "from", "with", "for", "by", "not", "no", "yes", "heard",
  "lives", "live", "got", "did", "does", "do", "again", "all", "there", "here", "when", "while", "after", "before",
  "because", "so", "if", "as", "up", "out", "down", "over", "into", "about", "tried", "grabbed", "stood", "dijo",
  "estaba", "era", "fue", "lo", "la", "le", "que", "y", "o", "pero", "también", "todo", "llamó",
]);

const TITLE = "(?:mrs|mr|ms|miss|dr|officer|ofc|sgt|detective|det|judge|attorney|lawyer|sra|sr|srita)\\.?";
const KINSHIP =
  "(?:brother|sister|girlfriend|boyfriend|son|daughter|mother|father|mom|mum|dad|wife|husband|cousin|friend|nephew|niece|uncle|aunt|grandma|grandmother|grandpa|grandfather|stepmother|stepfather|boss|neighbor|neighbour|hermano|hermana|novia|novio|hijo|hija|madre|padre|mamá|mama|papá|papa|prima|primo|tío|tio|tía|tia|abuela|abuelo|esposa|esposo|pareja|compañera|compañero|vecino|vecina)";
const REDACT = "\\[REDACTED\\]";
const POSSESSIVE = "(?:'s|’s)";
/** A kinship word or title, "[REDACTED]" standing for one, or "my"/"mi". */
const CUE = `(?:(?:^|[^\\p{L}\\p{N}])(?:${KINSHIP}|${TITLE})(?:${POSSESSIVE})?|(?:^|[^\\p{L}\\p{N}])(?:my|mi)\\s+${REDACT})`;
const TOKEN = `(?:${REDACT}|\\p{L}[\\p{L}\\p{M}'’-]*)`;
const CUE_RUN = new RegExp(`(${CUE}[\\s,]+(?:(?:${TITLE})\\.?[\\s,]+)?)(${TOKEN})(?:([ \\t]+)(${TOKEN}))?`, "giu");

const isMask = (token: string) => token === REDACTED;
const bare = (token: string) => foldAccents(token.replace(/['’-]+$/u, ""));
const notName = (token: string) => AFTER_CUE_STOP.has(bare(token)) || NOT_A_NAME.has(bare(token));

/** Masks up to two name tokens after a cue: "brother darnell brooks", "girlfriend Shaniqua", "Mrs. Brenda". */
function maskAfterCues(text: string, found: string[]): string {
  return text.replace(CUE_RUN, (whole: string, lead: string, first: string, gap?: string, second?: string) => {
    let out = lead;
    let firstMasked = isMask(first);
    if (firstMasked) out += first;
    else if (notName(first)) return whole;
    else {
      out += REDACTED;
      found.push(first);
      firstMasked = true;
    }
    if (second !== undefined) {
      const capitalised = /^\p{Lu}/u.test(second);
      const keep = isMask(second) || notName(second) || !(capitalised || firstMasked);
      out += `${gap ?? ""}${keep ? second : REDACTED}`;
      if (!keep && !isMask(second)) found.push(second);
    }
    return out;
  });
}

const NICKNAME_CUE = "(?:goes by|go by|call(?:s|ed)? (?:him|her|them)|known as|nickname is|apodado|apodada|le dicen)";
const NICKNAME = new RegExp(
  `((?:^|[^\\p{L}\\p{N}])${NICKNAME_CUE}\\s+)(\\p{Lu}[\\p{L}\\p{M}'’-]*(?:[ \\t]+\\p{Lu}[\\p{L}\\p{M}'’-]*)?)`,
  "gu",
);

/** Capitalised words that are not names: months, weekdays, form labels, places that are part of the story. */
const CAPITAL_STOP = new Set([
  "i", "a", "the", "he", "she", "they", "we", "it", "my", "his", "her", "their", "our", "this", "that", "then",
  "when", "after", "before", "on", "in", "at", "and", "but", "so", "if", "also", "later", "around", "about", "no",
  "none", "yes", "not", "there", "here", "one", "two", "three", "officer", "police", "case", "born", "dob",
  "respondent", "petitioner", "incident", "date", "time", "place", "description", "people", "present", "listed",
  "blank", "checked", "form", "ground", "relationship", "number", "of", "county", "court", "state", "indiana",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march",
  "april", "may", "june", "july", "august", "september", "october", "november", "december", "jan", "feb", "mar",
  "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec", "él", "ella", "ellos", "mi", "su", "yo", "me",
  "le", "lo", "la", "fecha", "nacimiento", "vivo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado",
  "domingo", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
  "noviembre", "diciembre", "redacted",
]);

/** Capitalised, non-stop-word tokens still in the text. Any one of them holds the review back. */
export function unmaskedCapitalisedTokens(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/(?:^|[^\p{L}\p{M}'’-])(\p{Lu}[\p{L}\p{M}'’-]*)(?![\p{L}\p{M}])/gu)) {
    const folded = bare(m[1]);
    if (folded.length < 2 || CAPITAL_STOP.has(folded)) continue;
    found.add(m[1]);
  }
  return [...found];
}

export interface ScrubResult {
  text: string;
  /** True when a capitalised token that could be a name is still there. The review must not be sent. */
  holdBack: boolean;
  suspects: string[];
}

export function scrubBeforeSend(text: string, names: readonly (string | null | undefined)[]): ScrubResult {
  const found: string[] = [];
  let out = maskFormNames(text, names);
  out = out.replace(ES_ADDRESS, `$1${REDACTED}`);
  out = out.replace(ES_REDACTED_STREET, REDACTED);
  out = out.replace(PLATE, (_m, lead: string) => `${lead}${REDACTED}`);
  out = out.replace(NICKNAME, (_m, lead: string, nick: string) => {
    for (const word of nick.trim().split(/\s+/)) if (!notName(word) && word !== REDACTED) found.push(word);
    return `${lead}${REDACTED}`;
  });
  out = maskAfterCues(out, found);
  const all = [...names, ...found];
  out = maskFormNames(out, all);
  const suspects = unmaskedCapitalisedTokens(out);
  return { text: out, holdBack: suspects.length > 0, suspects };
}
