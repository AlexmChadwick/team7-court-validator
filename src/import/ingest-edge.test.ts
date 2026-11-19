import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { degrees, PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { danaPetition } from "../domain/samples";
import { SAMPLE_DIR } from "./build-fixtures";
import { DAMAGED_FILE_MESSAGE, ingestBytes, ONE_PICTURE_WARNING, TURNED_PAGES_WARNING } from "./ingest";
import { MAX_BYTES, TOO_MANY_PAGES_MESSAGE } from "./limits";
import { readPdf } from "./pdf-read";

const BLANK = "test/fixtures/po0100/po0100-blank.pdf";
const sample = (name: string) => new Uint8Array(readFileSync(resolve(SAMPLE_DIR, name)));

async function ingestOk(name: string, bytes: Uint8Array) {
  const result = await ingestBytes(name, bytes);
  if (!result.ok) throw new Error(result.message);
  return result;
}

/**
 * The official blank filled the way Acrobat's Prepare Form leaves it: generic field names
 * (Text1, Check Box1) placed on the printed lines. Positions are the blank form's own lines.
 */
async function acrobatFilled(flatten: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.load(readFileSync(BLANK));
  const form = doc.getForm();
  const page = doc.getPage(0);
  const text = (name: string, value: string, x: number, y: number, width: number) => {
    const field = form.createTextField(name);
    field.setText(value);
    field.addToPage(page, { x, y: y - 2, width, height: 13, borderWidth: 0 });
    field.setFontSize(10);
  };
  text("Text1", "Jordan Testcase", 95, 626, 200);
  text("Text2", "Riley Notreal", 95, 585, 200);
  text("Text3", "MARION", 150, 681, 80);
  text("Text4", "MARION SUPERIOR", 340, 709, 120);
  const stalking = form.createCheckBox("Check Box1");
  stalking.addToPage(page, { x: 127, y: 386, width: 9, height: 9, borderWidth: 0 });
  stalking.check();
  if (flatten) form.flatten();
  return new Uint8Array(await doc.save());
}

async function phonePhotoPdf(): Promise<Uint8Array> {
  const { execFileSync } = await import("node:child_process");
  const { mkdtempSync, readdirSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(resolve(tmpdir(), "po-phone-pdf-"));
  try {
    execFileSync(
      "pdftoppm",
      ["-png", "-gray", "-r", "120", "-f", "1", "-l", "1", resolve(SAMPLE_DIR, "dana-scan.pdf"), resolve(dir, "photo")],
      { stdio: "ignore" },
    );
    const pngName = readdirSync(dir).find((name) => name.endsWith(".png"));
    if (!pngName) throw new Error("The programmatic phone photo fixture was not created.");
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    const image = await doc.embedPng(readFileSync(resolve(dir, pngName)));
    page.drawImage(image, { x: 0, y: 0, width: 612, height: 792, xSkew: degrees(3) });
    return new Uint8Array(await doc.save());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = Array.from({ length: 256 }, (_, index) => index);
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + (s[i] ?? 0) + (key[i % key.length] ?? 0)) % 256;
    [s[i], s[j]] = [s[j] ?? 0, s[i] ?? 0];
  }
  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  data.forEach((byte, index) => {
    i = (i + 1) % 256;
    j = (j + (s[i] ?? 0)) % 256;
    [s[i], s[j]] = [s[j] ?? 0, s[i] ?? 0];
    out[index] = byte ^ (s[((s[i] ?? 0) + (s[j] ?? 0)) % 256] ?? 0);
  });
  return out;
}

/** A one-page PDF encrypted with the PDF standard security handler (RC4, revision 2). */
function encryptedPdf(userPassword: string): Uint8Array {
  const pad = Buffer.from("28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A", "hex");
  const padded = (password: string) => Buffer.concat([Buffer.from(password, "latin1"), pad]).subarray(0, 32);
  const md5 = (...parts: Uint8Array[]) => new Uint8Array(createHash("md5").update(Buffer.concat(parts)).digest());
  const id = Buffer.from("0123456789abcdef");
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-44);
  const owner = rc4(md5(padded("owner")).subarray(0, 5), padded(userPassword));
  const key = md5(padded(userPassword), owner, permissions, id).subarray(0, 5);
  const user = rc4(key, pad);
  const content = rc4(md5(key, Buffer.from([4, 0, 0, 0, 0])).subarray(0, 10), Buffer.from("BT /F1 12 Tf 72 720 Td (STATE OF INDIANA) Tj ET"));
  const hex = (data: Uint8Array) => Buffer.from(data).toString("hex");
  const objects = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>"),
    Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`), content, Buffer.from("\nendstream")]),
    Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),
    Buffer.from(`<< /Filter /Standard /V 1 /R 2 /O <${hex(owner)}> /U <${hex(user)}> /P -44 >>`),
  ];
  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n")];
  const offsets: number[] = [];
  let length = chunks[0]?.length ?? 0;
  objects.forEach((body, index) => {
    offsets.push(length);
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), body, Buffer.from("\nendobj\n")]);
    chunks.push(chunk);
    length += chunk.length;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)].join("");
  chunks.push(
    Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 6 0 R /ID [<${hex(id)}> <${hex(id)}>] >>\nstartxref\n${length}\n%%EOF\n`),
  );
  return new Uint8Array(Buffer.concat(chunks));
}

describe("a form filled in Acrobat", () => {
  it("reads typed fields on the blank form the same as a flattened copy", async () => {
    const filled = await ingestOk("acrobat.pdf", await acrobatFilled(false));
    const flattenedBytes = await acrobatFilled(true);
    const flat = await ingestOk("flattened.pdf", flattenedBytes);
    expect((await readPdf(flattenedBytes)).fields.present.size).toBe(0);
    for (const result of [filled, flat]) {
      expect(result.petition.petitionerName).toBe("Jordan Testcase");
      expect(result.petition.respondentName).toBe("Riley Notreal");
      expect(result.petition.county).toBe("Marion");
      expect(result.petition.formDetails?.courtName).toMatch(/MARION SUPERIOR/);
    }
    // A live check box is read. Flattening draws it as a shape with no text, so it is lost.
    expect(filled.petition.grounds).toEqual(["stalking"]);
    expect(flat.petition.grounds).toEqual([]);
    expect(filled.report.warnings.join(" ")).not.toMatch(/No fillable fields/);
    expect(flat.report.warnings.join(" ")).toMatch(/No fillable fields/);
  }, 60000);

  it("reads the values pdf.js keeps on the widget, not the empty parent field", async () => {
    const read = await readPdf(await acrobatFilled(false));
    expect(read.fields.values).toMatchObject({ Text1: "Jordan Testcase", "Check Box1": "yes" });
  }, 30000);
});

describe("password-protected PDFs", () => {
  it("asks for the password to be removed when one is needed to open the file", async () => {
    const result = await ingestBytes("locked.pdf", encryptedPdf("secret"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/password protected/);
  });

  it("keeps the password message when an encrypted PDF has no EOF marker", async () => {
    const complete = encryptedPdf("secret");
    const withoutEof = complete.slice(0, complete.length - "%%EOF\n".length);
    const result = await ingestBytes("locked-no-eof.pdf", withoutEof);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/password protected/);
  });

  it("opens a PDF that only has an owner password", async () => {
    const bytes = encryptedPdf("");
    expect((await readPdf(bytes)).plainText).toContain("STATE OF INDIANA");
    expect((await ingestBytes("owner-only.pdf", bytes)).ok).toBe(true);
  }, 60000);
});

describe("file edge cases", () => {
  it("reads a PDF with a byte-order mark before the header", async () => {
    const result = await ingestOk("bom.pdf", new Uint8Array([0xef, 0xbb, 0xbf, ...sample("dana.pdf")]));
    expect(result.report.recognized).toBe(true);
    expect(result.petition.petitionerName).toBe(danaPetition.petitionerName);
  }, 30000);

  it("turns away a long PDF before reading its pages", async () => {
    const doc = await PDFDocument.create();
    const source = await PDFDocument.load(sample("dana.pdf"));
    while (doc.getPageCount() < 24) for (const page of await doc.copyPages(source, source.getPageIndices())) doc.addPage(page);
    const bytes = new Uint8Array(await doc.save());
    const read = await readPdf(bytes, 20);
    expect(read.pages).toBe(24);
    expect(read.plainText).toBe("");
    const result = await ingestBytes("long.pdf", bytes);
    expect(result).toEqual({ ok: false, message: TOO_MANY_PAGES_MESSAGE });
  }, 30000);

  it("rejects truncated PDF garbage that cannot be opened as damaged", async () => {
    const complete = sample("dana.pdf");
    const truncated = complete.slice(0, 1000);
    await expect(ingestBytes("truncated-upload.pdf", truncated)).resolves.toEqual({
      ok: false,
      message: DAMAGED_FILE_MESSAGE,
    });
  });

  it("opens and reads a readable PDF even when %%EOF is missing or beyond the last 1024 bytes", async () => {
    const complete = sample("dana.pdf");
    const padded = new Uint8Array(complete.length + 2048);
    padded.set(complete);
    const result = await ingestBytes("padded-upload.pdf", padded);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.petition.petitionerName).toBe("Dana Morales");
    }

    const noEof = complete.slice(0, complete.length - 80);
    const result2 = await ingestBytes("no-eof.pdf", noEof);
    expect(result2.ok).toBe(true);
    if (result2.ok) {
      expect(result2.petition.petitionerName).toBe("Dana Morales");
    }
  });

  it("reports a PDF missing %%EOF as damaged when the read is empty", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([600, 800]);
    const bytes = new Uint8Array(await doc.save());
    const paddedBlank = new Uint8Array(bytes.length + 2048);
    paddedBlank.set(bytes);
    const result = await ingestBytes("empty-no-eof.pdf", paddedBlank);
    expect(result).toEqual({
      ok: false,
      message: DAMAGED_FILE_MESSAGE,
    });
  }, 30000);

  it("rejects an oversized encrypted PDF with the size limit before opening it", async () => {
    const locked = encryptedPdf("secret");
    const large = new Uint8Array(MAX_BYTES + 1);
    large.set(locked);
    expect(await ingestBytes("large-locked.pdf", large)).toEqual({
      ok: false,
      message: expect.stringMatching(/larger than 15 MB/),
    });
  });

  it("says what to do with a Word copy of the form", async () => {
    const result = await ingestBytes("PO-0100.docx", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 6, 0]));
    expect(result).toEqual({ ok: false, message: expect.stringMatching(/Word file/) });
  });
});

describe("scans that need OCR", () => {
  it("turns an upside-down scan before reading it", async () => {
    const doc = await PDFDocument.load(sample("dana-scan.pdf"));
    for (const page of doc.getPages()) page.setRotation(degrees(180));
    const result = await ingestOk("upside-down.pdf", new Uint8Array(await doc.save()));
    expect(result.report.method).toBe("ocr");
    expect(result.report.recognized).toBe(true);
    expect(result.report.warnings).toContain(TURNED_PAGES_WARNING);
    expect(result.petition.petitionerName).toBe(danaPetition.petitionerName);
    expect(result.petition.respondentName).toBe(danaPetition.respondentName);
  }, 300000);

  it("says OCR ran, and that the scan was hard to read, when it reads nothing", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    const result = await ingestOk("blank-scan.pdf", new Uint8Array(await doc.save()));
    expect(result.report.method).toBe("ocr");
    expect(result.report.warnings.join(" ")).toMatch(/hard to read/);
  }, 120000);

  it("explains that one photo holds only one page of the form", async () => {
    const { execFileSync } = await import("node:child_process");
    const { mkdtempSync, readdirSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const dir = mkdtempSync(resolve(tmpdir(), "po-photo-"));
    try {
      execFileSync("pdftoppm", ["-png", "-gray", "-r", "120", "-f", "1", "-l", "1", resolve(SAMPLE_DIR, "dana-scan.pdf"), resolve(dir, "p")]);
      const png = readdirSync(dir).find((name) => name.endsWith(".png")) ?? "";
      const result = await ingestOk("photo.png", new Uint8Array(readFileSync(resolve(dir, png))));
      expect(result.report.method).toBe("ocr");
      expect(result.petition.petitionerName).toBe(danaPetition.petitionerName);
      if (!result.report.recognized) expect(result.report.warnings).toContain(ONE_PICTURE_WARNING);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);

  it("reads a skewed phone photo that was converted to a PDF", async () => {
    const result = await ingestOk("phone-photo.pdf", await phonePhotoPdf());
    expect(result.report.method).toBe("ocr");
    expect(result.report.warnings.join(" ")).toMatch(/picture|OCR/i);
    expect(result.petition.petitionerName).toBe(danaPetition.petitionerName);
    expect(result.petition.respondentName).toBe(danaPetition.respondentName);
  }, 180000);
});
