import { GIVEN_NAMES } from "./given-names";
import { EN_CORE, EN_WORDS, ES_CORE, ES_WORDS } from "./wordlist-data";

/**
 * QA-476: the pre-send gate is inverted. The review body is sent only when every token that survives the masking
 * is a common word (bundled EN and ES list, see wordlist-data.ts), a [REDACTED] marker, or a number shape that is
 * safe under the plate rules. Anything else holds the body back, so a name the code has never seen cannot get out.
 *
 * Known gaps (a word list cannot close them): a lowercase name that is also an ordinary word, in mid-sentence with no cue,
 * no sentence start and no "and" before it ("he hit brook"); a capitalised name that is a place or a month used in a
 * place or date context ("in Wayne"); and the function words Le, Do and Ama capitalised at a sentence start.
 * Spelling mistakes are not words, so a narrative with typos is held back (over-blocking, not leaking).
 */
const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[đøłßæς’]/gu, (c) => (({ đ: "d", ø: "o", ł: "l", ß: "ss", æ: "ae", ς: "σ", "’": "'" }) as Record<string, string>)[c]);
const split = (list: string) => list.trim().split(/\s+/u);

const DICTIONARY = new Set([...EN_WORDS.split(" "), ...ES_WORDS.split(" ")]);

/**
 * Core words: the commonest few thousand. A name stands at the start of a sentence or right after "and", "with", "y",
 * so a word there must be core, not just somewhere in the full dictionary ("Ebony", "Nia", "Phoenix" are in it).
 */
const CORE = new Set([...EN_CORE.split(" "), ...ES_CORE.split(" "), ...split(`
  stalk stalks stalked stalking strangle strangled choked slapped shoved harassed harassing bruise bruises bruised
  threat threats afterward afterwards whenever tonight morning evening nobody everybody everyone nothing anything
  yelled yells screamed shouted cursed honked honks honk stared stares knocked pounded banged banging slammed ripped
  manana ninos ninas
`)]);
const CONJUNCTIONS = new Set(split("and or with y o e ni con"));

/** Forms the two source lists lack (accents are folded, so "mañana" is "manana"). */
for (const word of split("manana ninos ninas exnovio exnovia expareja avento aventaron")) DICTIONARY.add(word);

/** A bundled common word (folded form), and not a given name. */
export function isDictionaryWord(folded: string): boolean {
  return DICTIONARY.has(folded) && !GIVEN_NAMES.has(folded);
}

/** A dictionary word that is not also a name or nickname people use, so a lowercase use after "my friend" is fine. */
export function isPlainWord(folded: string): boolean {
  return isDictionaryWord(folded) && !HOMONYM_NAMES.has(folded) && !EXTRA_NAMES.has(folded);
}

/** Names that are not ordinary words, or that are nicknames people use for the respondent. Held in any case. */
const EXTRA_NAMES = new Set(split(`
  memo paco lalo lupe tito chuy chepe pancho nando beto kiko pepito toño tono lencho nacho chema yeyo yayo
  marcus deshawn keisha linh fadumo kervens oneil
`).map(fold));

/** Ordinary words that are also given names or nicknames. Fine in lowercase; held when capitalised. */
export const HOMONYM_NAMES = new Set(split(`
  will hope rose mark hunt grace faith joy may june april august summer autumn winter sky dawn eve ruby pearl amber iris
  jade lily daisy violet ivy olive rosa luz paz sol mar cielo pilar dolores mercedes angel angeles esperanza consuelo
  amparo socorro soledad nieves pura caridad gracia paloma estrella blanca flor salud carmen rocio
  bill rob bob pat ray jack drew frank gene dean chase cash king earl duke baron mack rich max art bud buck cliff clay
  dale dirk don doug flynn guy hank jay jed joe lance lane lee lyle mac mel mitch nat ned nick pierce quinn rex rod russ
  ross sage sandy scott shane skip stan ted tex tim troy vance wade ward wes win wolf zane carter cooper hunter miller
  walker parker taylor mason bailey blake brooks cole fisher ford foster gray hall hayes holt hudson hughes jordan kane
  kelly lewis long marsh mills moore nash page price reed rivers rogers shaw stone summers tate wells west wood wright
  young church grant glen glenn grove heath hill lake lindsey lynn park brook ginger sunny penny candy cherry crystal
  destiny honey hazel holly jewel misty patience precious princess rain star trinity unique heaven chance justice
  legend lucky major noble phoenix prince royal smoky smokey bishop pastor judge chief boss rick dick hal abe al ben tom sam dan don jim joe bud
  toro flaco flaca chino china gordo gorda guero guera chato chata pelon pelona prieto chaparro chaparra moreno morena
  tia tio nena nene beba bebe mija mijo gato gata lobo oso conejo
`).map(fold));

/** Words that stand in for a nickname after an article ("el chato", "la morena"). */
const NICKNAME_AFTER_ARTICLE = new Set(split(`
  guero guera chato chata chino china flaco flaca gordo gorda pelon pelona moreno morena prieto chaparro chaparra
  gringo gringa negrito negrita bigotes cuate toro lobo oso
`).map(fold));

const ALWAYS_PLACES = new Set(["indiana", "indianapolis"]);
const SINGLE_LETTERS = new Set(["a", "i", "o", "y", "e", "u"]);
const CONTRACTION_TAIL = /^(?:s|t|re|ve|ll|d|m)$/u;
const ABBREVIATIONS = new Set(split(`
  am pm ok tv er ems id vs etc ie eg ex dr mr mrs ms mx sr sra srita st nd rd th pm am dob dv po box apt no mph
  num ac sms gps dvd cd usa us uk mx pdf url www com org net gov edu
`));
const PLACE_PREPS = new Set(split("in at near from to of by outside inside around toward towards into out en a de desde hacia cerca place lugar"));
const PLACE_NEXT = new Set(split("county city township park hospital school indiana in condado ciudad"));
const DATE_PREPS = new Set(split("in on of since until by during last this next every early late mid before after en de desde hasta para el mes"));
const NICK_SAFE = new Set(split(`
  a an the that this these those his her him them me us it its my our your their every each all again back twice once
  one two names liar liars thief bad good crazy stupid dumb idiot bitch bastard jerk loser coward bully abuser
  un una el la los las lo le les que ese esa eso mentirosa mentiroso loca loco estupida estupido
  es is was as como
  [redacted]
`).map(fold));
const ROLE_ARTICLE_SAFE = new Set(split(`
  mayor menor otro otra mismo misma nuevo nueva viejo vieja de del que suyo suya ultimo ultima primero primera
  policia doctor doctora maestro maestra jefe jefa dueno duena
  [redacted]
`).map(fold));

const STREET_STRICT = new Set(split("street st avenue ave blvd boulevard rd ln pkwy parkway"));
const STREET_AMBIGUOUS = new Set(split("road lane drive dr court ct way circle trail highway hwy terrace"));
const STREET_NAMES = new Set(split(`
  main maple elm oak pine walnut cedar birch willow cherry spruce hickory chestnut poplar park lake hill church mill
  washington lincoln jefferson madison jackson franklin adams monroe meridian college market union center broadway
  keystone michigan illinois indiana pennsylvania delaware capitol sunset sunrise river ridge valley spring forest
  highland meadow orchard garden prospect liberty independence
`));
const STREET_STOP = new Set(split(`
  the a an my his her their our your this that these those same other another one next across down up on in off out
  at to from by near of along over under toward towards into onto each every any some no whole entire
  long short quiet busy dark wide narrow back front side second first last only old new big little small empty
  la el un una mi su sus de del en por
  [redacted]
`).map(fold));

type Kind = "word" | "num" | "mask";
interface Piece {
  text: string;
  start: number;
  end: number;
  kind: Kind;
}

const PIECE = /\[REDACTED\]|[\p{L}\p{M}\p{N}]+(?:(?:['’\-./_·]|[,:](?=\d))[\p{L}\p{M}\p{N}]+)*/gu;

export interface GateEnv {
  /** Folded words that may appear capitalised mid-sentence (days, brands, form words, roles, titles). */
  safeCapitalised: ReadonlySet<string>;
  /** Folded words kept in lowercase beyond the dictionary (form labels, the older common-word lists). */
  extraWords: ReadonlySet<string>;
  /** Folded single-word Indiana counties and cities and US states. */
  placeWords: ReadonlySet<string>;
  months: ReadonlySet<string>;
  /** Multi-word places ("Fort Wayne", "New York"), matched as `(edge)(place)`; blanked before the check. */
  placePhrases: RegExp;
}

function pieces(text: string): Piece[] {
  return [...text.matchAll(PIECE)].map((match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
    kind: match[0] === "[REDACTED]" ? "mask" : /\p{N}/u.test(match[0]) ? "num" : "word",
  }));
}

const DATE_SHAPE = /^(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}[/.-]\d{1,2}[/.-]\d{1,2})$/u;
const NUM_PART_OK = [
  /^\d{1,4}$/u,
  /^\d{1,3}(?:st|nd|rd|th)$/iu,
  /^\d{1,2}(?:am|pm)$/iu,
  /^\d{1,3}(?:ft|lbs?|min|mins|hrs?|kg|mph|cm|oz|yo|x|s)$/iu,
];

/** A run with digits is safe when it is a date, a clock time, an ordinal, a short number, an amount or a range. */
export function isSafeNumberRun(run: string): boolean {
  if (DATE_SHAPE.test(run)) return true;
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/u.test(run) || /^\d{1,4}\.\d{1,2}$/u.test(run)) return true;
  const parts = run.split(/[-./_·,:]/u);
  if (parts.length > 3) return false;
  if (parts.reduce((sum, part) => sum + (part.match(/\d/gu)?.length ?? 0), 0) >= 7) return false;
  return parts.every((part) => NUM_PART_OK.some((ok) => ok.test(part)));
}

function isCoreWord(folded: string, env: GateEnv): boolean {
  if (GIVEN_NAMES.has(folded) || EXTRA_NAMES.has(folded) || HOMONYM_NAMES.has(folded)) return false;
  return CORE.has(folded) || env.extraWords.has(folded) || SINGLE_LETTERS.has(folded) || ABBREVIATIONS.has(folded);
}

function wordIsKnown(folded: string, env: GateEnv): boolean {
  if (GIVEN_NAMES.has(folded) || EXTRA_NAMES.has(folded)) return false;
  return DICTIONARY.has(folded) || env.extraWords.has(folded) || SINGLE_LETTERS.has(folded) || ABBREVIATIONS.has(folded);
}

const CLITIC = /(?:me|te|se|lo|la|le|nos|les|los|las)(?:lo|la|los|las)?$/u;

/** "matarme", "quemarla": a Spanish infinitive or gerund with attached pronouns. */
function isVerbWithClitics(folded: string): boolean {
  const match = CLITIC.exec(folded);
  const stem = match ? folded.slice(0, match.index) : "";
  return stem.length >= 5 && /(?:ar|er|ir|ando|iendo)$/u.test(stem) && DICTIONARY.has(stem);
}

function lowercaseRunIsKnown(run: string, env: GateEnv): boolean {
  const folded = fold(run);
  if (wordIsKnown(folded, env) || (/^\p{L}+$/u.test(folded) && isVerbWithClitics(folded) && !GIVEN_NAMES.has(folded)) || wordIsKnown(folded.replace(/['\-./_·]/gu, ""), env)) return true;
  const parts = folded.split(/['\-./_·]/u);
  if (parts.length === 1) return false;
  const contraction = /^(.*)n't$/u.exec(folded);
  if (contraction && (wordIsKnown(contraction[1], env) || ["ca", "wo", "sha"].includes(contraction[1]))) return true;
  return parts.every((part, index) => (index > 0 && CONTRACTION_TAIL.test(part)) || wordIsKnown(part, env));
}

function isSentenceStart(text: string, start: number): boolean {
  let i = start - 1;
  while (i >= 0 && /[\s"“'‘¿¡(\-*•#>\[]/u.test(text[i])) i--;
  if (i < 0) return true;
  if (/[.!?]/u.test(text[i])) return true;
  if (text[i] === ":") {
    const lineStart = text.lastIndexOf("\n", i) + 1;
    return /^[-\s]*[\p{L} ]{1,32}$/u.test(text.slice(lineStart, i));
  }
  return text[i] === "\n";
}

/** Tokens that stop the body from being sent. Empty means every surviving token is safe. */
export function unsafeTokens(rawText: string, env: GateEnv): string[] {
  const text = rawText.replace(env.placePhrases, (_whole, edge: string, place: string) => edge + " ".repeat(place.length));
  const all = pieces(text);
  const bad = new Set<string>();
  const prevWord = (index: number) => {
    for (let i = index - 1; i >= 0; i--) if (all[i].kind !== "num") return all[i].kind === "mask" ? "[redacted]" : fold(all[i].text);
    return "";
  };
  const nextWord = (index: number) => {
    for (let i = index + 1; i < all.length; i++) return all[i].kind === "mask" ? "[redacted]" : fold(all[i].text);
    return "";
  };

  all.forEach((piece, index) => {
    if (piece.kind === "mask") return;
    if (piece.kind === "num") {
      if (/\p{L}/u.test(piece.text) ? !(/^\d{1,3}(?:st|nd|rd|th)$/iu.test(piece.text) || NUM_PART_OK.slice(2).some((ok) => ok.test(piece.text))) : !isSafeNumberRun(piece.text)) {
        bad.add(piece.text);
      }
      return;
    }
    const raw = piece.text;
    const head = raw.split(/['’\-./_·]/u)[0];
    const capitalised = /^[\p{Lu}\p{Lt}]/u.test(head);
    const allCaps = capitalised && raw.length > 1 && raw === raw.toUpperCase() && /\p{Lu}/u.test(raw);
    const core = raw.replace(/^(?:ca|wo|sha)n['’]t$/iu, "$1").replace(/n['’]t$/iu, "").replace(/['’](?:s|re|ve|ll|d|m|t)$/iu, "");
    const pieceWords = fold(core).split(/['\-./_·]/u).filter(Boolean);

    if (!capitalised) {
      if (!lowercaseRunIsKnown(raw, env) || pieceWords.some((word) => EXTRA_NAMES.has(word))) {
        bad.add(raw);
      } else if ((index === 0 || isSentenceStart(text, piece.start) || CONJUNCTIONS.has(prevWord(index))) &&
        !isCoreWord(fold(raw), env) && !isCoreWord(fold(raw).replace(/['\-./_·]/gu, ""), env) && !pieceWords.every((word) => isCoreWord(word, env) || CONTRACTION_TAIL.test(word)) &&
        !isVerbWithClitics(fold(raw))) {
        bad.add(raw);
      }
      return;
    }
    // Capitalised or all caps. Hyphen and apostrophe forms are checked part by part.
    for (const word of pieceWords) {
      const sentenceStart = index === 0 || isSentenceStart(text, piece.start);
      const before = prevWord(index);
      const after = nextWord(index);
      const isHomonym = HOMONYM_NAMES.has(word);
      const isMonth = env.months.has(word);
      const isPlace = env.placeWords.has(word);
      if (word === "x" && /^(?:an|with|a)$/u.test(before)) continue;
      if (word.length === 1 && !SINGLE_LETTERS.has(word)) { bad.add(raw); continue; }
      if (GIVEN_NAMES.has(word) && !isPlace && !isMonth) { bad.add(raw); continue; }
      if (EXTRA_NAMES.has(word)) { bad.add(raw); continue; }
      if (isMonth) {
        const nextNumber = all[index + 1]?.kind === "num" && /^\d{1,4}$/u.test(all[index + 1].text.replace(/[,.]$/u, ""));
        const prevNumber = index > 0 && all[index - 1].kind === "num" && /^\d{1,2}(?:st|nd|rd|th)?$/iu.test(all[index - 1].text);
        if (!(nextNumber || prevNumber || DATE_PREPS.has(before))) bad.add(raw);
        continue;
      }
      if (isPlace) {
        const contextual = PLACE_PREPS.has(before) || PLACE_NEXT.has(after);
        if (!contextual && !ALWAYS_PLACES.has(word)) bad.add(raw);
        continue;
      }
      if (isHomonym) { bad.add(raw); continue; }
      if (env.safeCapitalised.has(word)) continue;
      if (allCaps && isCoreWord(word, env)) continue;
      if (sentenceStart && isCoreWord(word, env)) continue;
      if (word === "i" || word === "a") continue;
      bad.add(raw);
    }
  });

  // Digit groups side by side ("317 555 0199", "(317) 555-0199") are a phone number or an id, not a count.
  for (const match of text.matchAll(/\d+(?:[ \-.)(]{1,2}\d+)+/gu)) {
    if (DATE_SHAPE.test(match[0]) || /^\d{1,2}[:.]\d{2}/u.test(match[0])) continue;
    if ((match[0].match(/\d/gu)?.length ?? 0) >= 7) bad.add(match[0]);
  }
  const lower = fold(text);
  const lowerAccented = text.normalize("NFC").toLowerCase();
  // Nickname cues: the word after "aka", "known as", "le dicen" and so on, in any case, is held.
  const NICK_CUE = /(?:^|[^\p{L}])(?:aka|a\.k\.a\.?|alias|nicknamed|nickname(?: is)?|street name(?: is)?|goes by|go by|known as|known by|(?:call|calls|called|calling) (?:him|her|them)|(?:know|knows|knew) (?:him|her|them) as|(?:le|les|lo|la|los|las) (?:dicen|llaman|conocen)(?: como)?|dicen|llaman|conocen como|apodo(?: es)?|apodad[oa]|se llama|me llamo|my name is|his name is|her name is|name is|name was)(?:[ \t,]+(?:el|la|lil|li'l|big|little|el|don|dona))?[ \t,]+([\p{L}][\p{L}'’-]*)/gu;
  for (const match of lowerAccented.matchAll(NICK_CUE)) {
    if (!NICK_SAFE.has(fold(match[1]))) bad.add(match[1]);
  }
  // A role or nickname word, then el or la, then a word: "mi compa el chato", "mi amigo el pelon".
  const ROLE_ARTICLE = /(?:^|[^\p{L}])(?:compa|compadre|comadre|carnal|cuate|vato|amigo|amiga|primo|prima|hermano|hermana|vecino|vecina|tio|tia|jefe|jefa|novio|novia|esposo|esposa|friend|buddy|cousin|brother|sister|neighbor|neighbour|ex|boss)(?:[ \t,]+(?:de [\p{L}]+|[\p{L}]+))?[ \t]+(?:el|la)[ \t]+([\p{L}][\p{L}'’-]*)/gu;
  for (const match of lower.matchAll(ROLE_ARTICLE)) {
    if (!ROLE_ARTICLE_SAFE.has(match[1])) bad.add(match[1]);
  }
  const ARTICLE_NICK = /(?:^|[^\p{L}])(?:el|la|lo|ese|esa)[ \t]+([\p{L}]+)/gu;
  for (const match of lower.matchAll(ARTICLE_NICK)) {
    if (NICKNAME_AFTER_ARTICLE.has(match[1])) bad.add(match[1]);
  }
  // "corner of 38th and meridian": an intersection is an address in any case.
  if (/(?:^|[^\p{L}])(?:corner|intersection|esquina)[ \t]+(?:of|de|del)[ \t]/u.test(lower)) bad.add("corner of");
  // Streets in lowercase: "maple street", "elm st", "keystone ave", "oak lane".
  const wordsOnly = [...lower.matchAll(/[\p{L}\p{N}]+(?:[.'’][\p{L}\p{N}]+)*\.?/gu)].map((m) => m[0].replace(/\.$/u, ""));
  wordsOnly.forEach((word, i) => {
    const prev = wordsOnly[i - 1];
    if (!prev || STREET_STOP.has(prev)) return;
    if (STREET_STRICT.has(word) || (STREET_AMBIGUOUS.has(word) && (STREET_NAMES.has(prev) || /^\d+(?:st|nd|rd|th)?$/u.test(prev)))) {
      if (!/^\d/u.test(prev) || STREET_STRICT.has(word)) bad.add(`${prev} ${word}`);
    }
  });
  return [...bad];
}
