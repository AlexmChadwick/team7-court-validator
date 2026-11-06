// Labeled names, self-introductions, and written dates of birth, typed in any case.
// The on-device redactor looks for capitalized names, so "Respondent: john smith" or "I am called jane doe"
// can slip through. This mirrors redact_identity in review-service/chat.py, which runs again on the server
// and refuses the request if anything is left. It catches the clear labeled cases; it cannot promise that
// every name or date of birth is found.

// Words that end a lowercase name: "Respondent: john smith He hit me" keeps "He hit me".
const NAME_END = new Set(
  (
    "i a an the he she they we you it him her them me us my his their our your this that these those here there " +
    "then when where why what which who whom whose how and but or nor so for if as at by in on of to up out off " +
    "with from into onto over under about after before between through during both either neither some any no " +
    "every all each not very also just only now well still never always yes ok okay sure hello hi please thank " +
    "thanks is are was were be been being have has had do does did will would shall should can could might must " +
    "want need ask tell said says say told see saw go went get got make made know knew think thought " +
    "hit hits punched pushed slapped kicked grabbed choked threatened followed yelled screamed broke stole took " +
    "left keeps kept lives lived works called calls texted texts sent showed hurt hurts attacked stalked stalks " +
    "harassed harasses abused abuses came comes mentioned listed spelled written unknown withheld redacted " +
    "private confidential born age aged dob years lease county court courts indiana petition petitioner " +
    "respondent order judge clerk police officer mom mother dad father son daughter child kid kids baby boy " +
    "girl man woman friend neighbor partner spouse husband wife boyfriend girlfriend ex home house work job " +
    "school car phone support custody care statement statements information info details section address " +
    "advocate advocates services visitation protection case hearing form see attached none same bus train taxi cab " +
    "uber lyft bike foot anytime back later tomorrow tonight today again sometime whenever instead maybe"
  ).split(" "),
);

const WORD = "[\\p{L}](?:\\.|[\\p{L}\\p{N}'\\u2019-]*)";
const LOOSE_NAME = `(${WORD}(?:[ \\t]+${WORD}){0,3})`;
const LABEL = "(?:petitioner|respondent|witness|victim|abuser|child|minor|plaintiff|defendant)";
const NAME_KIND = "(?:(?:full|legal|first|last|middle|real|maiden)\\s+)?name";
// "name: jo", "name \u2014 jo", "name - jo"; not "name-calling"
const NAME_SEP = "(?:[:=\\u2013\\u2014]|-(?![\\p{L}\\p{N}_]))";

const NAME_PATTERNS: RegExp[] = [
  // "Respondent: john smith", "witness 2 = bob"; a hyphen counts only with a space beside it ("child-care" stays)
  new RegExp(
    `\\b(${LABEL}(?:\\s+practice)?(?:\\s+(?:#\\s*)?\\d{1,2})?` +
      `(?:[ \\t]*(?:#[ \\t]*)?(?:[:=#\\u2013\\u2014]|\\(\\s*name\\s*\\)(?:[ \\t]*:)?)\\s*|[ \\t]+-\\s*|-[ \\t]+))(?!name\\b)${LOOSE_NAME}`,
    "giu",
  ),
  // "respondent name: john smith", "his name is john", "Name: jane"
  new RegExp(
    `\\b((?:(?:${LABEL}|my|his|her|their|the)(?:['\\u2019]s)?\\s+${NAME_KIND}(?:\\s+is|\\s+was|['\\u2019]s)?(?:[ \\t]*${NAME_SEP})?|${NAME_KIND}[ \\t]*${NAME_SEP})\\s*)${LOOSE_NAME}`,
    "giu",
  ),
  // "I am called jane doe", "i'm named jo", "I go by jj", "me llamo ana"
  new RegExp(
    `\\b((?:i\\s+am|i['\\u2019]m|im)\\s+(?:called|named)\\s+|i\\s+go\\s+by\\s+|me\\s+llamo\\s+|mi\\s+nombre\\s+es\\s+|i\\s+identify\\s+myself\\s+as\\s+|you\\s+can\\s+call\\s+me\\s+|named\\s+)${LOOSE_NAME}`,
    "giu",
  ),
  // a label ending its line, alone or after a field ("Incident 1: Respondent"), with the name on the next line.
  // Not after other words: "...told the respondent\ndrove off" is a wrapped sentence.
  new RegExp(`^((?:[^\\n:]{0,40}:){0,3}[ \\t]*${LABEL}(?:[ \\t]+(?:#[ \\t]*)?\\d{1,2})?[ \\t]*(?::[ \\t]*)?\\n[ \\t]*)${LOOSE_NAME}`, "gimu"),
];

const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DAY = "\\d{1,2}(?:st|nd|rd|th)?";
const DOB_DATE =
  `(?:${MONTH}\\s+(?:the\\s+)?${DAY}(?:\\s*,\\s*|\\s+)(?:of\\s+)?(?:\\d{4}|'\\d{2})|` +
  `(?:the\\s+)?${DAY}\\s+(?:of\\s+)?${MONTH}(?:\\s*,?\\s*(?:\\d{4}|'\\d{2}))?|` +
  `${MONTH}\\s+(?:the\\s+)?${DAY}|${MONTH}\\s*,?\\s+\\d{4}|` +
  "\\d{1,2}\\s*[/.-]\\s*\\d{1,2}\\s*[/.-]\\s*\\d{2,4}|\\d{4}\\s*[/.-]\\s*\\d{1,2}\\s*[/.-]\\s*\\d{1,2}|\\d{4})";
const DOB = new RegExp(
  `\\b((?:date[\\s-]+of[\\s-]+birth|birth[\\s-]*date|birthday|d\\s*(?:\\.\\s*)?o\\s*(?:\\.\\s*)?b\\b\\.?|born)(?:\\s*(?:is|was|:|#|-|=)\\s*|\\s+)(?:(?:on|in)\\s+)?)${DOB_DATE}(?![\\w/.-]*\\d)`,
  "giu",
);

function nameWords(found: string): string[] {
  const kept: string[] = [];
  for (const w of found.split(/\s+/).slice(0, 3)) {
    const bare = w.replace(/[.'’-]+$/u, "");
    // "that's", "it'll", "don't" end a name like "that", "it", "do"; "o'brien" does not
    const stem = bare.replace(/(?:['’](?:s|re|m|ll|d|ve)|n['’]t)$/iu, "");
    if (!bare || NAME_END.has(bare.toLowerCase()) || NAME_END.has(stem.toLowerCase())) break;
    kept.push(w);
  }
  return kept;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replaces labeled names, self-introductions, and dates of birth with [REDACTED], the token the on-device pass uses. */
export function redactIdentity(text: string, names: Set<string> = new Set()): string {
  let out = text.replace(DOB, (_m, lead: string) => `${lead}[REDACTED]`);
  for (const rx of NAME_PATTERNS) {
    out = out.replace(rx, (m: string, lead: string, found: string) => {
      const kept = nameWords(found);
      if (kept.length === 0) return m;
      let end = 0;
      for (const w of kept) {
        end = found.indexOf(w, end) + w.length;
        names.add(w.replace(/[.'’-]+$/u, ""));
      }
      return `${lead}[REDACTED]${found.slice(end)}`;
    });
  }
  return out;
}

/** Labeled names and dates of birth, plus every later mention of a labeled name, across a whole history. */
export function redactIdentityAll(texts: string[]): string[] {
  const names = new Set<string>();
  const first = texts.map((t) => redactIdentity(t, names));
  const words = [...names].filter((n) => n.length >= 2 && !NAME_END.has(n.toLowerCase()));
  if (words.length === 0) return first;
  const rx = new RegExp(`(^|[^\\p{L}\\p{N}_])(?:${words.sort((a, b) => b.length - a.length).map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}_])`, "giu");
  return first.map((t) => t.replace(rx, (_m, pre: string) => `${pre}[REDACTED]`).replace(/\[REDACTED\](?:\s+\[REDACTED\])+/g, "[REDACTED]"));
}

export function hasIdentityDetails(text: string): boolean {
  return redactIdentity(text) !== text;
}
