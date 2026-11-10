import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { review, ruleIds } from "../domain/engine";
import { caseyPetition, danaPetition, morganPetition, rileyPetition, UPLOAD_SAMPLES } from "../domain/samples";
import type { Petition } from "../domain/types";
import { SAMPLE_DIR } from "./build-fixtures";
import { ingestBytes } from "./ingest";

function ids(petition: Petition): string[] {
  return ruleIds(review(petition)).sort();
}

async function fromSample(name: string) {
  const bytes = new Uint8Array(readFileSync(resolve(SAMPLE_DIR, name)));
  const result = await ingestBytes(name, bytes);
  if (!result.ok) throw new Error(result.message);
  return result;
}

describe("built-in samples on the official PO-0100", () => {
  it("offers only sample files that exist", () => {
    const files = readdirSync(SAMPLE_DIR).sort();
    const offered = UPLOAD_SAMPLES.map((sample) => sample.href.replace("/samples/", "")).sort();
    expect(offered).toEqual(files);
  });

  it.each([
    ["dana.pdf", danaPetition],
    ["riley.pdf", rileyPetition],
    ["casey.pdf", caseyPetition],
    ["morgan.pdf", morganPetition],
  ] as const)("%s is recognized as PO-0100 and matches the practice petition flags", async (file, petition) => {
    const result = await fromSample(file);
    expect(result.report.recognized).toBe(true);
    expect(result.report.method).toBe("text");
    expect(result.report.readCount).toBeGreaterThanOrEqual(5);
    expect(result.report.warnings.join(" ")).toMatch(/text of the form/i);
    expect(ids(result.petition)).not.toContain("form-not-recognized");
    expect(ids(result.petition)).not.toContain("field-not-read");
    // The sample PDFs are unsigned practice copies, so the upload also reads a blank
    // signature block. Riley's caption court line is blank on purpose.
    const uploadOnly = ["sign-and-date", ...(file === "riley.pdf" ? ["court-county"] : [])];
    expect(ids(result.petition)).toEqual([...ids(petition), ...uploadOnly].sort());
    expect(result.petition.formDetails?.signDate).toBe("(practice sample, not signed)");
    expect(result.petition.formDetails?.signName).toBe("");
    expect(result.petition.petitionerName).toBe(petition.petitionerName);
    expect(result.petition.respondentName).toBe(petition.respondentName);
    expect(result.petition.county).toBe(petition.county);
  }, 60_000);

  it("reads Dana's scanned PO-0100 with OCR and flags fewer than two stalking incidents", async () => {
    const result = await fromSample("dana-scan.pdf");
    expect(result.report.method).toBe("ocr");
    expect(result.report.recognized).toBe(true);
    expect(result.report.warnings.join(" ")).toMatch(/OCR/i);
    expect(ids(result.petition)).toEqual([...ids(danaPetition), "sign-and-date"].sort());
  }, 300000);

  it("rejects a corrupt PDF and a random file without throwing", async () => {
    const corrupt = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x00, 0x01]);
    const broken = await ingestBytes("broken.pdf", corrupt);
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.message).toMatch(/could not be read/i);
    const other = await ingestBytes("notes.txt", new TextEncoder().encode("hello"));
    expect(other.ok).toBe(false);
    if (!other.ok) expect(other.message).toMatch(/PDF, JPG, or PNG/);
  });

  it("rejects a file over 15 MB", async () => {
    const huge = new Uint8Array(15 * 1024 * 1024 + 1);
    huge.set([0x25, 0x50, 0x44, 0x46], 0);
    const result = await ingestBytes("big.pdf", huge);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/15 MB/);
  });
});

const officialDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../test/fixtures/po0100");

async function fromOfficial(name: string) {
  const bytes = new Uint8Array(readFileSync(resolve(officialDir, name)));
  const result = await ingestBytes(name, bytes);
  if (!result.ok) throw new Error(result.message);
  return result;
}

function denialIds(petition: Petition): string[] {
  return review(petition)
    .filter((flag) => flag.severity === "likely-denial")
    .map((flag) => flag.ruleId);
}

describe("official PO-0100 files", () => {
  it("reads the filled typed form and does not invent the old false denials", async () => {
    const result = await fromOfficial("po0100-filled-fictional.pdf");
    expect(result.report.method).not.toBe("ocr");
    expect(result.report.warnings.join(" ")).not.toMatch(/read as a scan/i);
    expect(result.report.warnings.join(" ")).toMatch(/text of the form/i);
    expect(result.report.recognized).toBe(true);
    expect(result.report.readCount).toBeGreaterThanOrEqual(5);
    expect(result.petition.county).toBe("Marion");
    expect(result.petition.petitionerName).toMatch(/Jordan Testcase/);
    expect(result.petition.respondentName).toMatch(/Riley Notreal/);
    expect(result.petition.respondentAge).toBe("38");
    expect(result.petition.grounds).toEqual(["stalking"]);
    expect(result.petition.relationship).toBe("not-family");
    expect(result.petition.venueRespondentLives).toBe(true);
    expect(result.petition.venuePetitionerLives).toBe(true);
    expect(result.petition.venueActHappened).toBe(false);
    expect(result.petition.acts).toEqual(expect.arrayContaining(["fear-of-harm", "stalking"]));
    expect(result.petition.incidents).toHaveLength(2);
    expect(result.petition.incidents[0]?.date).toMatch(/September 12, 2026/);
    expect(result.petition.incidents[0]?.timeOfDay).toMatch(/7:30/);
    expect(result.petition.incidents[0]?.place).toMatch(/Eastgate/);
    expect(result.petition.incidents[0]?.description).toMatch(/followed/i);
    expect(result.petition.incidents[1]?.date).toMatch(/September 27, 2026/);
    expect(result.petition.incidents[1]?.place).toMatch(/Example Street/);
    expect(result.petition.incidents[1]?.description).toMatch(/called the police/i);
    expect(result.petition.relief).toEqual(expect.arrayContaining(["no-violence-me", "no-contact"]));
    for (const ruleId of ["no-ground", "vague-time", "vague-acts", "venue-not-met"]) {
      expect(denialIds(result.petition)).not.toContain(ruleId);
    }
  });

  it("does not score the blank official form as a listed denial", async () => {
    const result = await fromOfficial("po0100-blank.pdf");
    expect(result.report.warnings.join(" ")).not.toMatch(/read as a scan/i);
    expect(result.report.recognized).toBe(false);
    expect(result.report.readCount).toBeLessThan(5);
    expect(ids(result.petition)).toEqual(["form-not-recognized"]);
    expect(denialIds(result.petition)).toEqual([]);
  });

  it("reads the image-only scan with OCR instead of calling it a text form", async () => {
    const result = await fromOfficial("po0100-filled-fictional-scan.pdf");
    expect(result.report.method).toBe("ocr");
    expect(result.report.warnings.join(" ")).toMatch(/picture|OCR/i);
    expect(result.report.warnings.join(" ")).not.toMatch(/read as a scan/i);
    for (const ruleId of ["no-ground", "vague-time", "vague-acts", "venue-not-met"]) {
      expect(denialIds(result.petition)).not.toContain(ruleId);
    }
    if (result.report.recognized) {
      expect(result.petition.grounds).toContain("stalking");
      expect(result.report.readCount).toBeGreaterThanOrEqual(5);
    } else {
      expect(ids(result.petition)).toEqual(["form-not-recognized"]);
    }
  }, 300000);
});
