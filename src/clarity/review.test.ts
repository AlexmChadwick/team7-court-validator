import { describe, expect, it, vi } from "vitest";
import {
  clarityRequestBody,
  clearClarityCache,
  clarityRetryNote,
  requestClarityReview,
  SERVICE_UNAVAILABLE_REASONS,
} from "./review";

const DISCLAIMER =
  "These are AI suggestions about clarity from Petition Checker. They are not legal advice and do not predict any outcome. Only include what is true. If you are unsure, talk to a domestic violence advocate or the court's help line.";

const REDACTED = "[REDACTED] followed me from the library to the bus stop on March 3.";

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function mockFetch(response: Response | Promise<Response>): {
  fetchImpl: typeof fetch;
  calls: RequestInit[];
} {
  const calls: RequestInit[] = [];
  const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(init ?? {});
    expect(String(input)).toBe("/api/review");
    return Promise.resolve(response);
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function postedText(init: RequestInit): unknown {
  expect(init.method).toBe("POST");
  expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  return JSON.parse(String(init.body));
}

describe("clarity review client", () => {
  it("does not send an already cancelled review", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = vi.fn<typeof fetch>();
    await requestClarityReview(REDACTED, { fetchImpl, signal: controller.signal });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does not restore a cache entry after Start over or Quick exit clears it", async () => {
    clearClarityCache();
    const reply = () => jsonResponse(200, { status: "ok", model: "m", suggestions: [], disclaimer: DISCLAIMER });
    let completeRequest!: () => void;
    const fetchImpl = vi.fn<typeof fetch>()
      .mockImplementationOnce(() => new Promise((resolve) => {
        completeRequest = () => resolve(reply());
      }))
      .mockImplementation(async () => reply());
    const pending = requestClarityReview(REDACTED, { fetchImpl, cache: true });
    clearClarityCache();
    expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
    completeRequest();
    await pending;
    await requestClarityReview(REDACTED, { fetchImpl, cache: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    clearClarityCache();
  });

  it("posts only the redacted text it is given", () => {
    expect(clarityRequestBody(REDACTED)).toEqual({ text: REDACTED });
    expect(Object.keys(clarityRequestBody(REDACTED))).toEqual(["text"]);
  });

  it("forgets cached reviews when asked (Quick exit)", async () => {
    const calls: unknown[] = [];
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      calls.push(init);
      return Promise.resolve(jsonResponse(200, { status: "ok", model: "m", suggestions: [], disclaimer: DISCLAIMER }));
    }) as typeof fetch;
    await requestClarityReview(REDACTED, { fetchImpl, cache: true });
    await requestClarityReview(REDACTED, { fetchImpl, cache: true });
    expect(calls).toHaveLength(1);
    clearClarityCache();
    await requestClarityReview(REDACTED, { fetchImpl, cache: true });
    expect(calls).toHaveLength(2);
  });

  it("redacts lowercase labeled names and written dates of birth before posting (QA-20261105-47)", () => {
    const text =
      "Incident 1: Respondent: john smith He hit me.\nIncident 2: I am called jane doe. My date of birth is January 2, 1990. Then john left.";
    const body = JSON.stringify(clarityRequestBody(text)).toLowerCase();
    for (const leak of ["john", "smith", "jane", "doe", "january 2", "1990"]) expect(body).not.toContain(leak);
    expect(body).toContain("he hit me.");
  });

  it("parses a success body that has no model field", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(200, { status: "ok", suggestions: [], disclaimer: DISCLAIMER }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result.status).toBe("ok");
    if (result.status === "ok") expect(result.model).toBe("");
  });

  it("reads a successful review and keeps suggestion text as text", async () => {
    const { fetchImpl, calls } = mockFetch(
      jsonResponse(200, {
        status: "ok",
        model: "claude-opus-4-8",
        suggestions: [
          {
            issue: "The dates are vague",
            why: "A reader can't tell when each event happened.",
            question_to_ask_yourself: "About what date did each visit happen?",
            extra: "ignored",
          },
          {
            issue: "Drop this <b>tag</b>",
            why: "A place is missing.",
            question_to_ask_yourself: "Where did this happen?",
          },
        ],
        disclaimer: DISCLAIMER,
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(postedText(calls[0] ?? {})).toEqual({ text: REDACTED });
    expect(result).toEqual({
      status: "ok",
      model: "claude-opus-4-8",
      suggestions: [
        {
          issue: "The dates are vague",
          why: "A reader can't tell when each event happened.",
          questionToAskYourself: "About what date did each visit happen?",
          severity: "worth-checking",
          incident: 0,
          category: "vague",
          source: "clarity",
        },
        {
          issue: "Drop this <b>tag</b>",
          why: "A place is missing.",
          questionToAskYourself: "Where did this happen?",
          severity: "worth-checking",
          incident: 0,
          category: "vague",
          source: "clarity",
        },
      ],
      disclaimer: DISCLAIMER,
    });
  });

  it("reads structured findings and normalizes unknown values", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(200, {
        status: "ok",
        model: "m",
        suggestions: [
          {
            severity: "likely-issue",
            incident: 2,
            category: "witness",
            issue: "Nobody listed as present",
            why: "Incident 2 lists no one.",
            question_to_ask_yourself: "Who, if anyone, was there?",
            source: "e-filing tutorial",
          },
          {
            severity: "likely-denial",
            incident: -1,
            category: "legal",
            issue: "Odd values",
            why: "Values are outside the schema.",
            question_to_ask_yourself: "What happened?",
            source: "statute",
          },
        ],
        disclaimer: DISCLAIMER,
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.suggestions[0]).toMatchObject({
      severity: "likely-issue",
      incident: 2,
      category: "witness",
      source: "e-filing tutorial",
    });
    expect(result.suggestions[1]).toMatchObject({
      severity: "worth-checking",
      incident: 0,
      category: "vague",
      source: "clarity",
    });
  });

  it("treats an empty suggestion list as a completed review", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(200, {
        status: "ok",
        model: "claude-opus-4-8",
        suggestions: [],
        disclaimer: DISCLAIMER,
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result.status).toBe("ok");
    if (result.status === "ok") expect(result.suggestions).toEqual([]);
  });

  it.each(SERVICE_UNAVAILABLE_REASONS.map((reason) => [reason] as const))(
    "treats %s as unavailable",
    async (reason) => {
      const status = reason === "rate_limited" ? 429 : 503;
      const retry = reason === "daily_cap" ? 3739 : reason === "rate_limited" ? 120 : undefined;
      const { fetchImpl } = mockFetch(
        jsonResponse(
          status,
          {
            status: "unavailable",
            reason,
            fallback: "rules_only",
            ...(retry === undefined ? {} : { retry_after_s: retry }),
          },
          retry === undefined ? {} : { "Retry-After": String(retry) },
        ),
      );
      const result = await requestClarityReview(REDACTED, { fetchImpl });
      expect(result).toEqual({
        status: "unavailable",
        reason,
        retryAfterSeconds: retry ?? null,
        maxChars: null,
      });
    },
  );

  it("reads Retry-After when the body omits retry_after_s", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(
        429,
        { status: "unavailable", reason: "rate_limited", fallback: "rules_only" },
        { "Retry-After": "90" },
      ),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result).toMatchObject({ reason: "rate_limited", retryAfterSeconds: 90 });
  });

  it("prefers a Retry-After header over a different body value", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(
        503,
        { status: "unavailable", reason: "daily_cap", fallback: "rules_only", retry_after_s: 10 },
        { "Retry-After": "3739" },
      ),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result).toMatchObject({ reason: "daily_cap", retryAfterSeconds: 3739 });
  });

  it("reads a Retry-After HTTP date", async () => {
    const now = Date.parse("2026-10-22T03:50:00Z");
    const { fetchImpl } = mockFetch(
      jsonResponse(
        429,
        { status: "unavailable", reason: "rate_limited", fallback: "rules_only" },
        { "Retry-After": new Date(now + 60_000).toUTCString() },
      ),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl, now: () => now });
    expect(result).toMatchObject({ retryAfterSeconds: 60 });
  });

  it("uses retry_after_s when Retry-After is absent", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(503, {
        status: "unavailable",
        reason: "busy",
        fallback: "rules_only",
        retry_after_s: 5,
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result).toMatchObject({ reason: "busy", retryAfterSeconds: 5 });
  });

  it("treats 413 too_large as unavailable and keeps max_chars", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(413, { reason: "too_large", max_chars: 8000 }),
    );
    const result = await requestClarityReview("x".repeat(8001), { fetchImpl });
    expect(result).toEqual({
      status: "unavailable",
      reason: "too_large",
      retryAfterSeconds: null,
      maxChars: 8000,
    });
  });

  it("treats a 404 HTML page as unavailable", async () => {
    const { fetchImpl } = mockFetch(
      new Response("<!doctype html><title>Not found</title>", {
        status: 404,
        headers: { "content-type": "text/html" },
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result).toEqual({
      status: "unavailable",
      reason: "not_found",
      retryAfterSeconds: null,
      maxChars: null,
    });
  });

  it("treats a 404 JSON body as unavailable", async () => {
    const { fetchImpl } = mockFetch(jsonResponse(404, { reason: "not_found" }));
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result).toMatchObject({ status: "unavailable", reason: "not_found" });
  });

  it("treats malformed responses as unavailable", async () => {
    const cases: Response[] = [
      new Response("<html>nope</html>", { status: 200, headers: { "content-type": "text/html" } }),
      jsonResponse(200, { status: "ok", suggestions: [] }),
      jsonResponse(200, { suggestions: [{ issue: "x", why: "y", question_to_ask_yourself: "z" }] }),
      jsonResponse(200, { status: "ok", suggestions: "nope", disclaimer: DISCLAIMER }),
      jsonResponse(503, "not-json"),
    ];
    const reasons: string[] = [];
    for (const response of cases) {
      const { fetchImpl } = mockFetch(response);
      const result = await requestClarityReview(REDACTED, { fetchImpl, retryDelayMs: 0 });
      expect(result.status).toBe("unavailable");
      if (result.status === "unavailable") reasons.push(result.reason);
    }
    expect(reasons).toEqual(["malformed", "malformed", "malformed", "malformed", "error"]);
  });

  it("drops a malformed suggestion and keeps a valid one", async () => {
    const { fetchImpl } = mockFetch(
      jsonResponse(200, {
        status: "ok",
        model: "claude-opus-4-8",
        suggestions: [
          { issue: "Only a title" },
          { issue: "", why: "blank", question_to_ask_yourself: "When?" },
          {
            issue: "Who saw it is unclear",
            why: "The description does not name a witness.",
            question_to_ask_yourself: "Who was there?",
          },
        ],
        disclaimer: DISCLAIMER,
      }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.suggestions).toEqual([
        {
          issue: "Who saw it is unclear",
          why: "The description does not name a witness.",
          questionToAskYourself: "Who was there?",
          severity: "worth-checking",
          incident: 0,
          category: "vague",
          source: "clarity",
        },
      ]);
    }
  });

  it("times out when the request is aborted", async () => {
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("The operation was aborted.");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const result = await requestClarityReview(REDACTED, { fetchImpl, timeoutMs: 20 });
    expect(result).toEqual({
      status: "unavailable",
      reason: "timeout",
      retryAfterSeconds: null,
      maxChars: null,
    });
  });

  it("turns a minute count into a retry note", () => {
    expect(clarityRetryNote(3739)).toBe("You can try this review again in 63 minutes.");
    expect(clarityRetryNote(0)).toBeNull();
  });

  it("tries again after a rate limit instead of replaying the cached failure", async () => {
    const text = `${REDACTED} Cache check.`;
    const limited = vi.fn(() => Promise.resolve(jsonResponse(429, { status: "unavailable", reason: "rate_limited" }, { "Retry-After": "120" })));
    const first = await requestClarityReview(text, { fetchImpl: limited as unknown as typeof fetch, cache: true });
    expect(first.status).toBe("unavailable");
    const second = await requestClarityReview(text, { fetchImpl: limited as unknown as typeof fetch, cache: true });
    expect(second.status).toBe("unavailable");
    expect(limited).toHaveBeenCalledTimes(2);
  });
});

describe("clarity review retry", () => {
  const ok = () => jsonResponse(200, { status: "ok", model: "m", suggestions: [], disclaimer: "AI clarity suggestions." });
  const opts = (fetchImpl: typeof fetch) => ({ fetchImpl, retryDelayMs: 0 });

  it("retries once after a dropped connection and returns the second answer", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(ok());
    const result = await requestClarityReview(REDACTED, opts(fetchImpl));
    expect(result.status).toBe("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1][1]?.body).toBe(fetchImpl.mock.calls[0][1]?.body);
  });

  it("retries once after a bare 502 or 503", async () => {
    for (const status of [502, 503, 504]) {
      const fetchImpl = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(new Response("bad gateway", { status }))
        .mockResolvedValueOnce(ok());
      expect((await requestClarityReview(REDACTED, opts(fetchImpl))).status).toBe("ok");
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    }
  });

  it("does not retry a 503 that names redaction_failed, with or without a wait time", async () => {
    for (const headers of [undefined, { "Retry-After": "5" }]) {
      const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () =>
        jsonResponse(503, { status: "unavailable", reason: "redaction_failed" }, headers),
      );
      const result = await requestClarityReview(REDACTED, opts(fetchImpl));
      expect(result.status).toBe("unavailable");
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("still reports a persistent failure after the single retry", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    const result = await requestClarityReview(REDACTED, opts(fetchImpl));
    expect(result).toMatchObject({ status: "unavailable", reason: "error" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const gateway = vi.fn<typeof fetch>().mockImplementation(async () => new Response("down", { status: 503 }));
    expect((await requestClarityReview(REDACTED, opts(gateway))).status).toBe("unavailable");
    expect(gateway).toHaveBeenCalledTimes(2);
  });

  it("does not retry rate limits, named service reasons, bad requests or a user cancel", async () => {
    const cases: Response[] = [
      jsonResponse(429, { status: "unavailable", reason: "rate_limited" }, { "Retry-After": "30" }),
      jsonResponse(503, { status: "unavailable", reason: "busy" }),
      jsonResponse(503, { status: "unavailable", reason: "daily_cap" }),
      jsonResponse(503, { status: "unavailable", reason: "error" }, { "Retry-After": "5" }),
      jsonResponse(400, { error: "bad" }),
    ];
    for (const response of cases) {
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response.clone());
      await requestClarityReview(REDACTED, opts(fetchImpl));
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    const controller = new AbortController();
    const aborted = vi.fn<typeof fetch>().mockImplementation(async () => {
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    });
    await requestClarityReview(REDACTED, { ...opts(aborted), signal: controller.signal });
    expect(aborted).toHaveBeenCalledTimes(1);
  });

  it("does not retry when building the request body throws", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(ok());
    const started = Date.now();
    const result = await requestClarityReview(null as unknown as string, { fetchImpl, retryDelayMs: 3000 });
    expect(result).toMatchObject({ status: "unavailable", reason: "error" });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("gives the retry its own timeout budget", async () => {
    const attempt = (ms: number, win: () => Response | Error): typeof fetch => (_url, init) =>
      new Promise((resolve, reject) => {
        const t = setTimeout(() => {
          const out = win();
          if (out instanceof Error) reject(out);
          else resolve(out);
        }, ms);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(t);
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    let calls = 0;
    const fetchImpl: typeof fetch = (url, init) => {
      calls += 1;
      return calls === 1 ? attempt(60, () => new TypeError("Failed to fetch"))(url, init) : attempt(60, ok)(url, init);
    };
    // 60 + 30 + 60 ms is more than the 100 ms budget, but each attempt fits in its own.
    const result = await requestClarityReview(REDACTED, { fetchImpl, retryDelayMs: 30, timeoutMs: 100 });
    expect(result.status).toBe("ok");
    expect(calls).toBe(2);
  });

  it("does not retry a timeout", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const result = await requestClarityReview(REDACTED, { fetchImpl, retryDelayMs: 0, timeoutMs: 30 });
    expect(result).toMatchObject({ status: "unavailable", reason: "timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not retry a 502 that carries retry_after_s", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () =>
      jsonResponse(502, { status: "unavailable", reason: "error", retry_after_s: 5 }),
    );
    await requestClarityReview(REDACTED, opts(fetchImpl));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
