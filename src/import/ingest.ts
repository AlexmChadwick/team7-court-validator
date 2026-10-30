import {
  mergeRecords,
  missingCoreLabels,
  parseTranscript,
  readingsFromRecord,
  recordToPetition,
  emptyRecord,
  keyFieldCount,
  type ReadField,
} from "./fields";
import type { ImportReport } from "./report";
import { detectKind, limitMessage, MAX_PAGES, type FileKind } from "./limits";
import { rasterizePdf, readPdf } from "./pdf-read";
import { isOlderBrowser } from "../lib/compat";

export interface ImportSuccess {
  ok: true;
  petitionLabel: string;
  petition: ReturnType<typeof recordToPetition>;
  report: ImportReport;
}

export interface ImportFailure {
  ok: false;
  message: string;
}

export type ImportResult = ImportSuccess | ImportFailure;

export interface IngestHooks {
  onStatus: (message: string) => void;
}

function methodOf(readings: ReadField[]): ImportReport["method"] {
  const used = new Set(readings.filter((field) => field.source !== "missing").map((field) => field.source));
  if (used.size > 1) return "mixed";
  if (used.has("form-field")) return "form-field";
  if (used.has("ocr")) return "ocr";
  return "text";
}

function readableTextLength(plain: string): number {
  return plain.replace(/---\s*page\s+\d+\s*---/gi, "").replace(/\s+/g, "").length;
}

function isPasswordError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message) : "";
  return name === "PasswordException" || /password/i.test(message);
}

export const DAMAGED_FILE_MESSAGE =
  "This file could not be read. It may be damaged. Try another copy, or answer the questions instead.";

export const OLD_BROWSER_MESSAGE =
  "This file could not be read in this browser. The browser may be out of date. Update Safari (or your browser), or open this page in a current Chrome or Firefox. You can also answer the questions instead.";

function isDamagedPdfError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("name" in error)) return false;
  const name = String(error.name);
  return name === "InvalidPDFException" || name === "FormatError";
}

export const OCR_UNSUPPORTED_MESSAGE =
  "Reading scans and photos needs a newer browser (Safari 16.4 or later, or a current Chrome or Firefox). Use a PDF with typed text, or answer the questions instead.";

export function readFailureMessage(error: unknown, olderBrowser: boolean = isOlderBrowser()): string {
  if (error && typeof error === "object" && "name" in error && error.name === "OcrUnsupportedError") {
    return OCR_UNSUPPORTED_MESSAGE;
  }
  if (!isDamagedPdfError(error) && olderBrowser) return OLD_BROWSER_MESSAGE;
  return DAMAGED_FILE_MESSAGE;
}

async function ocrBlobs(blobs: Blob[], hooks: IngestHooks): Promise<string> {
  const { recognizeImage } = await import("./ocr");
  const pages: string[] = [];
  for (let index = 0; index < blobs.length; index += 1) {
    hooks.onStatus(`Reading picture ${index + 1} of ${blobs.length}. OCR can misread words.`);
    const blob = blobs[index];
    if (!blob) continue;
    pages.push(await recognizeImage(blob, () => undefined));
  }
  return pages.join("\n");
}

export async function ingestBytes(
  fileName: string,
  bytes: Uint8Array,
  hooks: IngestHooks = { onStatus: () => undefined },
): Promise<ImportResult> {
  const limited = limitMessage(bytes.byteLength);
  if (limited) return { ok: false, message: limited };
  const kind: FileKind = detectKind(bytes, fileName);
  if (kind === "unknown") {
    return { ok: false, message: "Use a PDF, JPG, or PNG. Other file types are not read." };
  }
  if (kind === "heic") {
    return {
      ok: false,
      message: "This browser cannot read HEIC photos. Save the picture as a JPG or PNG and try again.",
    };
  }
  const warnings: string[] = [];
  try {
    if (kind === "png" || kind === "jpeg") {
      hooks.onStatus("Reading the picture on this device. OCR can misread words.");
      warnings.push("This picture was read with OCR. Check every line. A letter or number may be wrong.");
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const text = await ocrBlobs([new Blob([copy])], hooks);
      const record = parseTranscript(text);
      const readings = readingsFromRecord(record, "ocr");
      const petition = recordToPetition(record, "Uploaded petition", { trackReads: true });
      if (petition.formRecognized === false) {
        warnings.unshift("We could not recognize this as form PO-0100.");
      }
      return {
        ok: true,
        petitionLabel: petition.practiceLabel,
        petition,
        report: {
          fileName,
          readings,
          missing: missingCoreLabels(record),
          warnings,
          method: "ocr",
          recognized: petition.formRecognized !== false,
          readCount: keyFieldCount(record),
        },
      };
    }

    hooks.onStatus("Opening the PDF on this device.");
    const pdf = await readPdf(bytes);
    if (pdf.pages > MAX_PAGES) {
      return { ok: false, message: "This PDF has more than 20 pages. Split it and try the first part." };
    }
    const formCount = [...pdf.fields.present].filter((name) => (pdf.fields.values[name] ?? "").trim() !== "").length;
    let merged = mergeRecords(pdf.fields, pdf.text, "form-field", "text");
    const textLayerEmpty = readableTextLength(pdf.plainText) < 40;
    if (formCount === 0 && textLayerEmpty) {
      hooks.onStatus("This PDF has no text layer. Reading the pages as pictures.");
      warnings.push("This PDF was read as a picture. OCR can misread words.");
      const images = await rasterizePdf(bytes, (page, total) => {
        hooks.onStatus(`Rendering page ${page} of ${total} for OCR.`);
      });
      if (images.length > 0) {
        const ocrText = await ocrBlobs(images, hooks);
        const ocrRecord = parseTranscript(ocrText);
        merged = mergeRecords(merged.record, ocrRecord, "text", "ocr");
      } else {
        warnings.push("The picture could not be turned into text.");
      }
    } else if (formCount === 0) {
      warnings.push("No fillable fields were found. The text of the form was used instead.");
    }
    if (pdf.pages > 10 && textLayerEmpty) {
      warnings.push("Only the first 10 pages are read when a PDF has to be read as a picture.");
    }
    const petition = recordToPetition(merged.record, "Uploaded petition", { trackReads: true });
    if (petition.formRecognized === false) {
      warnings.unshift("We could not recognize this as form PO-0100.");
    }
    return {
      ok: true,
      petitionLabel: petition.practiceLabel,
      petition,
      report: {
        fileName,
        readings: merged.readings,
        missing: missingCoreLabels(merged.record),
        warnings,
        method: methodOf(merged.readings),
        recognized: petition.formRecognized !== false,
        readCount: keyFieldCount(merged.record),
      },
    };
  } catch (error) {
    if (isPasswordError(error)) {
      return {
        ok: false,
        message: "This PDF is password protected. Remove the password and try again. The file stays on this device.",
      };
    }
    // Local debugging only. The error stays in this browser's console and is not sent anywhere.
    console.error("[po-checker] file read failed", error);
    return { ok: false, message: readFailureMessage(error) };
  }
}

export { emptyRecord };
