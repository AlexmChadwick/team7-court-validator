import { describe, expect, it } from "vitest";
import { DAMAGED_FILE_MESSAGE, OCR_UNSUPPORTED_MESSAGE, OLD_BROWSER_MESSAGE, ingestBytes, readFailureMessage } from "./ingest";
import { READER_NOT_LOADED_MESSAGE } from "./limits";
import { OcrUnsupportedError } from "./ocr";

describe("read failure messages", () => {
  it("keeps the damaged-file message for a broken PDF, even on an older browser", () => {
    const broken = Object.assign(new Error("Invalid PDF structure."), { name: "InvalidPDFException" });
    expect(readFailureMessage(broken, false)).toBe(DAMAGED_FILE_MESSAGE);
    expect(readFailureMessage(broken, true)).toBe(DAMAGED_FILE_MESSAGE);
  });

  it("points to a newer browser when an older browser hits an unexpected error", () => {
    const missing = new TypeError("Promise.withResolvers is not a function");
    expect(readFailureMessage(missing, true)).toBe(OLD_BROWSER_MESSAGE);
    expect(readFailureMessage(missing, false)).toBe(DAMAGED_FILE_MESSAGE);
    expect(OLD_BROWSER_MESSAGE).toMatch(/Update Safari/);
    expect(OLD_BROWSER_MESSAGE).toMatch(/Chrome or Firefox/);
  });

  it("says OCR needs a newer browser when the OCR engine cannot run", () => {
    expect(readFailureMessage(new OcrUnsupportedError(), true)).toBe(OCR_UNSUPPORTED_MESSAGE);
    expect(OCR_UNSUPPORTED_MESSAGE).toMatch(/Safari 16\.4/);
  });

  it("asks to check the connection when a reader part could not load offline", () => {
    const fetchFailed = new TypeError("Failed to fetch dynamically imported module");
    expect(readFailureMessage(fetchFailed, false, true)).toBe(READER_NOT_LOADED_MESSAGE);
    expect(readFailureMessage(fetchFailed, false, false)).toBe(DAMAGED_FILE_MESSAGE);
    const broken = Object.assign(new Error("Invalid PDF structure."), { name: "InvalidPDFException" });
    expect(readFailureMessage(broken, false, true)).toBe(DAMAGED_FILE_MESSAGE);
  });

  it("uses no em-dashes in user-facing copy", () => {
    for (const text of [DAMAGED_FILE_MESSAGE, OLD_BROWSER_MESSAGE, OCR_UNSUPPORTED_MESSAGE, READER_NOT_LOADED_MESSAGE]) {
      expect(text).not.toMatch(/\u2014/);
    }
  });

  it("reports a damaged file for bytes that are not a PDF", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\nthis is not really a pdf");
    const result = await ingestBytes("broken.pdf", bytes, { onStatus: () => undefined });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe(DAMAGED_FILE_MESSAGE);
  }, 30_000);
});
