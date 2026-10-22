import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { review, ruleIds } from "../domain/engine";
import { caseyPetition, danaPetition, morganPetition, rileyPetition } from "../domain/samples";
import type { Petition } from "../domain/types";
import { writeSampleFixtures, SAMPLE_DIR } from "./build-fixtures";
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

describe("uploaded PO-0100 fixtures", () => {
  beforeAll(async () => {
    await writeSampleFixtures();
  }, 30000);

  it.each([
    ["dana.pdf", danaPetition],
    ["riley.pdf", rileyPetition],
    ["casey.pdf", caseyPetition],
    ["morgan.pdf", morganPetition],
    ["dana-flat.pdf", danaPetition],
  ] as const)("%s matches the practice petition flags", async (file, petition) => {
    const result = await fromSample(file);
    expect(ids(result.petition)).toEqual(ids(petition));
    if (file.endsWith("-flat.pdf")) {
      expect(result.report.method).not.toBe("form-field");
    } else {
      expect(result.report.readings.some((field) => field.source === "form-field")).toBe(true);
    }
  });

  it("reads Dana's scan and flags fewer than two stalking incidents", async () => {
    const result = await fromSample("dana-scan.png");
    expect(result.report.method).toBe("ocr");
    expect(result.report.warnings.join(" ")).toMatch(/OCR/i);
    expect(ids(result.petition)).toContain("stalking-under-two");
  }, 120000);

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
