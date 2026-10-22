/** Swap public phrases for plain words the redactor leaves alone, then put them back. */
const MARK = "listed public reference";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replacePhrase(text: string, phrase: string, token: string): string {
  if (phrase.length > 3) return text.split(phrase).join(token);
  const pattern = new RegExp(`(?<![\\dA-Za-z])${escapeRegExp(phrase)}(?![\\dA-Za-z])`, "g");
  return text.replace(pattern, token);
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
