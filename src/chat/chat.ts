import { containsPersonalDetails, scrubPersonalDetails } from "../redact/personal-details";
import { faqAnswer, isCrisis, isSelfHarm, SAFETY_ANSWER, type ChatLink } from "./faq";
import { chatIsHidden } from "./flag";
import { hasIdentityDetails, redactIdentityAll } from "./identity";

export type ChatRole = "user" | "assistant";

export interface ChatTurn {
  role: ChatRole;
  content: string;
}

export interface ChatReply {
  answer: string;
  links: ChatLink[];
  urgent: boolean;
  /** "ai" came from the assistant service; "saved" is a built-in answer. */
  source: "ai" | "saved";
  note?: string;
}

export const CHAT_MAX_MESSAGE_CHARS = 600;
export const CHAT_MAX_HISTORY = 8;
export const CHAT_TIMEOUT_MS = 70_000;
export const CHAT_ENDPOINT = "/api/chat";

export const CHAT_NOTICE =
  "What you type here is sent to an AI service (Anthropic's Claude) to write the answer. Please do not type your name, address, phone number, or case number. This is general information, not legal advice.";

const MAX_ANSWER_CHARS = 1500;
const MAX_LINKS = 3;

type JsonRecord = Record<string, unknown>;

const LIFELINE_NOTE = "You can also call or text 988, the Suicide and Crisis Lifeline, any time.";

// Public hotline numbers are not personal details, so "Is 1-800-799-7233 the hotline?" can be sent.
const PUBLIC_NUMBER = /((?:\+?1[\s.-]*)?\(?800\)?[\s.-]*(?:799[\s.-]*7233|332[\s.-]*7385)\b)/;

function outsidePublicNumbers(text: string, fn: (part: string) => string): string {
  // split with a capture group puts the public numbers at odd indexes
  return text
    .split(PUBLIC_NUMBER)
    .map((part, i) => (i % 2 === 1 ? part : fn(part)))
    .join("");
}

/** Spots that look like personal details, so the person can remove them before sending. */
export function looksLikePersonalDetails(text: string): boolean {
  return (
    hasIdentityDetails(text) ||
    text.split(PUBLIC_NUMBER).some((part, i) => i % 2 === 0 && containsPersonalDetails(part))
  );
}

/** Only https links and same-site paths ever become clickable. */
export function safeLink(link: unknown): ChatLink | null {
  if (!link || typeof link !== "object") return null;
  const { title, url } = link as JsonRecord;
  if (typeof title !== "string" || typeof url !== "string") return null;
  const t = title.trim().slice(0, 120);
  if (!t) return null;
  const internal = /^\/[A-Za-z0-9\-_/]*$/.test(url) && !url.startsWith("//");
  const external = /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/[^\s"'<>]*)?$/.test(url);
  if (!internal && !external) return null;
  return { title: t, url };
}

export function requestBody(history: ChatTurn[]): { messages: ChatTurn[] } {
  const turns = history.slice(-CHAT_MAX_HISTORY);
  // Lowercase labeled names and written dates of birth first, in every turn; the server redacts again.
  const contents = redactIdentityAll(turns.map((m) => m.content.slice(0, CHAT_MAX_MESSAGE_CHARS)));
  return {
    messages: turns.map((m, i) => ({
      role: m.role,
      content: outsidePublicNumbers(contents[i], scrubPersonalDetails),
    })),
  };
}

function saved(question: string, note?: string): ChatReply {
  const f = faqAnswer(question);
  return { answer: f.answer, links: f.links, urgent: f.urgent === true, source: "saved", note };
}

function retryAfterSeconds(response: Response, body: JsonRecord | null): number | null {
  const header = response.headers.get("Retry-After")?.trim() ?? "";
  if (/^\d+$/.test(header)) return Number(header);
  if (body && typeof body.retry_after_s === "number" && Number.isFinite(body.retry_after_s)) {
    return Math.max(0, Math.ceil(body.retry_after_s));
  }
  return null;
}

function retryNote(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "Please wait a little while before trying again.";
  if (seconds < 60) return `You can try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`;
  const minutes = Math.ceil(seconds / 60);
  return `You can try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

function parseOk(body: JsonRecord): ChatReply | null {
  if (body.status !== "ok" || typeof body.answer !== "string") return null;
  const answer = body.answer.trim();
  if (!answer || answer.length > MAX_ANSWER_CHARS) return null;
  const links: ChatLink[] = [];
  if (Array.isArray(body.links)) {
    for (const raw of body.links) {
      const link = safeLink(raw);
      if (link) links.push(link);
      if (links.length === MAX_LINKS) break;
    }
  }
  return { answer, links, urgent: body.urgent === true, source: "ai" };
}

export interface RequestOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Ask the assistant. Never throws: any failure becomes a saved answer with a short note.
 * A message that mentions danger always gets the safety line, even if the service is down.
 */
export async function askAssistant(history: ChatTurn[], options: RequestOptions = {}): Promise<ChatReply> {
  const last = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  // A hidden build never reaches the network. Tests pass their own fetchImpl and still exercise the parser.
  if (chatIsHidden() && options.fetchImpl === undefined) {
    return saved(last, "The AI assistant is not available right now, so here is a saved answer.");
  }
  const doFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? CHAT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);
  try {
    const res = await doFetch(CHAT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody(history)),
      signal: controller.signal,
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    let body: JsonRecord | null = null;
    try {
      const parsed: unknown = await res.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as JsonRecord;
    } catch {
      body = null;
    }
    if (res.ok && body) {
      const ok = parseOk(body);
      if (ok) {
        const answer = isSelfHarm(last) && !ok.answer.includes("988") ? `${ok.answer} ${LIFELINE_NOTE}` : ok.answer;
        return { ...ok, answer, urgent: ok.urgent || isCrisis(last) };
      }
    }
    if (res.status === 429) {
      const retry = retryAfterSeconds(res, body);
      return saved(last, `The assistant has reached its request limit. ${retryNote(retry)} Here is a saved answer for now.`);
    }
    if (res.status === 413) {
      return saved(last, "That message was too long for the assistant. Try a shorter question.");
    }
    return saved(last, "The AI assistant is not available right now, so here is a saved answer.");
  } catch {
    if (controller.signal.aborted && !options.signal?.aborted) {
      return saved(last, "The AI assistant took too long to respond, so here is a saved answer. You can try again.");
    }
    return saved(last, "The AI assistant could not connect. Check your connection and try again. Here is a saved answer for now.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

export { SAFETY_ANSWER };
