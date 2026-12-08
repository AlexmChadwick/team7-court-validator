import { INDIANA_COUNTIES } from "../domain/counties";
import { ACT_OPTIONS, GROUND_OPTIONS, RELATIONSHIP_OPTIONS, RELIEF_LABELS } from "../domain/labels";
import { KNOWLEDGE_LABELS } from "../clarity/findings";
import { type GateEnv, isDictionaryWord, isPlainWord, unsafeTokens } from "./gate";

const REDACTED = "[REDACTED]";
const MASK = "\\[REDACTED\\]";
const LEFT_EDGE = "(^|[^\\p{L}\\p{N}\\p{M}])";
const RIGHT_EDGE = "(?![\\p{L}\\p{N}\\p{M}])";
const NAME_TOKEN = "[\\p{L}\\p{M}]+(?:['’-][\\p{L}\\p{M}]+)*";
const CAPITALISED = /^[\p{Lu}\p{Lt}]/u;
const words = (list: string) => list.trim().split(/\s+/u);
const POSSESSIVES = new Set(words("my his her our their your mi mis su sus tu tus nuestro nuestra nuestros nuestras"));
const COUNTS = new Set(words(`
  one two three four five six seven eight nine ten eleven twelve dozen half both
  un una uno dos tres cuatro cinco seis siete ocho nueve diez once doce docena mitad ambos ambas
`));
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const COMMON_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "he", "her", "his", "in", "is", "it", "me", "my", "of", "on", "or",
  "our", "she", "the", "their", "to", "we", "with", "will", "hunt", "hope", "rose", "may", "mark", "son",
  "de", "del", "el", "en", "es", "la", "las", "le", "lo", "los", "mi", "mis", "o", "que", "se", "su", "sus", "un", "una", "y",
]);

const FOLD_LETTERS: Record<string, string> = { đ: "d", ø: "o", ł: "l", ß: "ss", æ: "ae", ς: "σ", "’": "'" };

export function foldForReview(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[đøłßæς’]/gu, (letter) => FOLD_LETTERS[letter]);
}

const ROLES_EN = words(`
  brother sister girlfriend boyfriend daughter mother father mom mum dad wife husband cousin friend nephew niece uncle aunt
  grandma grandmother grandpa grandfather stepmother stepfather stepmom stepdad stepson stepdaughter stepbrother stepsister
  boss manager neighbor neighbour ex buddy coworker co-worker roommate partner spouse kids children child baby
  driver landlord tenant owner witness caregiver teacher employee
  grandson granddaughter mother-in-law father-in-law brother-in-law sister-in-law ex-boyfriend ex-girlfriend
`);
const ROLES_ES = words(`
  hermano hermana novia novio hijo hija madre padre mamá mama mami papá papa papi prima primo tío tio tía tia
  abuela abuelo esposa esposo pareja compañera compañero companera companero vecino vecina amigo amiga suegra suegro
  cuñado cuñada cunado cunada nieto nieta comadre compadre hijos hijas niños niñas ninos ninas
`);
const TITLES = words("mrs mr ms miss dr officer ofc sgt detective det judge attorney lawyer sra sr srita");
const ROLES = new Set([
  ...ROLES_EN, ...ROLES_ES.map(foldForReview), ...TITLES,
  ...words(`
    son sons daughters sisters brothers parents owners witnesses the and or of a an none nobody no unknown
    older younger other only bus police el la los las y o de del nadie ninguno
  `),
]);

/** Skip relationship phrases in free-text people fields while retaining names. */
export function withoutRoleWords(people: readonly (string | null | undefined)[]): string[] {
  return people.map((value) => {
    const entry = (value ?? "").normalize("NFC");
    const tokens = [...entry.matchAll(new RegExp(`${NAME_TOKEN}|\\p{N}+`, "gu"))];
    let afterPossessive = false;
    let end = 0;
    return tokens.filter(({ 0: token, index }, position) => {
      if (!/^\s*$/u.test(entry.slice(end, index))) afterPossessive = false;
      end = index + token.length;
      const word = foldForReview(token);
      const lowercase = !CAPITALISED.test(token);
      const nextToken = tokens[position + 1];
      const next = nextToken && /^\s*$/u.test(entry.slice(end, nextToken.index)) ? foldForReview(nextToken[0]) : "";
      const possessive = POSSESSIVES.has(word) && (lowercase || ROLES.has(next) || COUNTS.has(next) || /^\p{N}+$/u.test(next));
      const count = COUNTS.has(word) || /^\p{N}+$/u.test(word);
      const drop = possessive || ((count || ROLES.has(word)) && (lowercase || afterPossessive));
      afterPossessive = possessive || (afterPossessive && count);
      return !drop;
    }).map(([token]) => token).join(" ");
  }).filter(Boolean);
}

function nameKeys(names: readonly (string | null | undefined)[]): Set<string> {
  const keys = new Set<string>();
  for (const name of names) {
    for (const token of name?.matchAll(new RegExp(NAME_TOKEN, "gu")) ?? []) {
      for (const part of [token[0], token[0].replace(/['’-]/gu, ""), ...token[0].split(/['’-]/u)]) {
        if (/\p{L}/u.test(part)) keys.add(foldForReview(part));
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

function* fieldMatches(text: string, keys: ReadonlySet<string>): Generator<Span & { key: string; keepCommonWord: boolean }> {
  if (keys.size === 0) return;
  const alternatives = [...keys].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
  const { folded, offsets } = foldedWithOffsets(text);
  const pattern = new RegExp(`\\[redacted(?=\\])|${LEFT_EDGE}(${alternatives})${RIGHT_EDGE}`, "gu");
  for (const match of folded.matchAll(pattern)) {
    if (!match[2]) continue;
    const start = offsets[match.index + match[1].length].start;
    const end = offsets[match.index + match[0].length - 1].end;
    const key = match[2];
    const original = text.slice(start, end);
    const singleLetter = /^\p{L}\p{M}*$/u.test(original);
    const keepCommonWord = (singleLetter || COMMON_WORDS.has(key)) && !CAPITALISED.test(original);
    yield { start, end, key, keepCommonWord: keepCommonWord || (singleLetter && original === "I") };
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
  return replaceSpans(text, [...fieldMatches(text, keys)].filter((match) => !match.keepCommonWord), REDACTED);
}

/**
 * A field name whose tail is made only of common words and one-letter parts ("José De La O") is not masked word by
 * word, because "de", "la" and "o" are ordinary words. The tail as a whole phrase is a name in any case (QA-476).
 */
function commonTailPhrases(names: readonly (string | null | undefined)[]): string[] {
  const phrases = new Set<string>();
  for (const name of names) {
    const tokens = [...(name ?? "").normalize("NFC").matchAll(new RegExp(NAME_TOKEN, "gu"))].map((match) => foldForReview(match[0]));
    let start = tokens.length;
    while (start > 0 && (COMMON_WORDS.has(tokens[start - 1]) || tokens[start - 1].length === 1)) start--;
    const tail = tokens.slice(start);
    if (tail.length >= 2 && (tail.length >= 3 || tail.some((token) => token.length === 1))) phrases.add(tail.join(" "));
  }
  return [...phrases];
}

function maskCommonTails(text: string, names: readonly (string | null | undefined)[]): string {
  const phrases = commonTailPhrases(names);
  if (!phrases.length) return text;
  const { folded, offsets } = foldedWithOffsets(text);
  const pattern = new RegExp(`${LEFT_EDGE}(${phrases.map((phrase) => phrase.split(" ").map(escapeRegExp).join("[ \\t]+")).join("|")})${RIGHT_EDGE}`, "gu");
  const spans: Span[] = [];
  for (const match of folded.matchAll(pattern)) {
    spans.push({ start: offsets[match.index + match[1].length].start, end: offsets[match.index + match[0].length - 1].end });
  }
  return replaceSpans(text, spans, REDACTED);
}

export function maskFormNames(text: string, names: readonly (string | null | undefined)[]): string {
  return maskFields(text, nameKeys(names));
}

/** Keep lowercase field-name homonyms out of the legacy case-insensitive name pass. */
export function preserveCommonWords(text: string, names: readonly string[], mask: (part: string) => string): string {
  let out = "";
  let end = 0;
  for (const match of fieldMatches(text, nameKeys(names))) {
    if (!match.keepCommonWord) continue;
    out += mask(text.slice(end, match.start)) + text.slice(match.start, match.end);
    end = match.end;
  }
  return out + mask(text.slice(end));
}

const PLATE_CUE = "(?:licen[cs]e[ \\t]+plates?|plates?|n[úu]mero[ \\t]+de[ \\t]+placas?|placas?|tag)";
const PLATE_FILLER = "(?:(?:is[ \\t]+now|is|are|was|were|es|son|era|fue|number|no|num)\\b\\.?|[:#])";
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

const PLATE_TOKEN = "[\\p{L}\\p{M}\\p{N}]+";
const MIXED_PLATE = /\p{L}.*\p{N}|\p{N}.*\p{L}/u;
const PLATE_ORDINAL = /^\d+(?:st|nd|rd|th)$/iu;
const PLATE_PAIR = new RegExp(`${LEFT_EDGE}(?=(${PLATE_TOKEN})([ -])(${PLATE_TOKEN})${RIGHT_EDGE})`, "gu");
const ALNUM = new RegExp(`${LEFT_EDGE}(${PLATE_TOKEN})${RIGHT_EDGE}`, "gu");
const CLOCK = /\b(?:\d{1,2}:\d{2}(?::\d{2})?(?:[ \t]*[ap]\.?m\.?)?|\d{1,2}[ \t]*[ap]\.?m\.?)\b(?!-[\p{L}\p{N}])/giu;
const COMPACT_DATE = /^\d{1,2}(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\d{2,4}$/iu;

function* platePairs(text: string) {
  for (const [, , left, separator, right] of text.matchAll(PLATE_PAIR)) {
    const pair = left + right;
    if (pair.length < 4 || pair.length > 8 || !MIXED_PLATE.test(pair)) continue;
    if (separator === " ") {
      // Ordinary phrases like "for 40 minutes" and dates like "March 31"
      // also contain adjacent words and numbers.
      if (PLATE_ORDINAL.test(left) || PLATE_ORDINAL.test(right)) continue;
      if ([left, right].some(isOrdinaryPlateWord)) continue;
    }
    if (!PLATE_ORDINAL.test(pair) && !COMPACT_DATE.test(pair)) yield { pair, literal: left + separator + right };
  }
}

function isOrdinaryPlateWord(word: string): boolean {
  const folded = foldForReview(word);
  return /^\p{L}[\p{L}\p{M}]*$/u.test(word) && (MONTHS.includes(folded) ||
    (word !== word.toUpperCase() && (ALLOW.has(folded) || COMMON_EN.has(folded) || COMMON_ES.has(folded) ||
      (folded.length >= 4 && isDictionaryWord(folded)))));
}

function hasUnmaskedPlate(text: string): boolean {
  const searchable = text.replace(CLOCK, " ");
  for (const [, , token] of searchable.matchAll(ALNUM)) {
    if (token.length >= 5 && token.length <= 8 && MIXED_PLATE.test(token) &&
      !PLATE_ORDINAL.test(token) && !COMPACT_DATE.test(token)) return true;
  }
  return !platePairs(searchable).next().done;
}

export function plateValues(text: string): string[] {
  const plates = new Set([...text.matchAll(PLATE)].map(([, , , run]) => run.slice(0, plateLength(run))).filter(Boolean));
  for (const [, , token] of text.matchAll(ALNUM)) {
    if (MIXED_PLATE.test(token) || /^\p{N}{3,}$/u.test(token)) plates.add(token);
  }
  for (const { literal, pair } of platePairs(text)) {
    plates.add(literal);
    plates.add(pair);
  }
  const bare = text.trim();
  if (/^[a-z0-9]+(?:-[a-z0-9]+){1,2}$/iu.test(bare) && MIXED_PLATE.test(bare)) {
    plates.add(bare);
  }
  return [...plates];
}

const UNIT_TOKEN = "(?=[\\p{L}\\p{N}]*\\p{N})[\\p{L}\\p{N}]+";
const UNIT = `(?:(?:depto|dpto|int|unit|apt|apto|apartment|apartamento|suite|ste)\\.?(?:(?:[ \\t]+number)?[ \\t]+|(?=[a-z]?\\d))|#[ \\t]*)${UNIT_TOKEN}${RIGHT_EDGE}`;
const ES_STREET = "(?:calle|avenida|carrera|camino|carretera|boulevard|privada|fraccionamiento|callej[oó]n|paseo|calzada|(?:avda|av|cra|blvd|priv|fracc)\\.?)";
const COLONIA = "(?:colonia|col\\.?)";
const ES_NAME_WORD = `(?:${MASK}|[\\p{L}\\p{M}\\p{N}º°'’-]+)`;
const HOUSE_NUMBER = `\\d+[\\p{L}]?${RIGHT_EDGE}(?:[ \\t]*#[ \\t]*\\d+(?:-\\d+)?)?`;
const EN_SUFFIX = "(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|way|circle|trail|parkway)";
const STREET_SUFFIX = new RegExp(`^${EN_SUFFIX}$`, "u");
const FOLLOWING_WORD = /[ \t]+([\p{L}\p{M}]+)(?![\p{L}\p{M}\p{N}])/uy;
const EN_ADDRESS = `\\d+[a-z]?[ \\t]+(?:${ES_NAME_WORD}[ \\t]+){1,5}?${EN_SUFFIX}${RIGHT_EDGE}`;
const TITLE_CASE_WORD = "[\\p{Lu}\\p{Lt}][\\p{L}\\p{M}'’-]*";
const CAPITAL_WORD = `(?:${MASK}|${TITLE_CASE_WORD})`;
const PARTIAL_STREET = `${MASK}(?:\\p{L}+(?:[ \\t]+${ES_NAME_WORD}){1,4}?|(?:[ \\t]+(?:(?:de|del)[ \\t]+)?${CAPITAL_WORD}){1,4})[ \\t]+${HOUSE_NUMBER}`;
const EN_NAMED_SUFFIX = "[Ss]treet|[Aa]venue|[Rr]oad|[Dd]rive|[Ll]ane|[Bb]oulevard|[Pp]arkway|[Tt]rail";
const NAMED_EN_ADDRESS = new RegExp(
  `((?:^|[^\\p{L}\\p{N}\\p{M}])(?:(?:[Oo]n|[Aa]t|[Nn]ear|[Ff]rom|[Bb]y)[ \\t]+)?)(?!(?:On|At|Near|From|By)[ \\t])((?:${TITLE_CASE_WORD}[ \\t]+){1,3}(?:${EN_NAMED_SUFFIX})${RIGHT_EDGE})`,
  "gu",
);
const ADDRESS_STOP = `(?:${words(`
  a al de del el la las los un una unos unas en y e o u con que se su mi me te le lo nos les por para desde hasta
  cada todo toda todos todas cuando mientras donde pero porque como sin sobre entre hacia tras
  and at by for from in into near of on or the then to with
  abre abrió ayuda camina cabe cerró corre corrió cruza cruzó dice dijo duerme entra entró es escucha espera
  esperó estaba está fue gira giró golpea golpeó grita gritó grito ha habla habló hace hizo iba ira irá llama llamó
  llega llegó llora lloró mira miró necesita pasa pasó pega pegó puede queda quedó quiere ronda sale salió
  sigue siguió son toca tocó va ve ven viene vio vive vivía vuelve volvió
`).join("|")})${RIGHT_EDGE}`;
const SPANISH_ADDRESS_LEAD = `(?:${ES_STREET}|${COLONIA})[ \\t]+`;
const ADDRESS_PREFIX = "(?:(?:de|del)[ \\t]+)?(?:(?:el|la|las|los)[ \\t]+)?";
const ADDRESS_WORD = `(?!(?:${ADDRESS_STOP}|${SPANISH_ADDRESS_LEAD}|${UNIT}))${ES_NAME_WORD}${RIGHT_EDGE}`;
const ES_ADDRESS = `${ES_STREET}[ \\t]+${ADDRESS_PREFIX}(?:(?:${ADDRESS_WORD}[ \\t]+){1,3}?${HOUSE_NUMBER}|\\d+[ \\t]+de[ \\t]+${ADDRESS_WORD}[ \\t]+${HOUSE_NUMBER}|${HOUSE_NUMBER}(?![ \\t]+(?:de|del)[ \\t]))`;
const STREET = new RegExp(`${LEFT_EDGE}((?:${ES_ADDRESS}|${EN_ADDRESS}|P\\.?[ \\t]*O\\.?[ \\t]+Box[ \\t]+\\d+)(?:[ \\t]+${UNIT})?)`, "giu");
const OTHER_ADDRESS = new RegExp(`${LEFT_EDGE}(${PARTIAL_STREET})`, "gu");
const UNIT_ADDRESS = new RegExp(`${LEFT_EDGE}(${UNIT})`, "giu");
const NAMED_ADDRESS = new RegExp(
  `${LEFT_EDGE}(${SPANISH_ADDRESS_LEAD}${ADDRESS_PREFIX}${ADDRESS_WORD}(?:[ \\t]+${ADDRESS_WORD}){0,2}(?:[ \\t]+${HOUSE_NUMBER})?)`,
  "giu",
);
const UNMASKED_ADDRESS = new RegExp(`${LEFT_EDGE}${SPANISH_ADDRESS_LEAD}(?!${ADDRESS_STOP})${NAME_TOKEN}${RIGHT_EDGE}`, "iu");

export function addressValues(text: string): string[] {
  return [STREET, OTHER_ADDRESS, NAMED_EN_ADDRESS, NAMED_ADDRESS, UNIT_ADDRESS]
    .flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[2]));
}

function maskAddresses(text: string): string {
  return [STREET, OTHER_ADDRESS, NAMED_ADDRESS, UNIT_ADDRESS]
    .reduce((out, pattern) => out.replace(pattern, `$1${REDACTED}`), text);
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
  "quien", "entre", "desde", "hasta", "sin", "sobre", "cerca", "contra", "durante", "segun", "hacia", "tras", "delante", "cada",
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
  "ask", "answer", "block", "call", "choke", "cry", "follow", "grab", "help", "insult", "kick", "knock", "laugh",
  "look", "need", "open", "punch", "push", "refuse", "return", "scream", "shove", "slap", "stare", "stay", "stop",
  "text", "threaten", "touch", "try", "wait", "walk", "want", "watch", "work", "yell",
  "soy", "eres", "somos", "son", "era", "eran", "esta", "estaba", "estaban", "estan", "estuve", "estuvo", "estuvieron",
  "fui", "fue", "fueron", "iba", "iban", "va", "van", "vino", "vinieron", "viene", "dijo", "dijeron", "dice", "decia",
  "hizo", "hicieron", "hace", "hacia", "hubo", "habia", "hay", "tiene", "tenia", "tuvo", "tuvieron", "pudo", "pudieron",
  "puede", "podia", "puso", "pusieron", "pone", "quiso", "quisieron", "quiere", "supo", "supieron", "sabe", "trajo",
  "trajeron", "trae", "dio", "dieron", "da", "vi", "vio", "vieron", "ve", "veia", "oye", "hable", "sale", "vuelve",
  "sea", "sean", "sido", "estoy", "estas", "estamos", "ha", "han", "hemos", "vive", "viven", "vivia", "trabaja",
  "escucha", "escucho", "llama", "llamo", "quedo", "llego", "camina", "conduce", "maneja", "sigue", "ayuda", "necesita",
  "golpea", "golpeo", "grita", "grito", "llora", "lloro", "corre", "pega", "empuja", "amenaza", "rompe", "mira",
  "entra", "toca", "espera", "pasa", "insulta", "jala", "tira", "avienta", "vigila", "persigue", "regresa",
]);

const TITLE = `(?:${TITLES.join("|")})\\.?`;
const KINSHIP_EN = `(?:${ROLES_EN.join("|")}|(?:my|his|her|their|our|su)[ \\t]+son)`;
const KINSHIP = `(?:${ROLES_ES.join("|")})`;
const NICKNAME = String.raw`(?:goes by|go by|call(?:s|ed)? (?:him|her|them)|known as|nickname is|named|nombrad[oa]|llamad[oa]|apodad[oa]|(?:su|mi)\s+apodo\s+es|(?:lo|la|le)\s+(?:conocen|dicen)\s+como|(?:lo|la)\s+llaman|le\s+dicen)`;
const MASKED_ROLE = `(?:my|mi)[ \\t]+${MASK}`;
const CUE = new RegExp(
  `${LEFT_EDGE}(?:(${NICKNAME})(?:[ \\t]+(?:el|la))?|(${KINSHIP_EN})|${KINSHIP}|${TITLE}|${MASKED_ROLE})(['’]s)?(?=[ \\t,]+(${TITLE}[ \\t,]+)?(${MASK}|${NAME_TOKEN})${RIGHT_EDGE})`,
  "giu",
);
const ROLE_WITH_ARTICLE = new RegExp(
  `${LEFT_EDGE}(?:${KINSHIP}|${KINSHIP_EN}|${TITLE})[ \\t]+(?:el|la)[ \\t]+(?=(${NAME_TOKEN})${RIGHT_EDGE})`,
  "giu",
);
const UPPER_RUN = new RegExp(`${CAPITAL_WORD}(?:[ \\t]+${CAPITAL_WORD})*`, "uy");

function cueNames(text: string): string[] {
  const found: string[] = [];
  for (const pattern of [CUE, ROLE_WITH_ARTICLE]) {
    for (const cue of text.matchAll(pattern)) {
      // The cue stops before its separator, so adjacent cues can still match ("amigo le dicen toro"); skip it here.
      const gap = /[ \t,]+/uy;
      const cueEnd = cue.index + cue[0].length;
      gap.lastIndex = cueEnd;
      const skipped = pattern === CUE && gap.exec(text) ? gap.lastIndex - cueEnd + (cue[5]?.length ?? 0) : 0;
      UPPER_RUN.lastIndex = cueEnd + skipped;
      const run = UPPER_RUN.exec(text)?.[0];
      if (run) found.push(run.replaceAll(REDACTED, " "));
    }
  }
  return found;
}

function isEnglishPresent(word: string): boolean {
  return /^\p{L}+(s|es)$/u.test(word) && [
    word.slice(0, -1), word.replace(/es$/u, ""), word.replace(/ies$/u, "y"),
  ].some((stem) => CUE_VERBS.has(stem));
}

function hasUncertainCue(text: string, known: ReadonlySet<string>): boolean {
  for (const [, , nickname, englishRole, possessive, title, token] of text.matchAll(CUE)) {
    if (token === REDACTED || CAPITALISED.test(token)) continue;
    if (possessive && !title) continue;
    const word = foldForReview(token);
    if (known.has(word)) continue;
    if (nickname && !["el", "la"].includes(word)) return true;
    if (COMMON_WORDS.has(word) || AFTER_CUE_STOP.has(word) || CUE_VERBS.has(word)) continue;
    if (englishRole && !title && isEnglishPresent(word)) continue;
    if (/(?:ed|ing|ó|aron|ió)$/iu.test(token.normalize("NFC"))) continue;
    // QA-476: the dictionary gate holds unknown words. An ordinary word that is not also a name passes here; a word ending in s still needs a verb stem ("reeves").
    if (isPlainWord(word) && !/s$/u.test(word)) continue;
    return true;
  }
  return false;
}

const COMMON_EN = new Set(words(`
  a about above across actually add again against all almost along already also always am an and another any anyone anything
  apartment are around as ask asked at away back bad bag ball bank bathroom be became because become bed been before began
  behind being believe below best better between big bit black block blue body book both boy bring broke brought bus but buy
  by call called came can car care carry case catch caught change child children city close closed come comes coming common
  company could country cut day days did different do does doing done door down drive drove during each early eat end
  enough even ever every everyone everything example eye eyes face fact fall family far fast feel felt few find first floor
  follow followed food for found four friend from front full gave get give go goes going gone good got great green ground
  group grew had hall hand happen happened hard has have having head hear heard help helped her here high him his hit hold
  home hope hospital hour house how hurt i if inside into is it its job just keep kept kid kids kind kitchen knew know
  large last late later leave left let letter life light like line list listen little live living local long look looked
  lot low made make many maybe mean member met might minute money more morning most move moved much must my near need
  never new next night no nobody none nor north nothing now number off office often old on once one only open or order
  other our out outside over own part passed people person phone place play police poor possible problem public put ran
  read real red repeated report rest right road room run running said same saw say school second see seem send sent
  several she short show showed side since sit small so some someone something sometimes soon south speak stand start
  started state stay stayed still stood stop stopped store street strong such sure take talk tell text than that the
  their them then there these they thing think this those though thought three through time to today together told
  tomorrow too took toward tried true try turn two under until up upon us use used very wait walked want wanted was
  watch water way we week well went were what when where whether which while white who why will window with without word
  work world would write year yes yesterday yet you young your along parking sidewalk security urgent
`));

const COMMON_ES = new Set(words(`
  a abajo abierto abrazo acabar acaba acompanado adelante adentro afuera ahora al algo alguien algunos alla alli alto ambos
  andar anoche antes aquel aqui arriba asi aun aunque ayer bajo bastante bebe bien brazo breve buen buena bueno bus
  cabe cabeza cada caer calle calma calor cambio camino camion camioneta cara cargo carro casa casi causa coche cocina
  comer como con conmigo conocer conseguir contra correr corrio cosa cosas cuarto cuenta cual cuando cuanto cuatro da
  daba dado dar de debe decir dejo del delante demasiado dentro desde despues detras dia dias diciendo dice dicen dijo
  dinero directo doblar donde dos durante duda e efecto el ella ellas ellos embargo empiezo encima encontre
  encontrar encuentra enfrente entonces entre entrar entro era eran eres es esa esas ese eso esos espera esperar
  esta estaba estaban estado estan estar estas este esto estos estuve estuvo familia falta falto falta favor
  feliz fin final forma frente fuera fueron fuerza fui golpe golpea golpeo golpearon grita grito guardia gusto ha habia
  habla hablan hablar hace hacen hacer hacia hago han hasta hay hecho hermano hizo hoy hubo idea igual importante incierto
  ir iba iban ida instante intenta interior irse jamas junto la lado larga largo las le lejos les ley lleva llevo
  llorar llora lloro llego llamar llama llamo llegar lo local los luego lugar luz madrugada mal mala malo mano manana
  manda mando manera mas mayor me media medio mejor menor menos mientras mi miedo minuto mis mitad mismo momento monto
  mucha muchas mucho muchos mujer mundo muy nada nadie necesario necesita necesario ni noche noches no nos nosotros
  nueva nuevo nunca o obra oficio ojo orden otra otras otro otros padre paga palabra papel para parece parte pasa pasado
  pase paseo paso patio paz pega pego peor pequeno pero persona piso plan poco poder podia policia puso por porque primera
  primero privado problema pronto propio puede pueden puerta pues punto queda quedo quiere quiero quien quito
  rapidamente rato rayo razon real recibe recuerda regreso repite responde resta riesgo rompe rompio sabe sale salgo
  salir salto salud sangre sea sean se seca segundo seguir seguida sigo siempre siendo siente si sin sobre sola solo
  solia somos son soy su subir subio suyo sus tal tambien tampoco tan tanto tarde te telefono tele tema tengo tenia
  tiempo tiene tipo tira tiro toca toda todas todo todos toma tomo trabajo trae tres tu tus un una unas uno unos u
  usted va vamos van varias varios vaya ve vecino vecinos veces ver verdad vez via viene vio visita vive viven
  volvio volver voy vuelto y ya yo
`));

const MONTHS = words(`
  january february march april may june july august september october november december jan feb mar apr jun jul aug
  sep sept oct nov dec enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre
`);
const US_STATES = `
  Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|
  Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|
  Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|
  Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming
`.split("|").map((state) => state.trim());

const INDIANA_CITIES = `
  Alexandria|Anderson|Angola|Attica|Auburn|Aurora|Austin|Batesville|Bedford|Beech Grove|Berne|Bicknell|Bloomington|Bluffton|
  Boonville|Brazil|Brookville|Butler|Cannelton|Carmel|Charlestown|Clinton|Columbia City|Columbus|Connersville|Covington|
  Crawfordsville|Crown Point|Decatur|Delphi|Dunkirk|East Chicago|Elkhart|Elwood|Evansville|Fishers|Fort Wayne|Frankfort|
  Franklin|Garrett|Gary|Gas City|Goshen|Greencastle|Greendale|Greenfield|Greensburg|Greenwood|Hammond|Hartford City|
  Hobart|Huntingburg|Huntington|Indianapolis|Jasper|Jasonville|Jeffersonville|Jonesboro|Kendallville|Knox|Kokomo|
  La Porte|Lafayette|Lake Station|Lawrence|Lawrenceburg|Lebanon|Ligonier|Linton|Logansport|Loogootee|Lowell|Madison|
  Marion|Martinsville|Michigan City|Mishawaka|Mitchell|Monticello|Montpelier|Mount Vernon|Muncie|Nappanee|New Albany|
  New Castle|New Haven|Noblesville|North Vernon|Oakland City|Peru|Petersburg|Plymouth|Portage|Portland|Princeton|
  Rensselaer|Richmond|Rising Sun|Rochester|Rockport|Rushville|Salem|Scottsburg|Seymour|Shelbyville|South Bend|Southport|
  Sullivan|Tell City|Terre Haute|Tipton|Union City|Valparaiso|Vincennes|Wabash|Warsaw|Washington|West Lafayette|
  Westfield|Whiting|Winchester|Woodburn|Zionsville
`.split("|").map((city) => city.trim());

const ALLOW = new Set([
  ...MONTHS, ...TITLES, ...ROLES_EN, ...ROLES_ES.map(foldForReview),
  ...words(`
    i a the he she they we it my his her their our your you him me us them this that those these then when after before
    on in at and but so if also later around about no none yes not there here one two three four five six seven eight nine ten
    el ella ellos ellas mi mis su sus yo tu usted ustedes nos nosotros me le lo la las los que cuando despues luego
    cuales como donde antes entonces aqui asi
    monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thurs fri sat sun
    lunes martes miercoles jueves viernes sabado domingo weekday thanksgiving christmas easter halloween
    checked form ground act relationship relief based number incident incidents date time place description people present
    listed blank petitioner respondent case born dob county court circuit superior state city town order protection
    walmart target kroger meijer aldi costco walgreens cvs starbucks mcdonald's honda toyota ford chevy chevrolet
    nissan hyundai kia jeep tesla subaru dodge buick gmc bmw volkswagen speedway shell marathon amazon facebook
    instagram snapchat tiktok google youtube whatsapp uber lyft 911 police hospital school church street avenue
    boulevard road drive lane parkway library park store market college university mall center station department
    elementary high middle public north south east west downtown tv er ems plate plates placa placas
    policia escuela iglesia juzgado comisaria avenida calle carretera parque biblioteca centro universidad
  `),
]);

const FORM_STARTERS = new Set([
  ...ACT_OPTIONS, ...GROUND_OPTIONS, ...RELATIONSHIP_OPTIONS,
].map(({ label }) => foldForReview(label.split(" ")[0])));
for (const label of Object.values(RELIEF_LABELS)) FORM_STARTERS.add(foldForReview(label.split(" ")[0]));

const ALLOWED_PLACES = [...INDIANA_COUNTIES, ...INDIANA_CITIES, ...US_STATES, "Eskenazi Hospital"];
for (const place of ALLOWED_PLACES) {
  if (!/[ .]/u.test(place)) ALLOW.add(foldForReview(place));
}
const PLACE_PHRASES = new RegExp(
  `${LEFT_EDGE}(${ALLOWED_PLACES.filter((place) => /[ .]/u.test(place)).map(escapeRegExp).join("|")})${RIGHT_EDGE}`,
  "giu",
);
const WORD = new RegExp(`${LEFT_EDGE}(${NAME_TOKEN})${RIGHT_EDGE}`, "gu");

const PLACE_WORDS = new Set(ALLOWED_PLACES.filter((place) => !/[ .]/u.test(place)).map(foldForReview));
const LABEL_WORDS = new Set([
  ...ACT_OPTIONS, ...GROUND_OPTIONS, ...RELATIONSHIP_OPTIONS,
].map(({ label }) => label).concat(Object.values(RELIEF_LABELS), Object.values(KNOWLEDGE_LABELS))
  .flatMap((label) => foldForReview(label).match(/\p{L}+(?:'\p{L}+)?/gu) ?? []));
/** What the inverted gate (gate.ts) treats as safe beyond its bundled dictionary. Places stay out of the lowercase list. */
const GATE_ENV: GateEnv = {
  safeCapitalised: new Set([...ALLOW, ...LABEL_WORDS].filter((word) => !PLACE_WORDS.has(word))),
  extraWords: new Set([...COMMON_EN, ...COMMON_ES, ...COMMON_WORDS, ...LABEL_WORDS, ...[...ALLOW].filter((word) => !PLACE_WORDS.has(word))]),
  placeWords: PLACE_WORDS,
  months: new Set(MONTHS),
  placePhrases: PLACE_PHRASES,
};


export function unmaskedCapitalisedTokens(text: string): string[] {
  const found = new Set<string>();
  const withoutPlaces = text.replace(PLACE_PHRASES, (_whole, edge: string, place: string) => edge + " ".repeat(place.length));
  for (const match of withoutPlaces.matchAll(WORD)) {
    const [, edge, token] = match;
    if (!CAPITALISED.test(token)) continue;
    const word = foldForReview(token);
    const base = word.replace(/'(?:d|ll|m|re|s|ve)$/u, "");
    if (word === "redacted" || ALLOW.has(word) || ALLOW.has(base)) continue;
    const start = match.index + edge.length;
    const lineStart = withoutPlaces.lastIndexOf("\n", start - 1) + 1;
    const lead = text.slice(lineStart, start);
    if (token === "X" && /\ban[ \t]+$/iu.test(lead)) continue;
    if (FORM_STARTERS.has(word) && /^- (?:Ground|Act|Relationship|Relief):[ \t]*$/u.test(lead)) continue;
    const sentenceStart = /(?:^\s*|[.!?]\s*|^\s*(?:Date|Time|Place|Description|- Based on):\s*)["“'‘¿¡(]*$/u.test(lead);
    if (sentenceStart && (COMMON_EN.has(base) || COMMON_ES.has(base))) continue;
    found.add(token);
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
  "callejon", "paseo", "calzada",
  "fraccionamiento", "fracc", "apartamento", "apto", "depto", "dpto", "int", "piso", "casa", "cocina", "norte", "sur", "este", "oeste",
]);
const LOCATION_TOKEN = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

export interface ScrubResult {
  text: string;
  /** An identifier survived masking or a potential identifier is unresolved. */
  holdBack: boolean;
  suspects: string[];
  /** Tokens that are neither a common word, a [REDACTED] marker, nor a safe number (the QA-476 gate). */
  unsafe: string[];
}

export function scrubBeforeSend(text: string, fields: ReviewFields | FieldValues, maxLength?: number): ScrubResult {
  text = text.normalize("NFC");
  const { fieldNames, peoplePresent = [], addresses = [], plates = [] } =
    "fieldNames" in fields ? fields : { fieldNames: fields };
  text = maskCommonTails(text, fieldNames);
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
  for (const plate of plates) {
    if (plate && /^[\p{L}\p{M}\p{N}]+ [\p{L}\p{M}\p{N}]+$/u.test(plate)) {
      locationKeys.add(foldForReview(plate));
      locationKeys.add(foldForReview(plate.replace(" ", "-")));
    }
  }

  const keys = new Set([...names, ...locationKeys]);
  const shouldMask = (match: { key: string; keepCommonWord: boolean }) => !match.keepCommonWord || locationKeys.has(match.key);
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
  const suspects = unmaskedCapitalisedTokens(out);
  const unsafe = unsafeTokens(out, GATE_ENV);
  return {
    text: out,
    unsafe,
    holdBack: survives || unsafe.length > 0 || hasUnmaskedPlate(out) ||
      UNMASKED_ADDRESS.test(out) || hasUncertainCue(text, names) || hasUncertainCue(out, names),
    suspects,
  };
}

export function prepareReviewBody(text: string, fields: ReviewFields, maxLength?: number) {
  const scrubbed = scrubBeforeSend(text, fields, maxLength);
  return { body: scrubbed.text, send: !scrubbed.holdBack };
}
