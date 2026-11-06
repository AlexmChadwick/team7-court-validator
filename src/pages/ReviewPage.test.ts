import { describe, expect, it } from "vitest";
import { sourceLabel } from "./ReviewPage";

describe("sourceLabel", () => {
  it("names where a value came from without the word OCR", () => {
    expect(sourceLabel("ocr")).toBe("Scanned picture");
    expect(sourceLabel("text")).toBe("Printed text");
    expect(sourceLabel("form-field")).toBe("Fillable form box");
    expect(sourceLabel("missing")).toBe("Not found");
  });
});
