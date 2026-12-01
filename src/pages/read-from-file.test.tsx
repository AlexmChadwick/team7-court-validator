import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { emptyPetition } from "../domain/petition";
import type { ImportReport } from "../import/report";
import { MisreadNote, ReadFromFilePanel, readMayBeWrong, readWasCorrected } from "./read-from-file";

const noop = () => undefined;

function report(patch: Partial<ImportReport> = {}): ImportReport {
  return {
    fileName: "dana.pdf",
    readings: [],
    missing: [],
    warnings: [],
    method: "form-field",
    recognized: true,
    readCount: 12,
    ...patch,
  };
}

function render(node: ReactElement): string {
  return renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);
}

describe("readMayBeWrong", () => {
  it("is false for a recognized fillable or printed PDF", () => {
    expect(readMayBeWrong(report({ method: "form-field" }))).toBe(false);
    expect(readMayBeWrong(report({ method: "text" }))).toBe(false);
  });

  it("is true for a scan, a photo, a mixed read, or an unrecognized form", () => {
    expect(readMayBeWrong(report({ method: "ocr" }))).toBe(true);
    expect(readMayBeWrong(report({ method: "mixed" }))).toBe(true);
    expect(readMayBeWrong(report({ method: "form-field", recognized: false }))).toBe(true);
  });
});

describe("readWasCorrected", () => {
  it("is false while the read markers are still on the petition", () => {
    expect(readWasCorrected({ ...emptyPetition(), readFieldNames: ["County"], formRecognized: true })).toBe(false);
  });

  it("is true once an edit has dropped the read markers", () => {
    expect(readWasCorrected(emptyPetition())).toBe(true);
  });
});

describe("ReadFromFilePanel", () => {
  it("shows the file name, warnings, and fields that could not be read", () => {
    const html = render(
      <ReadFromFilePanel
        report={report({ warnings: ["This PDF was read as a picture. OCR can misread words."], missing: ["County"] })}
        corrected={false}
        onFix={noop}
      />,
    );
    expect(html).toContain("What we read from your file");
    expect(html).toContain("File: dana.pdf");
    expect(html).toContain("OCR can misread words.");
    expect(html).toContain("Could not be read");
    expect(html).toContain("<li>County</li>");
  });

  it("tells the person to make changes in the petition, not in this page", () => {
    const html = render(<ReadFromFilePanel report={report()} corrected={false} onFix={noop} />);
    expect(html).toContain("Make changes in your PDF or on the paper form");
    expect(html).toContain("This page cannot edit your file.");
  });

  it("keeps a secondary Fix what we read link to the question form for a fillable PDF", () => {
    const html = render(<ReadFromFilePanel report={report()} corrected={false} onFix={noop} />);
    expect(html).toMatch(/<a class="[^"]*underline[^"]*" href="\/check"[^>]*>Fix what we read in the questions<\/a>/);
  });

  it("says when the check uses the person's corrections", () => {
    const html = render(<ReadFromFilePanel report={report()} corrected onFix={noop} />);
    expect(html).toContain("The check below uses your changes.");
  });

  it("has no em-dash or three-dot ellipsis in its copy", () => {
    const html = render(
      <ReadFromFilePanel report={report({ missing: ["County"] })} corrected={false} onFix={noop} />,
    );
    expect(html).not.toContain(String.fromCharCode(0x2014));
    expect(html).not.toContain(".".repeat(3));
  });
});

describe("MisreadNote", () => {
  it("warns that letters can be misread and links prominently to the form", () => {
    const html = render(<MisreadNote report={report({ method: "ocr" })} onFix={noop} onStartFresh={noop} />);
    expect(html).toContain("Letters can be misread");
    expect(html).not.toContain("changes your file");
    expect(html).toContain("This file was read as a picture, from a scan or a photo.");
    expect(html).toContain("Check what we read before you change your PDF.");
    expect(html).toMatch(/<a class="[^"]*min-h-11[^"]*bg-pine[^"]*" href="\/check"[^>]*>Fix what we read in the questions<\/a>/);
    expect(html).toContain(">Fix what we read in the questions</a>");
    expect(html).not.toContain("Fill out your petition instead");
  });

  it("says part of the file was read from an image when the method is mixed", () => {
    const html = render(<MisreadNote report={report({ method: "mixed" })} onFix={noop} onStartFresh={noop} />);
    expect(html).toContain("Part of this file was read from an image (a scan or a photo).");
    expect(html).not.toContain("was read as a picture");
  });

  it("says the form was not recognized and offers both ways forward", () => {
    const html = render(
      <MisreadNote report={report({ recognized: false })} onFix={noop} onStartFresh={noop} />,
    );
    expect(html).toContain("We could not recognize this as form PO-0100");
    expect(html).toContain(">Fix what we read in the questions</a>");
    expect(html).toContain("Fill out your petition instead");
  });
});
