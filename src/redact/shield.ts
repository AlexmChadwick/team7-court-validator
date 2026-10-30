/** Swap public phrases for plain words the redactor leaves alone, then put them back. */
const MARK = "listed public reference";

const WORD_CHAR = /[\dA-Za-z]/;

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && WORD_CHAR.test(char);
}

function replacePhrase(text: string, phrase: string, token: string): string {
  if (phrase.length > 3) return text.split(phrase).join(token);
  // Same result as /(?<![\dA-Za-z])phrase(?![\dA-Za-z])/g, without lookbehind (Safari before 16.4 lacks it).
  let out = "";
  let from = 0;
  let at = text.indexOf(phrase, from);
  while (at !== -1) {
    const end = at + phrase.length;
    if (!isWordChar(text[at - 1]) && !isWordChar(text[end])) {
      out += text.slice(from, at) + token;
      from = end;
      at = text.indexOf(phrase, end);
    } else {
      at = text.indexOf(phrase, at + 1);
    }
  }
  return out + text.slice(from);
}

export function shieldPhrases(text: string, phrases: readonly string[]): {
  shielded: string;
  restore: (value: string) => string;
} {
  const ordered = [...phrases].filter((phrase) => phrase.length > 1).sort((a, b) => b.length - a.length);
  const pairs: { token: string; phrase: string }[] = [];
  let shielded = text;
  ordered.forEach((phrase, index) => {
    const token = `${MARK} ${index}`;
    const next = replacePhrase(shielded, phrase, token);
    if (next === shielded) return;
    pairs.push({ token, phrase });
    shielded = next;
  });
  return {
    shielded,
    restore: (value: string) => pairs.reduce((current, pair) => current.split(pair.token).join(pair.phrase), value),
  };
}
