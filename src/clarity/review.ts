export interface ClaritySuggestion {
  title: string;
  detail: string;
}

export const CLARITY_UNAVAILABLE = "Clarity review unavailable; rule checks above are complete.";

export const CLARITY_NOTICE =
  "A redacted copy of what you wrote is sent to an AI reviewer for clarity suggestions. It is not legal advice.";

/** Isolated until the server contract is fixed. Only the redacted narrative is posted. */
export function clarityRequestBody(redactedNarrative: string): { narrative: string } {
  return { narrative: redactedNarrative };
}

export function parseClaritySuggestions(body: unknown): ClaritySuggestion[] {
  if (!body || typeof body !== "object") return [];
  const record = body as { suggestions?: unknown; review?: unknown; message?: unknown };
  if (Array.isArray(record.suggestions)) {
    return record.suggestions.flatMap((item) => {
      if (typeof item === "string" && item.trim()) return [{ title: "Suggestion", detail: item.trim() }];
      if (item && typeof item === "object") {
        const row = item as { title?: unknown; detail?: unknown; text?: unknown };
        const detail = typeof row.detail === "string" ? row.detail : typeof row.text === "string" ? row.text : "";
        const title = typeof row.title === "string" && row.title.trim() ? row.title.trim() : "Suggestion";
        return detail.trim() ? [{ title, detail: detail.trim() }] : [];
      }
      return [];
    });
  }
  if (typeof record.review === "string" && record.review.trim()) {
    return [{ title: "Suggestion", detail: record.review.trim() }];
  }
  if (typeof record.message === "string" && record.message.trim()) {
    return [{ title: "Suggestion", detail: record.message.trim() }];
  }
  return [];
}

export async function requestClarityReview(redactedNarrative: string): Promise<ClaritySuggestion[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch("/api/review", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(clarityRequestBody(redactedNarrative)),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseClaritySuggestions(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
