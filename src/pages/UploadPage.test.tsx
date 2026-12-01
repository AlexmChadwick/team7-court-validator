import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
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
    expect(html).toContain("can be read wrong");
  });

  it("says you can check what we read, then run the check, not answer the questions first", () => {
    expect(html).not.toContain("correct every answer before the check runs");
    expect(html).toContain("you can check what we read, then run the check");
    expect(html).toContain("fix what we read");
  });

  it("says who it is for in a plain line near the top, and the lead has no privacy sentences", () => {
    expect(html).toContain("For people filing for a protective order in Indiana.");
    expect(html).toContain("Check your petition</h1>");
    expect(html).not.toContain("It is not uploaded and it is not saved");
    expect(html).not.toContain("Your file is not uploaded or saved.");
    expect(html).not.toContain("not kept");
    expect(html).not.toContain("Nothing is uploaded");
    expect(html).not.toContain("Court Document Validator");
  });

  it("keeps the Answer the questions instead link to the blank form", () => {
    expect(html).toMatch(/<a[^>]*href="\/check"[^>]*>Answer the questions instead<\/a>/);
  });
});

describe("upload drop zone", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <UploadPage />
      </PetitionProvider>
    </MemoryRouter>,
  );

  it("says what to drop and what is accepted", () => {
    expect(html).toContain("Drop your PO-0100 here, or choose a file");
    expect(html).toContain("PDF, JPG, or PNG · up to 15 MB and 20 pages");
    expect(html).toContain('data-state="idle"');
  });

  it("states the file types and limits once, with the new privacy wording", () => {
    expect(html.match(/15 MB/g)).toHaveLength(1);
    expect(html).toContain("Your file is read on this device");
    expect(html).not.toContain("sent to an AI model run by Anthropic");
    expect(html).not.toContain("Your file stays on this device");
    expect(html).not.toContain("never leaves");
    expect(html).not.toContain("Main way");
    expect(html.match(/goes to the AI reviewer/g)).toHaveLength(1);
    expect(html).toContain("Only a redacted copy of your answers goes to the AI reviewer.");
  });

  it("keeps the native file input as the labeled control behind a real button", () => {
    const input = /<input[^>]*type="file"[^>]*>/.exec(html)?.[0] ?? "";
    expect(input).toContain('accept="application/pdf,.pdf,image/png,image/jpeg,.jpg,.jpeg"');
    const id = /id="([^"]+)"/.exec(input)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`<label for="${id}" class="block font-semibold text-navy">Petition file</label>`);
    expect(html).toMatch(/<button type="button"[^>]*>Choose a file<\/button>/);
  });

  it("has a polite status region for the reading state", () => {
    expect(html).toMatch(/<p role="status" aria-live="polite"/);
  });
});

describe("sample PDFs are not offered on the site", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <UploadPage />
      </PetitionProvider>
    </MemoryRouter>,
  );

  it("has no sample section or sample links", () => {
    expect(html).not.toContain("Try a sample PDF");
    expect(html).not.toContain("/samples/");
    expect(html).not.toContain("download");
  });

  it("no longer ships sample PDFs in public/", () => {
    const pdfs = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? pdfs(join(dir, entry.name)) : entry.name.endsWith(".pdf") ? [join(dir, entry.name)] : [],
      );
    expect(existsSync("public/samples")).toBe(false);
    expect(pdfs("public")).toEqual([]);
  });
});
