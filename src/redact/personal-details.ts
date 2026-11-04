const TOKEN = "[REDACTED]";

// Deterministic backstop around Rampart. Spaces and line breaks are accepted because PDF
// extraction and OCR often insert them inside a personal value.
//
// Patterns that look for names never use the i flag: with it, [A-Z] also matches lowercase
// words, so "he called the police" or "his name is on the lease" would lose the narrative the
// AI review needs. Labels are made case-insensitive one letter at a time instead.

/** "case" -> "[Cc][Aa][Ss][Ee]" so only the label ignores case. */
function anyCase(word: string): string {
  return Array.from(word)
    .map((c) => (/[a-z]/i.test(c) ? `[${c.toUpperCase()}${c.toLowerCase()}]` : c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
}

/** "street" -> "(?:Street|STREET)": the capitalized or all-caps form only. */
function titleOrUpper(word: string): string {
  return `(?:${word[0]?.toUpperCase()}${word.slice(1)}|${word.toUpperCase()})`;
}

// Capitalized words that follow "named" or "called" in a petition but are not a person's name.
const NOT_A_NAME =
  "(?!(?:I|A|An|The|He|She|They|We|You|It|Him|Her|Them|Me|Us|My|His|Their|Our|Your|Then|When|And|But|" +
  "Mom|Mother|Dad|Father|Grandma|Grandpa|Grandmother|Grandfather|Police|Officer|Sheriff|CPS|DCS|" +
  "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|" +
  "August|September|October|November|December)\\b)";
const NAME_WORD = `${NOT_A_NAME}[A-Z][A-Za-z'’-]+`;
const NAME = `${NAME_WORD}(?:[ \\t]+${NAME_WORD}){0,3}\\b`;

// Lowercase words that are narrative, not a name or street name, after a label or house number.
const COMMON =
  "(?!(?:the|a|an|my|his|her|their|our|your|he|she|they|we|you|it|him|them|me|us|to|on|in|at|of|by|up|down|" +
  "from|into|onto|over|near|off|out|and|or|but|not|also|still|on|times|minutes|hours|seconds|days|weeks|" +
  "months|years|miles|feet|yards|blocks|people|mentioned|listed|spelled|written)\\b)";

const STREET_SUFFIXES = [
  "street", "st", "avenue", "ave", "road", "rd", "drive", "dr", "lane", "ln", "boulevard", "blvd",
  "court", "ct", "way", "place", "pl", "parkway", "pkwy", "circle", "cir", "terrace", "ter",
];
// Lowercase street words that also show up in plain narrative ("drove me to court") are left out.
const LOWER_STREET_SUFFIXES = ["street", "st", "avenue", "ave", "road", "rd", "lane", "ln", "boulevard", "blvd", "parkway", "pkwy"];
const NOT_A_STREET_WORD = "(?!(?:County|Superior|Circuit|Juvenile|Supreme|City|Town)\\b)";

const PATTERNS: RegExp[] = [
  // Email, written normally.
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g,
  // Email with OCR spaces. The common ending keeps "he was @ home. Then" out.
  /[A-Za-z0-9_%+-]+(?:\s*\.\s*[A-Za-z0-9_%+-]+)*\s*@\s*[A-Za-z0-9-]+(?:\s*\.\s*[A-Za-z0-9-]+)*\s*\.\s*(?:com|net|org|edu|gov|us|info|biz|io|co|me)\b/gi,
  // SSN.
  /\b\d\s*[-.]?\s*\d\s*[-.]?\s*\d\s*[-.]?\s*[- ]\s*\d\s*[-.]?\s*\d\s*[-.]?\s*[- ]\s*\d\s*[-.]?\s*\d\s*[-.]?\s*\d\s*[-.]?\s*\d\b/g,
  // Phone.
  /(?:\+\s*1[\s().-]*)?\(?\s*\d\s*\d\s*\d\s*\)?[\s().-]+\d\s*\d\s*\d[\s.-]+\d\s*\d\s*\d\s*\d\b/g,
  // Indiana case number such as 49D01-2401-PO-000123.
  /\b\d\s*\d\s*[A-Za-z]\s*\d\s*\d\s*[-–—\s]+\d\s*\d\s*\d\s*\d\s*[-–—\s]+[A-Za-z]\s*[A-Za-z]\s*[-–—\s]+(?:\d\s*){1,6}\b/gi,
  // A labeled case number. The value must start with a digit, so "the case was dismissed" stays.
  new RegExp(
    `\\b(?:${anyCase("case")}|${anyCase("cause")}|${anyCase("docket")})\\s*(?:${anyCase("number")}|${anyCase("no")}\\.?|#|:)\\s*[:#-]?\\s*` +
      `\\d[A-Za-z0-9]*(?:\\s*[./-]\\s*[A-Za-z0-9]+|\\s+(?:\\d[A-Za-z0-9]*|[A-Z]{1,3}\\b))*`,
    "g",
  ),
  /\b(?:date\s+of\s+birth|d\s*\.?\s*o\s*\.?\s*b\s*\.?|birth\s*date|born)\s*[:#-]?\s*(?:\d{1,2}\s*[/-]\s*\d{1,2}\s*[/-]\s*\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{2,4})\b/gi,
  /\bP\s*\.?\s*O\s*\.?\s+Box\s+\d+\b/gi,
  // Street address with capitalized or numbered street words: "123 North\nMaple Street", "40 W 5th St".
  new RegExp(
    `\\b\\d{1,6}(?:\\s+[NSEW]\\.?)?(?:\\s+${NOT_A_STREET_WORD}(?:[A-Z][A-Za-z'-]*|\\d+(?:st|nd|rd|th)))(?:\\s+${NOT_A_STREET_WORD}(?:[A-Z][A-Za-z'-]*|\\d+(?:st|nd|rd|th))){0,3}` +
      `\\s+(?:${STREET_SUFFIXES.map(titleOrUpper).join("|")})\\b\\.?`,
    "g",
  ),
  // Street address typed in lowercase: "1234 maple st". Needs a house number of two or more digits.
  new RegExp(
    `\\b\\d{2,6}\\s+(?:[nsew]\\.?\\s+)?(?:${COMMON}[a-z][a-z'-]*\\s+){1,2}(?:${LOWER_STREET_SUFFIXES.map(anyCase).join("|")})\\b\\.?`,
    "g",
  ),
  // "my name is Jane Q Public", "her name: Ana".
  new RegExp(
    `\\b(?:${anyCase("my")}|${anyCase("his")}|${anyCase("her")}|${anyCase("their")})\\s+(?:${anyCase("full")}\\s+)?${anyCase("name")}` +
      `(?:\\s+${anyCase("is")}|'s|’s)?\\s*[:#-]?\\s*${NAME}`,
    "g",
  ),
  // "my name is jane doe" typed in lowercase. Only for the person's own name, where the label is clear.
  new RegExp(
    `\\b${anyCase("my")}\\s+(?:${anyCase("full")}\\s+)?${anyCase("name")}(?:\\s+${anyCase("is")}|'s|’s)\\s*[:#-]?\\s*` +
      `${COMMON}[a-z][a-z'’-]+(?:[ \\t]+${COMMON}[a-z][a-z'’-]+)?\\b`,
    "g",
  ),
  // "a man named Bo Placeholder", "I'm called Ana".
  new RegExp(`\\b(?:[Nn]amed|[Cc]alled|I\\s+am\\s+called|I'm\\s+called)\\s+${NAME}`, "g"),
];

export function scrubPersonalDetails(text: string): string {
  return PATTERNS.reduce((value, pattern) => value.replace(pattern, TOKEN), text);
}

export function containsPersonalDetails(text: string): boolean {
  return scrubPersonalDetails(text) !== text;
}
