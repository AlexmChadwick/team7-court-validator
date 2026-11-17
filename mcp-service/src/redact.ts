import { redactText } from "../../src/redact/client";
import type { FormAnswers } from "../../src/form/answers";
import { SafeToolError } from "./errors";

const TOKEN = "[REDACTED]";
const MAX_DEPTH = 8;
// The shared redactor's email patterns (src/redact/personal-details.ts) are quadratic on long runs
// such as "a.a.a." or "1-1-1-", and it runs on the event loop. At 5,000 characters the worst field
// took about 170 ms here and about 2 s on the slower VPS, so the field cap is 3,000 (about 4x
// cheaper at the worst case). The whole request is also capped to bound combined field cost.
export const MAX_FIELD_CHARS = 3000;
export const MAX_TOTAL_CHARS = 6000;
// Zero-based digit value of any Unicode decimal digit. Digit blocks come in runs of ten
// starting at a zero, so the offset inside a contiguous run of \p{Nd} is the value.
const DIGIT = /\p{Nd}/u;

function asciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (ch) => {
    let start = ch.codePointAt(0)!;
    const at = start;
    while (DIGIT.test(String.fromCodePoint(start - 1)) && at - start < 9) start -= 1;
    return String((at - start) % 10);
  });
}

/**
 * Folds look-alike forms (fullwidth, Arabic-Indic and other script digits, fullwidth @) to plain
 * ASCII and drops invisible format characters (zero-width joiners, soft hyphens, bidi marks), so
 * the redactor sees what a reader sees.
 */
export function normalizeForRedaction(text: string): string {
  return asciiDigits(text.normalize("NFKC").replace(/\p{Cf}/gu, ""));
}

// Backstops for shapes the shared redactor does not cover. They only ever add redactions.
// An unbounded "[A-Za-z0-9._%+-]+" at the front is quadratic on long runs such as "a.a.a.": the
// engine retries from every start and rescans the whole run. Real local parts are at most 64
// characters, so the run is capped at 128 (a longer one still has its last 128 redacted), and a
// cheap linear marker test skips the pattern when no "(at)" or "[at]" is present.
const AT_MARKER = /[[(][ \t]*at[ \t]*[\])]/i;
const BACKSTOPS: { marker?: RegExp; pattern: RegExp }[] = [
  // "name [at] host [dot] org", "name (at) host (dot) org"
  {
    marker: AT_MARKER,
    pattern:
      /[A-Za-z0-9._%+-]{1,128}[ \t]*[[(][ \t]*at[ \t]*[\])][ \t]*[A-Za-z0-9-]+(?:[ \t]*(?:[[(][ \t]*dot[ \t]*[\])]|\.)[ \t]*[A-Za-z0-9-]+)+/gi,
  },
  // A run of nine or more digits with no separators: phone, SSN, account or card number.
  { pattern: /\b\d{9,}\b/g },
];

function backstop(text: string): string {
  return BACKSTOPS.reduce(
    (value, { marker, pattern }) => (marker && !marker.test(value) ? value : value.replace(pattern, TOKEN)),
    text,
  );
}

/**
 * Runs a single string through normalization, the project's redactor, and the backstops.
 * Any failure rejects: unredacted text is never passed on.
 */
export async function redactString(text: string): Promise<string> {
  if (!text || typeof text !== "string") return text;
  const folded = backstop(normalizeForRedaction(text));
  const result = await redactText(folded);
  return backstop(result.text);
}

function assertWithinLimits(value: unknown, totals = { chars: 0 }, depth = 0): void {
  if (typeof value === "string") {
    if (value.length > MAX_FIELD_CHARS) {
      throw new SafeToolError(`A text field is too long. Keep each answer under ${MAX_FIELD_CHARS} characters.`);
    }
    totals.chars += value.length;
    if (totals.chars > MAX_TOTAL_CHARS) {
      throw new SafeToolError(`There is too much text in total. Keep all answers under ${MAX_TOTAL_CHARS} characters.`);
    }
    return;
  }
  if (value === null || typeof value !== "object") return;
  if (depth >= MAX_DEPTH) throw new SafeToolError("Input is nested too deeply.");
  for (const item of Array.isArray(value) ? value : Object.values(value)) {
    assertWithinLimits(item, totals, depth + 1);
  }
}

/**
 * Redacts every string anywhere in a value. Walking the whole structure, instead of a list of
 * known fields, means a field added to the form later is covered without anyone remembering to.
 */
export async function redactDeep<T>(value: T): Promise<T> {
  assertWithinLimits(value);
  return walk(value, 0);
}

async function walk<T>(value: T, depth: number): Promise<T> {
  if (typeof value === "string") return (await redactString(value)) as T;
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) throw new SafeToolError("Input is nested too deeply.");
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) out.push(await walk(item, depth + 1));
    return out as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) out[key] = await walk(item, depth + 1);
  return out as T;
}

/**
 * Runs all free text in petition answers through redaction before rule evaluation.
 */
export async function redactAnswers(answers: FormAnswers): Promise<FormAnswers> {
  return redactDeep(answers);
}
