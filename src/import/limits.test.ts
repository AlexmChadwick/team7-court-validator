import { describe, expect, it } from "vitest";
import { detectKind, hasPdfEndMarker, kindMessage, TOO_MANY_PAGES_MESSAGE, type FileKind } from "./limits";
import { TURNED_PAGES_WARNING, TURNED_PICTURE_WARNING, HARD_TO_READ_WARNING, ONE_PICTURE_WARNING } from "./ingest";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((part) => (typeof part === "string" ? [...new TextEncoder().encode(part)] : part)));

describe("file type detection", () => {
  it("finds a PDF header after a byte-order mark or mail headers, as pdf.js and Acrobat do", () => {
    expect(detectKind(bytes([0xef, 0xbb, 0xbf], "%PDF-1.7\n"), "a.pdf")).toBe("pdf");
    expect(detectKind(bytes("\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4"), "a.pdf")).toBe("pdf");
    expect(detectKind(bytes("x".repeat(2000), "%PDF-1.4"), "a.pdf")).toBe("unknown");
  });

  it("names the picture types it does not read", () => {
    const cases: [Uint8Array, string, FileKind][] = [
      [bytes("GIF89a"), "a.gif", "gif"],
      [bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "), "a.webp", "webp"],
      [bytes([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0]), "scan.tif", "tiff"],
      [bytes([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8]), "scan.tiff", "tiff"],
      [bytes("BM", [0, 0, 0, 0]), "a.bmp", "bmp"],
      [bytes([0, 0, 0, 0x18], "ftypheic", [0, 0, 0, 0]), "IMG_1.HEIC", "heic"],
    ];
    for (const [data, name, kind] of cases) expect(detectKind(data, name)).toBe(kind);
    expect(kindMessage("tiff")).toBe("This is a TIFF picture. Save it as a PDF, JPG, or PNG and try again.");
  });

  it("tells a Word file apart from other zip files", () => {
    expect(detectKind(bytes([0x50, 0x4b, 0x03, 0x04]), "po0100.docx")).toBe("word");
    expect(detectKind(bytes([0xd0, 0xcf, 0x11, 0xe0]), "petition.DOC")).toBe("word");
    expect(detectKind(bytes([0x50, 0x4b, 0x03, 0x04]), "photos.zip")).toBe("unknown");
    expect(kindMessage("word")).toMatch(/Save it as a PDF in Word/);
  });

  it("reads PDF, PNG, and JPEG", () => {
    expect(kindMessage("pdf")).toBeNull();
    expect(kindMessage("png")).toBeNull();
    expect(kindMessage("jpeg")).toBeNull();
    expect(kindMessage("unknown")).toMatch(/PDF, JPG, or PNG/);
  });

  it("recognizes complete PDFs without accepting a truncated upload", () => {
    expect(hasPdfEndMarker(bytes("%PDF-1.7\nbody\n%%EOF\n"))).toBe(true);
    expect(hasPdfEndMarker(bytes("%PDF-1.7\nbody\n%%EO"))).toBe(false);
    expect(hasPdfEndMarker(bytes("%PDF-1.7\nbody\n%%EOF\ntrailing bytes"))).toBe(true);
  });

  it("uses no em-dashes in user-facing copy", () => {
    const kinds: FileKind[] = ["heic", "gif", "webp", "tiff", "bmp", "word", "unknown"];
    const copy = [
      ...kinds.map((kind) => kindMessage(kind) ?? ""),
      TOO_MANY_PAGES_MESSAGE,
      TURNED_PAGES_WARNING,
      TURNED_PICTURE_WARNING,
      HARD_TO_READ_WARNING,
      ONE_PICTURE_WARNING,
    ];
    for (const text of copy) expect(text).not.toMatch(/—/);
  });
});
