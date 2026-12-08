const REDACTED = "[REDACTED]";
const MASK = "\\[REDACTED\\]";
const LEFT_EDGE = "(^|[^\\p{L}\\p{N}\\p{M}])";
const RIGHT_EDGE = "(?![\\p{L}\\p{N}\\p{M}])";
const NAME_TOKEN = "[\\p{L}\\p{M}]+(?:['’-][\\p{L}\\p{M}]+)*";
const CAPITALISED = /^[\p{Lu}\p{Lt}]/u;
const POSSESSIVES = new Set(["my", "mi", "his", "her", "su"]);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const COMMON_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "he", "her", "his", "in", "is", "it", "me", "my", "of", "on", "or",
  "our", "she", "the", "their", "to", "we", "with", "will", "hunt", "hope", "rose", "may", "mark", "son",
  "de", "del", "el", "en", "es", "la", "las", "le", "lo", "los", "mi", "mis", "o", "que", "se", "su", "sus", "un", "una", "y",
]);

const ROLES = new Set([
  "the", "and", "or", "of", "a", "an", "their", "our", "mr", "mrs", "ms", "miss", "dr", "neighbor", "neighbour", "son", "daughter",
  "brother", "sister", "mother", "father", "mom", "dad", "wife", "husband", "friend", "cousin", "aunt", "uncle", "grandma",
  "grandmother", "grandpa", "grandfather", "partner", "spouse", "kids", "children", "child", "baby", "roommate", "coworker",
  "co-worker", "boss", "buddy", "ex", "stepson", "stepdaughter", "stepbrother", "stepsister", "none", "nobody", "no", "one",
  "unknown", "mis", "sus", "el", "la", "los", "las", "y", "o", "de", "del", "vecino", "vecina", "hijo", "hija",
  "hermano", "hermana", "madre", "padre", "esposa", "esposo", "amigo", "amiga", "companera", "companero",
  "prima", "primo", "tia", "tio", "abuela", "abuelo", "pareja", "nadie", "ninguno",
]);

const FOLD_LETTERS: Record<string, string> = { đ: "d", ø: "o", ł: "l", ß: "ss", æ: "ae", ς: "σ", "’": "'" };

export function foldForReview(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[đøłßæς’]/gu, (letter) => FOLD_LETTERS[letter]);
}

/** Apply role-word handling only to the people present field. */
export function withoutRoleWords(people: readonly string[]): string[] {
  return people.map((entry) => {
    const tokens = entry.match(new RegExp(NAME_TOKEN, "gu")) ?? [];
    let afterPossessive = false;
    return tokens.filter((token, index) => {
      const word = foldForReview(token);
      const lowercase = !CAPITALISED.test(token);
      const nextIsRole = ROLES.has(foldForReview(tokens[index + 1] ?? ""));
      const possessive = POSSESSIVES.has(word) && (lowercase || nextIsRole || afterPossessive);
      const drop = possessive || (ROLES.has(word) && (lowercase || afterPossessive));
      afterPossessive = possessive;
      return !drop;
    }).join(" ");
  }).filter(Boolean);
}

function nameKeys(names: readonly (string | null | undefined)[]): Set<string> {
  const keys = new Set<string>();
  for (const name of names) {
    for (const token of name?.matchAll(new RegExp(NAME_TOKEN, "gu")) ?? []) {
      for (const part of [token[0], ...token[0].split(/['’-]/u)]) {
        if ((part.match(/\p{L}/gu)?.length ?? 0) >= 2) keys.add(foldForReview(part));
      }
    }
  }
  return keys;
}

interface Span {
  start: number;
  end: number;
}

function foldedWithOffsets(text: string) {
  let folded = "";
  const offsets: Span[] = [];
  for (const match of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const part = foldForReview(match[0]);
    folded += part;
    const span = { start: match.index, end: match.index + match[0].length };
    for (let i = 0; i < part.length; i++) offsets.push(span);
  }
  return { folded, offsets };
}

function* fieldMatches(text: string, keys: ReadonlySet<string>): Generator<Span & { key: string; lowercaseCommon: boolean }> {
  if (keys.size === 0) return;
  const alternatives = [...keys].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
  const { folded, offsets } = foldedWithOffsets(text);
  const pattern = new RegExp(`\\[redacted(?=\\])|${LEFT_EDGE}(${alternatives})${RIGHT_EDGE}`, "gu");
  for (const match of folded.matchAll(pattern)) {
    if (!match[2]) continue;
    const start = offsets[match.index + match[1].length].start;
    const end = offsets[match.index + match[0].length - 1].end;
    const key = match[2];
    yield { start, end, key, lowercaseCommon: COMMON_WORDS.has(key) && !CAPITALISED.test(text.slice(start, end)) };
  }
}

function replaceSpans(text: string, spans: Iterable<Span>, replacement: string): string {
  let out = "";
  let end = 0;
  for (const span of spans) {
    out += text.slice(end, span.start) + replacement;
    end = span.end;
  }
  return out + text.slice(end);
}

function maskFields(text: string, keys: ReadonlySet<string>): string {
  return replaceSpans(text, [...fieldMatches(text, keys)].filter((match) => !match.lowercaseCommon), REDACTED);
}

export function maskFormNames(text: string, names: readonly (string | null | undefined)[]): string {
  return maskFields(text, nameKeys(names));
}

/** Keep lowercase field-name homonyms out of the legacy case-insensitive name pass. */
export function preserveCommonWords(text: string, names: readonly string[], mask: (part: string) => string): string {
  let out = "";
  let end = 0;
  for (const match of fieldMatches(text, nameKeys(names))) {
    if (!match.lowercaseCommon) continue;
    out += mask(text.slice(end, match.start)) + text.slice(match.start, match.end);
    end = match.end;
  }
  return out + mask(text.slice(end));
}

const PLATE_CUE = "(?:licen[cs]e[ \\t]+plates?|plates?|n[úu]mero[ \\t]+de[ \\t]+placas?|placas?|tag)";
const PLATE_FILLER = "(?:(?:is|are|es|son|number|no|num)\\b\\.?|[:#])";
const PLATE_STOP = new Set([
  "and", "or", "but", "the", "he", "she", "to", "was", "is", "in", "on", "at", "for", "with", "then", "from", "my", "his", "her",
  "left", "went", "came", "back", "away", "near", "over", "into", "y", "o", "pero", "que", "en", "con", "para", "su", "mi",
]);
const PLATE_TAIL = `(?!(?:${[...PLATE_STOP].join("|")}|${PLATE_CUE})${RIGHT_EDGE})(?:[A-Z]{1,4}|[A-Z0-9]*[0-9][A-Z0-9]*)${RIGHT_EDGE}`;
const PLATE = new RegExp(
  `${LEFT_EDGE}(${PLATE_CUE}${RIGHT_EDGE}[ \\t]*(?:${PLATE_FILLER}[ \\t]*)*)([A-Z0-9]+${RIGHT_EDGE}(?:[ \\t-]+${PLATE_TAIL}){0,2})`,
  "giu",
);

function plateLength(run: string): number {
  const groups = [...run.matchAll(/[a-z0-9]+/gi)];
  let end = 0;
  let hasDigit = false;
  for (const [index, group] of groups.entries()) {
    const word = group[0].toLowerCase();
    const digit = /\d/.test(word);
    if (PLATE_STOP.has(word) || (!digit && (word.length > 4 || (index === 1 && !hasDigit)))) break;
    hasDigit ||= digit;
    end = group.index + word.length;
  }
  return hasDigit ? end : 0;
}

function maskPlates(text: string): string {
  return text.replace(PLATE, (whole: string, edge: string, lead: string, run: string) => {
    const length = plateLength(run);
    return length ? edge + lead + REDACTED + run.slice(length) : whole;
  });
}

export function plateValues(text: string): string[] {
  const plates = [...text.matchAll(PLATE)].map(([, , , run]) => run.slice(0, plateLength(run))).filter(Boolean);
  const bare = text.trim();
  // A vehicle description may just be a plate. Require letters as well as digits in that form.
  if (/^[a-z0-9]+(?:[ -][a-z0-9]+){0,2}$/i.test(bare) && /[a-z]/i.test(bare) && plateLength(bare) === bare.length) {
    plates.push(bare);
  }
  return plates;
}

const UNIT_TOKEN = "(?=[\\p{L}\\p{N}]*\\p{N})[\\p{L}\\p{N}]+";
const UNIT = `(?:(?:depto|dpto|int|unit|apt|apto|apartment|apartamento|suite|ste)\\.?(?:(?:[ \\t]+number)?[ \\t]+|(?=[a-z]?\\d))|#[ \\t]*)${UNIT_TOKEN}${RIGHT_EDGE}`;
const ES_STREET = "(?:calle|avenida|avda|av|carrera|cra|camino|carretera|blvd|boulevard|privada|priv|fraccionamiento|fracc)";
const ES_NAME_WORD = `(?:${MASK}|[\\p{L}\\p{M}\\p{N}º°'’-]+)`;
const HOUSE_NUMBER = `\\d+[\\p{L}]?${RIGHT_EDGE}(?:[ \\t]*#[ \\t]*\\d+(?:-\\d+)?)?`;
const ES_ADDRESS = `${ES_STREET}\\.?[ \\t]+(?:${ES_NAME_WORD}[ \\t]+){0,7}?${HOUSE_NUMBER}(?![ \\t]+(?:de|del)[ \\t])`;
const EN_SUFFIX = "(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|way|circle|trail|parkway)";
const STREET_SUFFIX = new RegExp(`^${EN_SUFFIX}$`, "u");
const FOLLOWING_WORD = /[ \t]+([\p{L}\p{M}]+)(?![\p{L}\p{M}\p{N}])/uy;
const EN_ADDRESS = `\\d+[a-z]?[ \\t]+(?:${ES_NAME_WORD}[ \\t]+){1,5}?${EN_SUFFIX}${RIGHT_EDGE}`;
const CAPITAL_WORD = `(?:${MASK}|[\\p{Lu}\\p{Lt}][\\p{L}\\p{M}'’-]*)`;
const PARTIAL_STREET = `${MASK}(?:\\p{L}+(?:[ \\t]+${ES_NAME_WORD}){1,4}?|(?:[ \\t]+(?:(?:de|del)[ \\t]+)?${CAPITAL_WORD}){1,4})[ \\t]+${HOUSE_NUMBER}`;
const COLONIA = `[Cc][Oo][Ll](?:[Oo][Nn][Ii][Aa])?\\.?(?:[ \\t]+${CAPITAL_WORD}){1,3}(?:[ \\t]+${HOUSE_NUMBER})?${RIGHT_EDGE}`;
const STREET = new RegExp(`${LEFT_EDGE}((?:${ES_ADDRESS}|${EN_ADDRESS}|P\\.?[ \\t]*O\\.?[ \\t]+Box[ \\t]+\\d+)(?:[ \\t]+${UNIT})?)`, "giu");
const OTHER_ADDRESS = new RegExp(`${LEFT_EDGE}(${PARTIAL_STREET}|${COLONIA})`, "gu");
const UNIT_ADDRESS = new RegExp(`${LEFT_EDGE}(${UNIT})`, "giu");

export function addressValues(text: string): string[] {
  return [STREET, OTHER_ADDRESS, UNIT_ADDRESS].flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[2]));
}

function maskAddresses(text: string): string {
  return [STREET, OTHER_ADDRESS, UNIT_ADDRESS].reduce((out, pattern) => out.replace(pattern, `$1${REDACTED}`), text);
}

const AFTER_CUE_STOP = new Set([
  "who", "what", "which", "that", "then", "also", "too", "him", "them", "us", "from", "not", "no", "yes", "again", "all",
  "there", "here", "when", "while", "after", "before", "because", "so", "if", "up", "out", "down", "over", "into", "about",
  "but", "under", "between", "near", "around", "behind", "beside", "through", "during", "until", "without", "outside", "inside",
  "house", "home", "place", "car", "apartment", "room", "kids", "children", "family", "phone", "truck", "work", "job", "door",
  "school", "hospital", "office", "building", "bedroom", "kitchen", "bathroom", "yard", "neighbor", "neighbour", "friend",
  "next", "other", "old", "new", "own", "first", "last", "same", "older", "younger", "still", "always", "never", "just",
  "only", "even", "now", "later", "already", "sometimes", "often", "usually", "really", "almost", "soon", "together",
  "pero", "tambien", "todo", "muy", "como", "cuando", "donde", "con", "para", "por", "al", "nos", "les",
  "quien", "entre", "desde", "hasta", "sin", "sobre", "cerca", "contra", "durante", "segun", "hacia", "tras",
  "casa", "hogar", "lugar", "carro", "coche", "auto", "camioneta", "apartamento", "cuarto", "habitacion", "familia",
  "ninos", "hijos", "telefono", "trabajo", "empleo", "puerta", "escuela", "hospital", "oficina", "cocina", "patio",
  "siguiente", "otro", "otra", "viejo", "vieja", "nuevo", "nueva", "propio", "propia", "mismo", "misma",
  "siempre", "nunca", "jamas", "ya", "aqui", "ahi", "alli", "ahora", "luego", "despues", "antes", "todavia", "aun", "solo",
]);

const CUE_VERBS = new Set([
  "am", "are", "be", "been", "was", "were", "can", "could", "may", "might", "must", "shall", "should", "would", "will",
  "isn't", "aren't", "wasn't", "weren't", "hasn't", "haven't", "hadn't", "doesn't", "don't", "didn't", "can't", "couldn't",
  "won't", "wouldn't", "shouldn't", "mustn't",
  "say", "said", "says", "tell", "told", "tells", "has", "have", "had", "come", "comes", "came", "go", "goes", "went",
  "take", "takes", "took", "see", "sees", "saw", "hit", "hits", "keep", "kept", "hear", "heard", "get", "got", "do", "did",
  "does", "stand", "stood", "sit", "sat", "run", "ran", "drive", "drove", "fall", "fell", "feel", "felt", "find", "found",
  "know", "knew", "think", "thought", "bring", "brought", "buy", "bought", "catch", "caught", "fight", "fought", "give",
  "gave", "leave", "left", "hold", "held", "make", "made", "meet", "met", "read", "ride", "rode", "rise", "rose", "send",
  "sent", "shake", "shook", "speak", "spoke", "steal", "stole", "break", "broke", "throw", "threw", "write", "wrote",
  "begin", "began", "become", "became", "bite", "bit", "cut", "draw", "drew", "drink", "drank", "eat", "ate", "fly", "flew",
  "grow", "grew", "hide", "hid", "hurt", "let", "lose", "lost", "mean", "meant", "pay", "paid", "put", "set", "show",
  "shown", "shut", "sing", "sang", "sleep", "slept", "spend", "spent", "swear", "swore", "teach", "taught", "wake", "woke",
  "wear", "wore", "win", "won", "live", "lives", "calls", "cries", "wants", "tries", "looks", "stays", "works", "helps",
  "drives", "walks", "leaves", "gets", "hears", "knows", "asks", "answers", "needs", "waits", "shows", "brings", "gives",
  "soy", "eres", "somos", "son", "era", "eran", "esta", "estaba", "estaban", "estan", "estuve", "estuvo", "estuvieron",
  "fui", "fue", "fueron", "iba", "iban", "va", "van", "vino", "vinieron", "viene", "dijo", "dijeron", "dice", "decia",
  "hizo", "hicieron", "hace", "hacia", "hubo", "habia", "hay", "tiene", "tenia", "tuvo", "tuvieron", "pudo", "pudieron",
  "puede", "podia", "puso", "pusieron", "pone", "quiso", "quisieron", "quiere", "supo", "supieron", "sabe", "trajo",
  "trajeron", "trae", "dio", "dieron", "da", "vi", "vio", "vieron", "ve", "veia", "oye", "hable", "sale", "vuelve",
  "sea", "sean", "sido", "estoy", "estas", "estamos", "ha", "han", "hemos", "vive", "viven", "vivia", "trabaja",
  "escucha", "escucho", "llama", "llamo", "quedo", "llego", "camina", "conduce", "maneja", "sigue", "ayuda", "necesita",
]);

const TITLE = "(?:mrs|mr|ms|miss|dr|officer|ofc|sgt|detective|det|judge|attorney|lawyer|sra|sr|srita)\\.?";
const KINSHIP = "(?:brother|sister|girlfriend|boyfriend|daughter|mother|father|mom|mum|dad|wife|husband|cousin|friend|nephew|niece|uncle|aunt|grandma|grandmother|grandpa|grandfather|stepmother|stepfather|stepson|stepdaughter|stepbrother|stepsister|boss|neighbor|neighbour|ex|buddy|coworker|co-worker|roommate|hermano|hermana|novia|novio|hijo|hija|madre|padre|mamá|mama|papá|papa|prima|primo|tío|tio|tía|tia|abuela|abuelo|esposa|esposo|pareja|compañera|compañero|vecino|vecina)";
const NICKNAME = "(?:goes by|go by|call(?:s|ed)? (?:him|her|them)|known as|nickname is|apodad[oa]|le dicen|named|nombrad[oa]|llamad[oa])";
const MASKED_ROLE = `(?:my|mi)[ \\t]+${MASK}`;
const CUE = new RegExp(
  `${LEFT_EDGE}(?:${KINSHIP}|(?:my|his|her|their|our|su)[ \\t]+son|${TITLE}|${NICKNAME}|${MASKED_ROLE})(['’]s)?[ \\t,]+(${TITLE}[ \\t,]+)?(?=(${MASK}|${NAME_TOKEN})${RIGHT_EDGE})`,
  "giu",
);
const UPPER_RUN = new RegExp(`${CAPITAL_WORD}(?:[ \\t]+${CAPITAL_WORD})*`, "uy");

function cueNames(text: string): string[] {
  const found: string[] = [];
  for (const cue of text.matchAll(CUE)) {
    UPPER_RUN.lastIndex = cue.index + cue[0].length;
    const run = UPPER_RUN.exec(text)?.[0];
    if (run) found.push(run.replaceAll(REDACTED, " "));
  }
  return found;
}

function hasUncertainCue(text: string, known: ReadonlySet<string>): boolean {
  for (const [, , possessive, title, token] of text.matchAll(CUE)) {
    if (token === REDACTED || CAPITALISED.test(token)) continue;
    if (possessive && !title) continue;
    const word = foldForReview(token);
    if (known.has(word) || COMMON_WORDS.has(word) || AFTER_CUE_STOP.has(word) || CUE_VERBS.has(word)) continue;
    if (/(?:ed|ing|ó|aron|ió)$/iu.test(token.normalize("NFC"))) continue;
    return true;
  }
  return false;
}

/** Informational capitalised tokens, such as the names of places and businesses. */
const CAPITAL_STOP = new Set([
  "i", "a", "the", "he", "she", "they", "we", "it", "my", "his", "her", "their", "our", "this", "that", "then",
  "when", "after", "before", "on", "in", "at", "and", "but", "so", "if", "also", "later", "around", "about", "no",
  "none", "yes", "not", "there", "here", "one", "two", "three", "officer", "police", "case", "born", "dob",
  "respondent", "petitioner", "incident", "date", "time", "place", "description", "people", "present", "listed",
  "blank", "checked", "form", "ground", "relationship", "number", "of", "county", "court", "state", "indiana",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march",
  "april", "may", "june", "july", "august", "september", "october", "november", "december", "jan", "feb", "mar",
  "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec", "el", "ella", "ellos", "mi", "su", "yo", "me",
  "le", "lo", "la", "fecha", "nacimiento", "vivo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado",
  "domingo", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
  "noviembre", "diciembre", "redacted",
]);

export function unmaskedCapitalisedTokens(text: string): string[] {
  const found = new Set<string>();
  const pattern = new RegExp(`${LEFT_EDGE}(${NAME_TOKEN})${RIGHT_EDGE}`, "gu");
  for (const [, , token] of text.matchAll(pattern)) {
    const folded = foldForReview(token);
    if (CAPITALISED.test(token) && folded.length >= 2 && !CAPITAL_STOP.has(folded)) found.add(token);
  }
  return [...found];
}

type FieldValues = readonly (string | null | undefined)[];

interface ReviewFields {
  fieldNames: FieldValues;
  peoplePresent?: readonly string[];
  addresses?: FieldValues;
  plates?: FieldValues;
}

const LOCATION_STOP = new Set([
  "a", "an", "the", "of", "in", "on", "at", "and", "or", "by", "to", "for", "from", "with", "my", "our", "his", "her", "their",
  "de", "del", "la", "las", "el", "los", "en", "con", "al", "un", "una", "por", "para", "mi", "su", "o", "y",
  "block", "apartment", "apt", "unit", "floor", "house", "home", "kitchen", "room", "building", "suite", "ste", "box", "number",
  "north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest",
  "calle", "avenida", "avda", "av", "carrera", "cra", "camino", "carretera", "colonia", "col", "privada", "priv",
  "fraccionamiento", "fracc", "apartamento", "apto", "depto", "dpto", "int", "piso", "casa", "cocina", "norte", "sur", "este", "oeste",
]);
const LOCATION_TOKEN = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

export interface ScrubResult {
  text: string;
  /** A field identifier survived masking or a lowercase word after a name cue is unresolved. */
  holdBack: boolean;
  suspects: string[];
}

export function scrubBeforeSend(text: string, fields: ReviewFields | FieldValues, maxLength?: number): ScrubResult {
  const { fieldNames, peoplePresent = [], addresses = [], plates = [] } =
    "fieldNames" in fields ? fields : { fieldNames: fields };
  const names = nameKeys([...fieldNames, ...withoutRoleWords(peoplePresent), ...cueNames(text)]);
  const locationKeys = new Set<string>();
  const streetEndings = new Set<string>();
  for (const address of addresses) {
    if (!address) continue;
    let previous: { key: string; end: number } | undefined;
    for (const match of address.matchAll(LOCATION_TOKEN)) {
      const key = foldForReview(match[0]);
      if (previous && STREET_SUFFIX.test(key) && /^[ \t]+$/u.test(address.slice(previous.end, match.index))) {
        streetEndings.add(previous.key + " " + key);
      }
      previous = { key, end: match.index + match[0].length };
    }
  }
  for (const value of [...addresses, ...plates]) {
    for (const [token] of value?.replaceAll(REDACTED, " ").matchAll(LOCATION_TOKEN) ?? []) {
      for (const part of [token, ...token.split(/['’-]/u)]) {
        const key = foldForReview(part);
        if (!/^\p{L}\p{M}*$/u.test(part) && !LOCATION_STOP.has(key) && !STREET_SUFFIX.test(key)) locationKeys.add(key);
      }
    }
  }

  const keys = new Set([...names, ...locationKeys]);
  const shouldMask = (match: { key: string; lowercaseCommon: boolean }) => !match.lowercaseCommon || locationKeys.has(match.key);
  const located = maskAddresses(maskPlates(text));
  const followingWord = new RegExp(FOLLOWING_WORD);
  const matches = [...fieldMatches(located, keys)].filter(shouldMask);
  const spans = matches.flatMap((match, index) => {
    if (!streetEndings.size || !locationKeys.has(match.key)) return [match];
    // Keep the suffix attached to a known street fragment out of the body.
    followingWord.lastIndex = match.end;
    const next = followingWord.exec(located);
    const suffix = foldForReview(next?.[1] ?? "");
    const end = followingWord.lastIndex;
    if (!next || end > (matches[index + 1]?.start ?? located.length) || !streetEndings.has(match.key + " " + suffix)) return [match];
    return [match, { start: end - next[1].length, end }];
  });
  const out = replaceSpans(located, spans, REDACTED).slice(0, maxLength);
  // Scan the actual outgoing body. The length limit can create a new word boundary.
  const survives = [...fieldMatches(out, keys)].some(shouldMask);
  return {
    text: out,
    holdBack: survives || hasUncertainCue(text, names) || hasUncertainCue(out, names),
    suspects: unmaskedCapitalisedTokens(out),
  };
}

export function prepareReviewBody(text: string, fields: ReviewFields, maxLength?: number) {
  const scrubbed = scrubBeforeSend(text, fields, maxLength);
  return { body: scrubbed.text, send: !scrubbed.holdBack };
}
