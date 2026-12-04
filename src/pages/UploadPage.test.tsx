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

  it("has one heading, no duplicate title, and no lead-in about who it is for", () => {
    expect(html).toContain("Upload a finished petition</h1>");
    expect(html).not.toContain("Check your petition");
    expect(html).not.toContain("For people filing");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toContain("It is not uploaded and it is not saved");
    expect(html).not.toContain("Your file is not uploaded or saved.");
    expect(html).not.toContain("not kept");
    expect(html).not.toContain("Nothing is uploaded");
    expect(html).not.toContain("Court Document Validator");
  });

  it("drops the No file handy link and puts the privacy card under the drop box", () => {
    expect(html).not.toContain("No file handy");
    expect(html).not.toContain("Answer the questions instead");
    expect(html.indexOf("Your file is read on this device")).toBeGreaterThan(html.indexOf("Choose a file"));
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
    expect(html).not.toMatch(/Anthropic/);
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

  it("links one made-up sample petition for testers, and no sample section", () => {
    expect(html).not.toContain("Try a sample PDF");
    expect(html).toContain("Download a sample petition (made-up details)");
    expect(html.match(/\/samples\/[^"]+/g)).toEqual(["/samples/sample-petition-casey.pdf"]);
  });

  it("ships only the two fictional tester files in public/", () => {
    const pdfs = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? pdfs(join(dir, entry.name)) : entry.name.endsWith(".pdf") ? [join(dir, entry.name)] : [],
      );
    expect(existsSync("public/samples")).toBe(true);
    expect(pdfs("public").sort()).toEqual([
      join("public", "samples", "sample-petition-casey.pdf"),
      join("public", "samples", "wrong-document-garden-flyer.pdf"),
    ]);
  });
});
