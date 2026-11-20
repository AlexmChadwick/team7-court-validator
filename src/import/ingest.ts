import {
  mergeRecords,
  missingCoreLabels,
  parseTranscript,
  readingsFromRecord,
  recordToPetition,
  emptyRecord,
  keyFieldCount,
  type FieldRecord,
  type ReadField,
} from "./fields";
import { attachBoxes, rotateBlob, type NamedBox, type WordBox } from "./boxes";
import { looksHandwritten } from "./handwriting";
import type { ImportReport } from "./report";
import {
  detectKind,
  hasPdfEndMarker,
  kindMessage,
  limitMessage,
  MAX_PAGES,
  OCR_PAGE_LIMIT,
  TOO_MANY_PAGES_MESSAGE,
  READER_NOT_LOADED_MESSAGE,
  type FileKind,
} from "./limits";
import { isOlderBrowser } from "../lib/compat";
import { readerRecord } from "../form/po0100-read";

export interface ImportPage {
  blob: Blob;
  words: WordBox[];
  fieldBoxes: NamedBox[];
}

export interface ImportSuccess {
  ok: true;
  petitionLabel: string;
  petition: ReturnType<typeof recordToPetition>;
  report: ImportReport;
  record: FieldRecord;
  pages: ImportPage[];
  looksHandwritten: boolean;
  /** When true, the browser should rasterize the original PDF for the confirm view. */
  needPageImages: boolean;
  pdfBytes?: Uint8Array;
  fieldBoxes: NamedBox[];
}

export interface ImportFailure {
  ok: false;
  message: string;
}

export type ImportResult = ImportSuccess | ImportFailure;

export interface IngestHooks {
  onStatus: (message: string) => void;
}

function methodOf(readings: ReadField[], ranOcr: boolean): ImportReport["method"] {
  const used = new Set(readings.filter((field) => field.source !== "missing").map((field) => field.source));
  if (used.size > 1) return "mixed";
  if (used.has("form-field")) return "form-field";
  if (used.has("ai")) return "ai";
  if (used.has("ocr")) return "ocr";
  // OCR ran but read nothing: still say it was read as a picture, not as typed text.
  return ranOcr ? "ocr" : "text";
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

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function readFailureMessage(
  error: unknown,
  olderBrowser: boolean = isOlderBrowser(),
  offline: boolean = isOffline(),
): string {
  if (error && typeof error === "object" && "name" in error && error.name === "OcrUnsupportedError") {
    return OCR_UNSUPPORTED_MESSAGE;
  }
  if (!isDamagedPdfError(error) && offline) return READER_NOT_LOADED_MESSAGE;
  if (!isDamagedPdfError(error) && olderBrowser) return OLD_BROWSER_MESSAGE;
  return DAMAGED_FILE_MESSAGE;
}

export const TURNED_PAGES_WARNING = "Some pages were sideways or upside down. They were turned before reading.";
export const TURNED_PICTURE_WARNING = "The picture was sideways or upside down. It was turned before reading.";
export const HARD_TO_READ_WARNING =
  "The picture was hard to read. A straight, sharp, evenly lit scan or photo reads better.";
export const ONE_PICTURE_WARNING =
  "Only one picture was read. The form has several pages, so a PDF with every page reads more of it.";

interface OcrRead {
  text: string;
  warnings: string[];
  pages: ImportPage[];
  looksHandwritten: boolean;
}

async function ocrBlobs(blobs: Blob[], hooks: IngestHooks): Promise<OcrRead> {
  const { openOcrSession, UPRIGHT_CONFIDENCE } = await import("./ocr");
  const session = await openOcrSession();
  const texts: string[] = [];
  const pages: ImportPage[] = [];
  const scores: { confidence: number; text: string }[] = [];
  let turned = false;
  let readable = false;
  try {
    for (let index = 0; index < blobs.length; index += 1) {
      hooks.onStatus(`Reading picture ${index + 1} of ${blobs.length}. OCR can misread words.`);
      const blob = blobs[index];
      if (!blob) continue;
      const page = await session.read(blob);
      scores.push({ confidence: page.confidence, text: page.text });
      if (page.confidence >= UPRIGHT_CONFIDENCE) {
        readable = true;
        if (page.turned !== 0) turned = true;
      }
      texts.push(page.text);
      const display = page.turned ? await rotateBlob(blob, page.turned).catch(() => blob) : blob;
      pages.push({
        blob: display,
        words: page.words.map((word) => ({ ...word, page: index })),
        fieldBoxes: [],
      });
    }
  } finally {
    await session.close();
  }
  const warnings: string[] = [];
  if (turned) warnings.push(blobs.length === 1 ? TURNED_PICTURE_WARNING : TURNED_PAGES_WARNING);
  if (!readable) warnings.push(HARD_TO_READ_WARNING);
  return { text: texts.join("\n"), warnings, pages, looksHandwritten: looksHandwritten(scores) };
}

export async function ingestBytes(
  fileName: string,
  bytes: Uint8Array,
  hooks: IngestHooks = { onStatus: () => undefined },
): Promise<ImportResult> {
  const limited = limitMessage(bytes.byteLength);
  if (limited) return { ok: false, message: limited };
  const kind: FileKind = detectKind(bytes, fileName);
  const unread = kindMessage(kind);
  if (unread) return { ok: false, message: unread };
  const warnings: string[] = [];
  try {
    if (kind === "png" || kind === "jpeg") {
      hooks.onStatus("Reading the picture on this device. OCR can misread words.");
      warnings.push("This picture was read with OCR. Check every line. A letter or number may be wrong.");
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const ocr = await ocrBlobs([new Blob([copy])], hooks);
      warnings.push(...ocr.warnings);
      const record = parseTranscript(ocr.text);
      const readings = attachBoxes(readingsFromRecord(record, "ocr"), ocr.pages.flatMap((page) => page.words));
      const petition = recordToPetition(record, "Uploaded petition", { trackReads: true });
      if (petition.formRecognized === false) {
        warnings.unshift("We could not recognize this as form PO-0100.");
        warnings.push(ONE_PICTURE_WARNING);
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
        record,
        pages: ocr.pages,
        looksHandwritten: ocr.looksHandwritten,
        needPageImages: false,
        fieldBoxes: [],
      };
    }

    const hasMarker = hasPdfEndMarker(bytes);
    let importPages: ImportPage[] = [];
    let handwritten = false;
    hooks.onStatus("Opening the PDF on this device.");
    const { rasterizePdf, readPdf } = await import("./pdf-read");
    const pdf = await readPdf(bytes, MAX_PAGES);
    const fieldBoxes = pdf.boxes ?? [];
    if (pdf.pages > MAX_PAGES) return { ok: false, message: TOO_MANY_PAGES_MESSAGE };
    const formCount = [...pdf.fields.present].filter((name) => (pdf.fields.values[name] ?? "").trim() !== "").length;
    // A PO-0100 filled by this app names its fields after the paper lines. Map them to the reader's names.
    let merged = mergeRecords(readerRecord(pdf.fields), pdf.text, "form-field", "text");
    const textLayerEmpty = readableTextLength(pdf.plainText) < 40;
    let ranOcr = false;
    let ocrText = "";
    if (formCount === 0 && textLayerEmpty) {
      hooks.onStatus("This PDF has no text layer. Reading the pages as pictures.");
      warnings.push("This PDF was read as a picture. OCR can misread words.");
      const images = await rasterizePdf(bytes, (page, total) => {
        hooks.onStatus(`Rendering page ${page} of ${total} for OCR.`);
      });
      if (images.length > 0) {
        ranOcr = true;
        const ocr = await ocrBlobs(images, hooks);
        ocrText = ocr.text;
        warnings.push(...ocr.warnings);
        const ocrRecord = parseTranscript(ocr.text);
        merged = mergeRecords(merged.record, ocrRecord, "text", "ocr");
        importPages = ocr.pages;
        handwritten = ocr.looksHandwritten;
      } else {
        warnings.push("The picture could not be turned into text.");
      }
    } else if (formCount === 0) {
      warnings.push("No fillable fields were found. The text of the form was used instead.");
    }
    const readIsEmpty =
      pdf.pages === 0 ||
      (formCount === 0 &&
        readableTextLength(pdf.plainText) === 0 &&
        (!ranOcr || readableTextLength(ocrText) === 0));

    if (!hasMarker && readIsEmpty) {
      return { ok: false, message: DAMAGED_FILE_MESSAGE };
    }
    if (pdf.pages > OCR_PAGE_LIMIT && textLayerEmpty) {
      warnings.push(`Only the first ${OCR_PAGE_LIMIT} pages are read when a PDF has to be read as a picture.`);
    }
    const petition = recordToPetition(merged.record, "Uploaded petition", { trackReads: true });
    if (petition.formRecognized === false) {
      warnings.unshift("We could not recognize this as form PO-0100.");
    }
    const wordBoxes = importPages.flatMap((page) => page.words);
    const readings = attachBoxes(merged.readings, wordBoxes, fieldBoxes);
    return {
      ok: true,
      petitionLabel: petition.practiceLabel,
      petition,
      report: {
        fileName,
        readings,
        missing: missingCoreLabels(merged.record),
        warnings,
        method: methodOf(readings, ranOcr),
        recognized: petition.formRecognized !== false,
        readCount: keyFieldCount(merged.record),
      },
      record: merged.record,
      pages: importPages,
      looksHandwritten: handwritten,
      needPageImages: importPages.length === 0,
      pdfBytes: importPages.length === 0 ? bytes : undefined,
      fieldBoxes,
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
