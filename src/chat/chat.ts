import { faqAnswer, isCrisis, SAFETY_ANSWER, type ChatLink } from "./faq";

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

/** Spots that look like personal details, so the person can remove them before sending. */
const PERSONAL_DETAIL_PATTERNS: RegExp[] = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/,
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Za-z]+\s){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Boulevard|Ct|Court|Way|Pl|Place|Pkwy|Parkway|Cir|Circle|Ter|Terrace)\b/i,
  /\b\d{2}[A-Za-z]\d{2}-\d{4}-[A-Za-z]{2}-\d{1,6}\b/,
  /\b(?:my name is|i am called|i'm called)\s+[A-Za-z]/i,
];

export function looksLikePersonalDetails(text: string): boolean {
  return PERSONAL_DETAIL_PATTERNS.some((p) => p.test(text));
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
  return {
    messages: history.slice(-CHAT_MAX_HISTORY).map((m) => ({
      role: m.role,
      content: m.content.slice(0, CHAT_MAX_MESSAGE_CHARS),
    })),
  };
}

function saved(question: string, note?: string): ChatReply {
  const f = faqAnswer(question);
  return { answer: f.answer, links: f.links, urgent: f.urgent === true, source: "saved", note };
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
        if (isCrisis(last) && !ok.urgent) return { ...ok, urgent: true };
        return ok;
      }
    }
    if (res.status === 429) {
      return saved(last, "You have asked a lot of questions. The assistant needs a break, so here is a saved answer.");
    }
    if (res.status === 413) {
      return saved(last, "That message was too long for the assistant. Try a shorter question.");
    }
    return saved(last, "The AI assistant is not available right now, so here is a saved answer.");
  } catch {
    return saved(last, "The AI assistant is not available right now, so here is a saved answer.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

export { SAFETY_ANSWER };
