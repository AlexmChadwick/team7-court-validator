import { describe, expect, it, vi } from "vitest";
import { UPRIGHT_CONFIDENCE } from "./ocr";
import {
  HANDWRITING_PROMPT_BODY,
  HANDWRITING_PROMPT_TITLE,
  looksHandwritten,
  mergeAiPages,
  readingsFromAi,
  requestHandwritingRead,
} from "./handwriting";
import { mergeReadings } from "./fields";

describe("handwriting opt-in and merge", () => {
  it("offers the AI reader when a page does not read like upright typed text", () => {
    expect(looksHandwritten([{ confidence: UPRIGHT_CONFIDENCE + 10, text: "a".repeat(80) }])).toBe(false);
    expect(looksHandwritten([{ confidence: 35, text: "a".repeat(80) }])).toBe(true);
  });

  it("says the picture, including names and addresses, is sent to an Anthropic model", () => {
    expect(HANDWRITING_PROMPT_TITLE).toBe("This looks handwritten. Read it with AI?");
    expect(HANDWRITING_PROMPT_BODY).toContain("sent to an AI model run by Anthropic");
    expect(HANDWRITING_PROMPT_BODY).toContain("names and addresses");
    expect(HANDWRITING_PROMPT_BODY).toContain("Anthropic may keep it for a limited time under its standard terms");
    expect(HANDWRITING_PROMPT_BODY).not.toContain("not kept");
  });

  it("merges AI fields as the primary read and fills gaps from OCR", () => {
    const ai = readingsFromAi(
      [
        { name: "PetitionerName", value: "Jordan Handwritten", confidence: "medium", box: { x: 0.1, y: 0.2, w: 0.4, h: 0.03 } },
        { name: "County", value: "", confidence: "low" },
      ],
      0,
    );
    const ocr = readingsFromAi([], 0).map((field) =>
      field.name === "County"
        ? { ...field, value: "Marion", source: "ocr" as const, confidence: "low" as const }
        : field.name === "PetitionerName"
          ? { ...field, value: "Jcrdan", source: "ocr" as const, confidence: "low" as const }
          : field,
    );
    const merged = mergeReadings(ai, ocr);
    const name = merged.find((field) => field.name === "PetitionerName");
    const county = merged.find((field) => field.name === "County");
    expect(name?.value).toBe("Jordan Handwritten");
    expect(name?.source).toBe("ai");
    expect(name?.confidence).toBe("medium");
    expect(name?.box).toEqual({ page: 0, x: 0.1, y: 0.2, w: 0.4, h: 0.03 });
    expect(county?.value).toBe("Marion");
    expect(county?.source).toBe("ocr");
  });

  it("fills later pages into empty fields from earlier pages", () => {
    const page1 = readingsFromAi([{ name: "PetitionerName", value: "Jordan", confidence: "high" }], 0);
    const page2 = readingsFromAi([{ name: "Inc1What", value: "He followed me", confidence: "medium" }], 1);
    const merged = mergeAiPages([page1, page2]);
    expect(merged.find((field) => field.name === "PetitionerName")?.value).toBe("Jordan");
    expect(merged.find((field) => field.name === "Inc1What")?.value).toBe("He followed me");
    expect(merged.find((field) => field.name === "Inc1What")?.source).toBe("ai");
  });

  it("posts the image only when called, and treats a downed service as unavailable", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ status: "unavailable", reason: "busy" }), { status: 503 }));
    const result = await requestHandwritingRead(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual({ ok: false, reason: "unavailable" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const url = (fetchImpl.mock.calls[0] as unknown[])[0];
    expect(url).toBe("/api/read-handwriting");
  });

  it("returns aborted when the signal is already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await requestHandwritingRead(new Blob(["x"], { type: "image/png" }), { signal: controller.signal });
    expect(result).toEqual({ ok: false, reason: "aborted" });
  });

  it("times out a hung request and treats it as unavailable, not aborted", async () => {
    const fetchImpl = vi.fn((_url: string, init?: { signal?: AbortSignal }) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" })));
      }),
    );
    const result = await requestHandwritingRead(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      timeoutMs: 20,
    });
    expect(result).toEqual({ ok: false, reason: "unavailable" });
  });
});
