import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PetitionProvider } from "../state/store";
import { UploadPage } from "./UploadPage";

describe("UploadPage wording", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <UploadPage />
      </PetitionProvider>
    </MemoryRouter>,
  );

  it("does not use OCR or Primary path", () => {
    expect(html).not.toContain("read with OCR and may be");
    expect(html).not.toContain("Primary path");
    expect(html).toContain("can get letters wrong");
  });

  it("says the check runs right after the read, not after the questions", () => {
    expect(html).not.toContain("correct every answer before the check runs");
    expect(html).toContain("The check runs as soon as the file is read.");
    expect(html).toContain("fix what we read");
  });

  it("keeps the Answer the questions instead link to the blank form", () => {
    expect(html).toMatch(/<a[^>]*href="\/check"[^>]*>Answer the questions instead<\/a>/);
  });
});

describe("sample file labels", () => {
  it("do not use the word OCR", async () => {
    const { UPLOAD_SAMPLES } = await import("../domain/samples");
    for (const sample of UPLOAD_SAMPLES) expect(sample.label).not.toContain("OCR");
  });
});
