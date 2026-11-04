import { describe, expect, it, vi } from "vitest";
import {
  askAssistant,
  CHAT_MAX_HISTORY,
  CHAT_MAX_MESSAGE_CHARS,
  CHAT_NOTICE,
  looksLikePersonalDetails,
  requestBody,
  safeLink,
  type ChatTurn,
} from "./chat";
import { faqAnswer, isCrisis, STARTER_QUESTIONS, DEFAULT_ANSWER, LINKS } from "./faq";

const Q: ChatTurn[] = [{ role: "user", content: "What is a protection order?" }];

function res(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

const OK_BODY = {
  status: "ok",
  model: "m",
  answer: "A protection order is a court order.",
  links: [
    { title: "Court page", url: "https://www.in.gov/courts/selfservice/protection-orders/" },
    { title: "Evil", url: "javascript:alert(1)" },
    { title: "Proto-relative", url: "//evil.example/x" },
    { title: "Map", url: "/map" },
    { title: "Plain http", url: "http://example.org/" },
  ],
  in_scope: true,
  urgent: false,
};

describe("chat client", () => {
  it("posts only role and content, trimmed to the caps", () => {
    const history: ChatTurn[] = Array.from({ length: 12 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: "x".repeat(CHAT_MAX_MESSAGE_CHARS + 50),
    }));
    const body = requestBody(history);
    expect(body.messages).toHaveLength(CHAT_MAX_HISTORY);
    expect(body.messages.every((m) => m.content.length === CHAT_MAX_MESSAGE_CHARS)).toBe(true);
    expect(Object.keys(body.messages[0] ?? {}).sort()).toEqual(["content", "role"]);
  });

  it("reads an AI answer and keeps only safe links", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(res(200, OK_BODY))) as unknown as typeof fetch;
    const r = await askAssistant(Q, { fetchImpl });
    expect(r.source).toBe("ai");
    expect(r.links.map((l) => l.url)).toEqual(["https://www.in.gov/courts/selfservice/protection-orders/", "/map"]);
    const init = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as RequestInit;
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(String(init.body))).toEqual({ messages: Q });
  });

  it("falls back to a saved answer when the service is down, rate limited, or garbled", async () => {
    for (const response of [
      res(503, { status: "unavailable", reason: "not_configured", fallback: "faq" }),
      res(429, { status: "unavailable", reason: "rate_limited" }),
      res(200, { status: "ok", answer: "" }),
      new Response("<html>bad gateway</html>", { status: 502 }),
    ]) {
      const r = await askAssistant(Q, { fetchImpl: (() => Promise.resolve(response)) as unknown as typeof fetch });
      expect(r.source).toBe("saved");
      expect(r.answer.length).toBeGreaterThan(20);
      expect(r.note).toBeTruthy();
    }
    const r = await askAssistant(Q, { fetchImpl: (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch });
    expect(r.source).toBe("saved");
  });

  it("times out", async () => {
    const fetchImpl = ((_: unknown, init: RequestInit) =>
      new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))))) as unknown as typeof fetch;
    const r = await askAssistant(Q, { fetchImpl, timeoutMs: 10 });
    expect(r.source).toBe("saved");
    expect(r.note).toContain("took too long");
  });

  it("shows the retry time after a rate limit", async () => {
    const fetchImpl = (() => Promise.resolve(res(429, { retry_after_s: 90 }, { "Retry-After": "90" }))) as unknown as typeof fetch;
    const r = await askAssistant(Q, { fetchImpl });
    expect(r.note).toContain("try again in 2 minutes");
  });

  it("gives a calm offline message", async () => {
    const fetchImpl = (() => Promise.reject(new TypeError("Failed to fetch"))) as unknown as typeof fetch;
    const r = await askAssistant(Q, { fetchImpl });
    expect(r.note).toContain("Check your connection");
  });

  it("marks danger as urgent even when the service omits it", async () => {
    const fetchImpl = (() => Promise.resolve(res(200, OK_BODY))) as unknown as typeof fetch;
    const r = await askAssistant([{ role: "user", content: "He said he will kill me tonight" }], { fetchImpl });
    expect(r.urgent).toBe(true);
  });
});

describe("safe links", () => {
  it("accepts https and site paths only", () => {
    expect(safeLink({ title: "a", url: "https://a.org/x?y=1" })).not.toBeNull();
    expect(safeLink({ title: "a", url: "/map" })).not.toBeNull();
    for (const url of ["http://a.org", "//a.org", "javascript:alert(1)", "data:text/html,x", "https://a.org/ onclick", "/map?x=<"]) {
      expect(safeLink({ title: "a", url })).toBeNull();
    }
    expect(safeLink({ title: "", url: "/map" })).toBeNull();
    expect(safeLink(null)).toBeNull();
  });

  it("every saved-answer link is safe", () => {
    for (const link of Object.values(LINKS)) expect(safeLink(link)).not.toBeNull();
  });
});

describe("personal details hint", () => {
  it("flags details and lets plain questions through", () => {
    for (const t of ["call me at 317-555-0100", "jane@example.com", "I live at 123 Main Street", "case 49D01-2401-PO-000123", "my name is Jane"]) {
      expect(looksLikePersonalDetails(t), t).toBe(true);
    }
    for (const t of STARTER_QUESTIONS) expect(looksLikePersonalDetails(t), t).toBe(false);
    expect(looksLikePersonalDetails("Is 1-800-799-7233 the hotline?")).toBe(true); // erring toward caution
  });
});

describe("saved answers", () => {
  it("answers every starter question with something relevant", () => {
    for (const q of STARTER_QUESTIONS) {
      const a = faqAnswer(q);
      expect(a.answer).not.toBe(DEFAULT_ANSWER.answer);
      expect(a.links.length).toBeGreaterThan(0);
    }
  });

  it("puts safety first for crisis wording", () => {
    for (const t of ["he is going to kill me", "I am not safe at home", "I want to kill myself"]) {
      expect(isCrisis(t)).toBe(true);
      const a = faqAnswer(t);
      expect(a.urgent).toBe(true);
      expect(a.answer).toContain("911");
      expect(a.answer).toContain("1-800-799-7233");
    }
  });

  it("does not make legal promises and uses no em-dashes", () => {
    const text = [CHAT_NOTICE, DEFAULT_ANSWER.answer, ...STARTER_QUESTIONS.map((q) => faqAnswer(q).answer)].join(" ");
    expect(text).not.toMatch(/\u2014/);
    expect(text).not.toMatch(/you (will|would) (win|qualify|get)/i);
  });

  it("falls back to a default for unrelated questions", () => {
    expect(faqAnswer("zebra")).toBe(DEFAULT_ANSWER);
  });
});
