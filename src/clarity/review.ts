import { scrubPersonalDetails } from "../redact/personal-details";
import { redactIdentityAll } from "../redact/identity";

export const AI_CATEGORIES = [
  "when",
  "where",
  "what",
  "witness",
  "vague",
  "inconsistency",
  "boxes-mismatch",
] as const;

export type AiCategory = (typeof AI_CATEGORIES)[number];

export type AiSeverity = "likely-issue" | "worth-checking";

export type AiSource = "PO-0102" | "e-filing tutorial" | "clarity";

export interface ClaritySuggestion {
  issue: string;
  why: string;
  questionToAskYourself: string;
  /** "likely-issue" when the instructions plainly ask for something missing. */
  severity: AiSeverity;
  /** 1-based incident number, or 0 for the whole draft. */
  incident: number;
  category: AiCategory;
  source: AiSource;
}

export interface ClarityOk {
  status: "ok";
  model: string;
  suggestions: ClaritySuggestion[];
  disclaimer: string;
}

export const SERVICE_UNAVAILABLE_REASONS = [
  "rate_limited",
  "daily_cap",
  "busy",
  "timeout",
  "error",
  "not_configured",
] as const;

export type ServiceUnavailableReason = (typeof SERVICE_UNAVAILABLE_REASONS)[number];

export type ClarityUnavailableReason =
  | ServiceUnavailableReason
  | "too_large"
  | "not_found"
  | "missing_text"
  | "too_short"
  | "bad_origin"
  | "content_type_must_be_json"
  | "method_not_allowed"
  | "malformed";

export interface ClarityUnavailable {
  status: "unavailable";
  reason: ClarityUnavailableReason;
  retryAfterSeconds: number | null;
  maxChars: number | null;
}

export type ClarityReviewResult = ClarityOk | ClarityUnavailable;

export const CLARITY_UNAVAILABLE = "Clarity review unavailable; rule checks above are complete.";

export const CLARITY_NOTICE =
  "The AI review runs automatically. Only a redacted copy of your answers goes to the AI reviewer. It is not legal advice.";

export const CLARITY_TIMEOUT_MS = 90_000;

const MAX_SUGGESTIONS = 8;
const MAX_FIELD_CHARS = 500;

const KNOWN_REASONS = new Set<string>([
  ...SERVICE_UNAVAILABLE_REASONS,
  "too_large",
  "not_found",
  "missing_text",
  "too_short",
  "bad_origin",
  "content_type_must_be_json",
  "method_not_allowed",
]);

type JsonRecord = Record<string, unknown>;

/** The posted body is only the already redacted narrative. */
export function clarityRequestBody(redactedText: string): { text: string } {
  // lowercase labeled names and written dates of birth the on-device pass can miss; the server checks again
  return { text: scrubPersonalDetails(redactIdentityAll([redactedText])[0]) };
}

export function clarityRetryNote(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const whole = Math.ceil(seconds);
  if (whole < 60) {
    return `You can try this review again in ${whole} ${whole === 1 ? "second" : "seconds"}.`;
  }
  const minutes = Math.ceil(whole / 60);
  if (minutes < 120) {
    return `You can try this review again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
  }
  const hours = Math.ceil(minutes / 60);
  return `You can try this review again in ${hours} ${hours === 1 ? "hour" : "hours"}.`;
}

function isKnownReason(value: string): value is ClarityUnavailableReason {
  return KNOWN_REASONS.has(value);
}

function unavailable(
  reason: ClarityUnavailableReason,
  retryAfterSeconds: number | null = null,
  maxChars: number | null = null,
): ClarityUnavailable {
  return { status: "unavailable", reason, retryAfterSeconds, maxChars };
}

function plainField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > MAX_FIELD_CHARS) return null;
  return text;
}

function parseSuggestion(item: unknown): ClaritySuggestion | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const row = item as JsonRecord;
  const issue = plainField(row.issue);
  const why = plainField(row.why);
  const questionToAskYourself = plainField(row.question_to_ask_yourself);
  if (!issue || !why || !questionToAskYourself) return null;
  const severity: AiSeverity = row.severity === "likely-issue" ? "likely-issue" : "worth-checking";
  const incident =
    typeof row.incident === "number" && Number.isInteger(row.incident) && row.incident >= 0 && row.incident <= 20
      ? row.incident
      : 0;
  const category = (AI_CATEGORIES as readonly unknown[]).includes(row.category)
    ? (row.category as AiCategory)
    : "vague";
  const source: AiSource =
    row.source === "PO-0102" || row.source === "e-filing tutorial" ? row.source : "clarity";
  return { issue, why, questionToAskYourself, severity, incident, category, source };
}

function parseOk(body: JsonRecord): ClarityOk | null {
  if (body.status !== "ok") return null;
  const disclaimer = plainField(body.disclaimer);
  if (!disclaimer || !Array.isArray(body.suggestions)) return null;
  const suggestions: ClaritySuggestion[] = [];
  for (const item of body.suggestions) {
    const suggestion = parseSuggestion(item);
    if (!suggestion) continue;
    suggestions.push(suggestion);
    if (suggestions.length === MAX_SUGGESTIONS) break;
  }
  return {
    status: "ok",
    model: typeof body.model === "string" ? body.model : "",
    suggestions,
    disclaimer,
  };
}

function reasonFromStatus(status: number): ClarityUnavailableReason {
  switch (status) {
    case 429:
      return "rate_limited";
    case 413:
      return "too_large";
    case 404:
      return "not_found";
    case 405:
      return "method_not_allowed";
    case 403:
      return "bad_origin";
    case 415:
      return "content_type_must_be_json";
    case 400:
      return "missing_text";
    case 503:
      return "error";
    default:
      return "malformed";
  }
}

function classifyUnavailable(status: number, body: JsonRecord | null): ClarityUnavailableReason {
  const reason = body && typeof body.reason === "string" ? body.reason : "";
  if (isKnownReason(reason)) return reason;
  return reasonFromStatus(status);
}

function readMaxChars(body: JsonRecord | null): number | null {
  if (!body || typeof body.max_chars !== "number" || !Number.isFinite(body.max_chars)) return null;
  return body.max_chars;
}

function parseRetryAfterHeader(value: string | null, nowMs: number): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.round((date - nowMs) / 1000));
}

function readRetryAfter(response: Response, body: JsonRecord | null, nowMs: number): number | null {
  const fromHeader = parseRetryAfterHeader(response.headers.get("Retry-After"), nowMs);
  if (fromHeader !== null) return fromHeader;
  if (!body || typeof body.retry_after_s !== "number" || !Number.isFinite(body.retry_after_s)) {
    return null;
  }
  if (body.retry_after_s < 0) return null;
  return Math.round(body.retry_after_s);
}

async function readJson(response: Response): Promise<JsonRecord | null> {
  const text = await response.text();
  try {
    const value = JSON.parse(text) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as JsonRecord;
  } catch {
    return null;
  }
}

/** A JSON body that names a reason is the service refusing on purpose, so it is never retried. */
async function hasNamedReason(response: Response): Promise<boolean> {
  const body = await readJson(response);
  return typeof body?.reason === "string" && body.reason !== "";
}

async function readClarityResponse(response: Response, nowMs: number): Promise<ClarityReviewResult> {
  const body = await readJson(response);
  const retryAfterSeconds = readRetryAfter(response, body, nowMs);
  if (response.status === 404) return unavailable("not_found", retryAfterSeconds);
  if (response.ok && body?.status === "ok") {
    const parsed = parseOk(body);
    return parsed ?? unavailable("malformed", retryAfterSeconds);
  }
  const reason = classifyUnavailable(response.status, body);
  return unavailable(reason, retryAfterSeconds, reason === "too_large" ? readMaxChars(body) : null);
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export interface ClarityRequestOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => number;
  /** Remember the answer for this exact text. Tests leave this off. */
  cache?: boolean;
  signal?: AbortSignal;
  /** Wait before the one retry of a dropped connection or a gateway error. Tests set 0. */
  retryDelayMs?: number;
}

export const CLARITY_RETRY_DELAY_MS = 1500;

/** A 502, 503 or 504 with no wait time and no named reason (checked by the caller) looks like a hiccup between us and the service. */
function isGatewayHiccup(status: number, result: ClarityReviewResult): boolean {
  return (
    [502, 503, 504].includes(status) &&
    result.status === "unavailable" &&
    result.retryAfterSeconds === null &&
    (result.reason === "error" || result.reason === "malformed")
  );
}

/** Resolves after ms, or rejects with an AbortError as soon as the signal fires. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("aborted", "AbortError"));
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

const clarityCache = new Map<string, ClarityReviewResult>();
/**
 * The finished result a results page showed, keyed by the petition it was for. Leaving for another page and coming
 * back to the same petition shows it at once instead of waiting and asking again. Cleared with the cache above.
 */
export const reviewStateCache = new Map<string, unknown>();
let cacheGeneration = 0;
const activeRequests = new Set<AbortController>();

/** Drops cached reviews and cancels active browser requests when the petition is cleared or replaced. */
export function clearClarityCache(): void {
  clarityCache.clear();
  reviewStateCache.clear();
  cacheGeneration += 1;
  for (const controller of activeRequests) controller.abort();
}

const TRANSIENT_REASONS: ReadonlySet<ClarityUnavailableReason> = new Set(SERVICE_UNAVAILABLE_REASONS);

/** A busy, rate-limited or offline answer is not kept, so coming back later really tries again. */
function remember(text: string, result: ClarityReviewResult): void {
  if (result.status === "unavailable" && TRANSIENT_REASONS.has(result.reason)) return;
  clarityCache.set(text, result);
}

/**
 * Posts only the string it is given. Callers must pass Rampart-redacted text.
 * Anything other than HTTP 200 with status "ok" becomes unavailable.
 */
export async function requestClarityReview(
  redactedText: string,
  options: ClarityRequestOptions = {},
): Promise<ClarityReviewResult> {
  const { signal } = options;
  if (signal?.aborted) return unavailable("error");
  const generation = cacheGeneration;
  if (options.cache) {
    const cached = clarityCache.get(redactedText);
    if (cached) return cached;
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? CLARITY_TIMEOUT_MS;
  const now = options.now ?? Date.now;
  const controller = new AbortController();
  activeRequests.add(controller);
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Each attempt gets the full budget, and the timer is off during the pause between them.
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(cancel, timeoutMs);
  };
  const disarm = () => clearTimeout(timer);
  try {
    // Built once, so a throw while building it is not retried and every attempt sends the same bytes.
    const body = JSON.stringify(clarityRequestBody(redactedText));
    // One retry, only for a connection that dropped or a gateway hiccup. Rate limits, caps, busy
    // answers and timeouts are real and are shown as they are. The same redacted text is sent again.
    // Accepted risk: if the connection drops after the server started the model call, the retry is a
    // second call. The request carries no id, so the server cannot tell the two apart.
    let result: ClarityReviewResult | null = null;
    for (let attempt = 0; result === null; attempt += 1) {
      const retryable = attempt === 0;
      let response: Response;
      arm();
      try {
        response = await fetchImpl("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
      } catch (error) {
        if (!retryable || isAbortError(error) || controller.signal.aborted) throw error;
        disarm();
        await pause(options.retryDelayMs ?? CLARITY_RETRY_DELAY_MS, controller.signal);
        continue;
      }
      const carriesReason = await hasNamedReason(response.clone());
      const read = await readClarityResponse(response, now());
      if (retryable && !carriesReason && isGatewayHiccup(response.status, read)) {
        disarm();
        await pause(options.retryDelayMs ?? CLARITY_RETRY_DELAY_MS, controller.signal);
        continue;
      }
      result = read;
    }
    if (options.cache && !signal?.aborted && generation === cacheGeneration) remember(redactedText, result);
    return result;
  } catch (error) {
    const result = isAbortError(error) ? unavailable("timeout") : unavailable("error");
    if (options.cache && !signal?.aborted && generation === cacheGeneration) remember(redactedText, result);
    return result;
  } finally {
    activeRequests.delete(controller);
    disarm();
    signal?.removeEventListener("abort", cancel);
  }
}
