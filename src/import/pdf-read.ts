import "../lib/compat";
import { parseTranscript, type FieldRecord } from "./fields";
import { boxFromPdfRect, type NamedBox } from "./boxes";
import { OCR_PAGE_LIMIT } from "./limits";

export interface PdfRead {
  boxes: NamedBox[];
  fields: FieldRecord;
  text: FieldRecord;
  plainText: string;
  pages: number;
}

interface FieldEntry {
  value?: unknown;
  fieldValue?: unknown;
  type?: string;
  kidIds?: unknown;
}

function fieldValue(entry: object): string {
  const record = entry as FieldEntry;
  const raw = record.value ?? record.fieldValue ?? "";
  if (record.type === "checkbox") return raw !== "" && raw !== "Off" && raw !== false ? "yes" : "no";
  if (typeof raw === "boolean") return raw ? "yes" : "no";
  if (Array.isArray(raw)) return raw.map((item) => String(item)).join(" ").trim();
  return String(raw ?? "").trim();
}

/**
 * pdf.js lists a field's parent (which holds only kidIds) before its widgets, and Acrobat
 * stores the typed value on the widget. Read the first entry that carries a value.
 */
export function fieldEntryValue(entries: readonly object[]): string | null {
  const withValue = entries.filter((entry) => {
    const record = entry as FieldEntry;
    return record.value !== undefined || record.fieldValue !== undefined;
  });
  if (withValue.length === 0) return entries.length > 0 ? "" : null;
  const filled = withValue.find((entry) => fieldValue(entry) !== "" && fieldValue(entry) !== "no");
  return fieldValue(filled ?? withValue[0] as object);
}

function copyBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

async function closePdf(pdf: object): Promise<void> {
  const closable = pdf as { destroy?: () => Promise<void>; cleanup?: () => Promise<void> };
  if (typeof closable.destroy === "function") await closable.destroy();
  else if (typeof closable.cleanup === "function") await closable.cleanup();
}

interface PositionedText {
  str: string;
  transform: number[];
  width?: number;
}

interface LinePart {
  x: number;
  str: string;
  width: number;
}

const BLANK_RUN = /_{3,}/g;

/**
 * Text typed in an Acrobat field or text box sits on top of the printed blank line, so it
 * would read as "______, Jordan Example". Put each typed part into the run of underscores
 * it covers instead: "Jordan Example,".
 */
export function fillBlanks(parts: readonly LinePart[]): string {
  const sorted = [...parts].sort((a, b) => a.x - b.x);
  const fills = new Map<LinePart, Map<number, string[]>>();
  const used = new Set<LinePart>();
  for (const typed of sorted) {
    if (/_{3,}/.test(typed.str)) continue;
    const host = sorted.find(
      (part) => part !== typed && part.width > 0 && /_{3,}/.test(part.str) && typed.x >= part.x && typed.x < part.x + part.width - 1,
    );
    if (!host) continue;
    const runs = [...host.str.matchAll(BLANK_RUN)].map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length }));
    const at = ((typed.x - host.x) / host.width) * host.str.length;
    let chosen = 0;
    let distance = Number.POSITIVE_INFINITY;
    runs.forEach((run, index) => {
      const gap = at < run.start ? run.start - at : at > run.end ? at - run.end : 0;
      if (gap < distance) {
        distance = gap;
        chosen = index;
      }
    });
    const byRun = fills.get(host) ?? new Map<number, string[]>();
    byRun.set(chosen, [...(byRun.get(chosen) ?? []), typed.str]);
    fills.set(host, byRun);
    used.add(typed);
  }
  return sorted
    .filter((part) => !used.has(part))
    .map((part) => {
      const byRun = fills.get(part);
      if (!byRun) return part.str;
      let index = 0;
      return part.str.replace(BLANK_RUN, (run, offset: number, whole: string) => {
        const typed = byRun.get(index);
        index += 1;
        if (!typed) return run;
        const after = whole.charAt(offset + run.length);
        return ` ${typed.join(" ")}${/^[,;.)]?$/.test(after) ? "" : " "}`;
      });
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function linesFromItems(items: PositionedText[]): string[] {
  const positioned = items
    .filter((item) => item.str.trim().length > 0)
    .map((item) => ({
      str: item.str,
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
      width: item.width ?? 0,
    }));
  positioned.sort((a, b) => b.y - a.y || a.x - b.x);
  const grouped: { y: number; parts: LinePart[] }[] = [];
  for (const item of positioned) {
    const last = grouped[grouped.length - 1];
    if (last && Math.abs(last.y - item.y) <= 2) {
      last.parts.push({ x: item.x, str: item.str, width: item.width });
    } else {
      grouped.push({ y: item.y, parts: [{ x: item.x, str: item.str, width: item.width }] });
    }
  }
  return grouped.map((line) => fillBlanks(line.parts));
}

interface AnnotationLike {
  subtype?: string;
  rect?: number[];
  contentsObj?: { str?: string };
  contents?: string;
  textContent?: string[];
  fieldName?: string;
  fieldType?: string;
  fieldValue?: unknown;
  checkBox?: boolean;
  radioButton?: boolean;
  exportValue?: string;
  buttonValue?: string;
}

/**
 * Text typed onto a flat PDF in Acrobat (Fill & Sign, Add Text, or a form field
 * Acrobat added) lives in annotations, not in the page text. Each one is placed
 * at its rectangle so it lines up with the form line it was typed on.
 */
export function annotationText(annotations: readonly AnnotationLike[]): PositionedText[] {
  const out: PositionedText[] = [];
  for (const annotation of annotations) {
    const rect = annotation.rect;
    if (!rect || rect.length < 4) continue;
    const [x1 = 0, y1 = 0, , y2 = 0] = rect;
    let text = "";
    if (annotation.subtype === "FreeText") {
      text =
        (annotation.textContent?.join("\n") ?? "") ||
        annotation.contentsObj?.str ||
        annotation.contents ||
        "";
    } else if (annotation.subtype === "Widget" && annotation.fieldType === "Tx") {
      text = typeof annotation.fieldValue === "string" ? annotation.fieldValue : "";
    } else if (annotation.subtype === "Widget" && annotation.fieldType === "Btn" && (annotation.checkBox || annotation.radioButton)) {
      const value = annotation.fieldValue;
      const on = annotation.radioButton
        ? value !== undefined && value !== null && value === annotation.buttonValue
        : value !== undefined && value !== null && value !== "Off" && value !== false && value !== "";
      text = on ? "X" : "";
    }
    const parts = text.split(/\r?\n/).filter((part) => part.trim().length > 0);
    if (parts.length === 0) continue;
    const step = Math.max(8, (y2 - y1) / parts.length);
    parts.forEach((part, index) => {
      const y = parts.length === 1 ? y1 + Math.min(3, (y2 - y1) / 4) : y2 - step * (index + 1) + 2;
      out.push({ str: part, transform: [1, 0, 0, 1, x1, y] });
    });
  }
  return out;
}

async function readAcroForm(data: Uint8Array): Promise<FieldRecord> {
  const values: Record<string, string> = {};
  const present = new Set<string>();
  try {
    const { PDFCheckBox, PDFDocument, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } =
      await import("pdf-lib");
    const doc = await PDFDocument.load(data, { ignoreEncryption: true, updateMetadata: false });
    for (const field of doc.getForm().getFields()) {
      const name = field.getName();
      let value = "";
      if (field instanceof PDFTextField) value = field.getText() ?? "";
      else if (field instanceof PDFCheckBox) value = field.isChecked() ? "yes" : "no";
      else if (field instanceof PDFDropdown || field instanceof PDFOptionList) value = field.getSelected().join(" ");
      else if (field instanceof PDFRadioGroup) value = field.getSelected() ?? "";
      values[name] = value.trim();
      present.add(name);
    }
  } catch {
    return { values, present };
  }
  return { values, present };
}

async function rasterizeInNode(data: Uint8Array): Promise<Blob[]> {
  if (typeof process === "undefined" || !process.versions?.node) return [];
  try {
    const fs = await import(/* @vite-ignore */ "node:fs");
    const os = await import(/* @vite-ignore */ "node:os");
    const path = await import(/* @vite-ignore */ "node:path");
    const child = await import(/* @vite-ignore */ "node:child_process");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "po-ocr-"));
    try {
      const input = path.join(dir, "in.pdf");
      fs.writeFileSync(input, data);
      const rendered = child.spawnSync("pdftoppm", [
        "-png",
        "-r",
        "120",
        "-f",
        "1",
        "-l",
        String(OCR_PAGE_LIMIT),
        input,
        path.join(dir, "page"),
      ]);
      if (rendered.status !== 0) return [];
      const files = fs.readdirSync(dir).filter((name) => name.endsWith(".png")).sort();
      return files.map((name) => {
        const bytes = fs.readFileSync(path.join(dir, name));
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        return new Blob([copy]);
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    return [];
  }
}

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    // Vite builds src/import/pdf-worker.ts (pdf.js worker plus src/lib/compat.ts) to a same-origin file.
    const { default: workerUrl } = await import("./pdf-worker?worker&url");
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  } else {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      import.meta.url,
    ).href;
  }
  return pdfjs;
}

/**
 * Reads the form fields and text of a PDF. When it has more than maxPages pages, only the
 * page count is returned, so a very long file is turned away without reading every page.
 */
export async function readPdf(data: Uint8Array, maxPages: number = Number.POSITIVE_INFINITY): Promise<PdfRead> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: copyBytes(data),
    useSystemFonts: true,
  });
  const pdf = await task.promise;
  const values: Record<string, string> = {};
  const present = new Set<string>();
  const lines: string[] = [];
  const pages = pdf.numPages;
  const boxes: NamedBox[] = [];
  try {
    if (pages > maxPages) {
      return { fields: { values, present }, text: { values: {}, present: new Set() }, plainText: "", pages, boxes: [] };
    }
    const fieldMap = await pdf.getFieldObjects();
    if (fieldMap) {
      for (const [name, entries] of fieldMap.entries()) {
        const value = fieldEntryValue(entries);
        if (value === null) continue;
        values[name] = value;
        present.add(name);
      }
    }
    for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const pageItems: PositionedText[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        pageItems.push({ str: item.str, transform: item.transform, width: item.width });
      }
      try {
        const annotations = (await page.getAnnotations()) as AnnotationLike[];
        pageItems.push(...annotationText(annotations));
        for (const annotation of annotations) {
          const name = annotation.fieldName;
          if (!name || annotation.subtype !== "Widget" || !annotation.rect) continue;
          const box = boxFromPdfRect(annotation.rect, viewport.width, viewport.height, pageNumber - 1);
          if (box) boxes.push({ ...box, name });
        }
      } catch {
        // A page with unreadable annotations still has its printed text.
      }
      lines.push(...linesFromItems(pageItems));
      lines.push(`--- page ${pageNumber} ---`);
    }
  } finally {
    await closePdf(pdf);
  }
  const plainText = lines.join("\n");
  const formFields = present.size > 0 ? { values, present } : await readAcroForm(data);
  return {
    fields: formFields,
    text: parseTranscript(plainText),
    plainText,
    pages,
    boxes,
  };
}

export const MAX_CANVAS_PIXELS = 4096 * 4096;
const RENDER_SCALE = 2;

/** Scale for rendering a page for OCR: 2x for a normal page, less for a poster-size scan. */
export function renderScale(width: number, height: number): number {
  const area = width * height * RENDER_SCALE * RENDER_SCALE;
  if (!(area > MAX_CANVAS_PIXELS)) return RENDER_SCALE;
  return RENDER_SCALE * Math.sqrt(MAX_CANVAS_PIXELS / area) * 0.99;
}

export async function rasterizePdf(data: Uint8Array, onPage: (page: number, total: number) => void): Promise<Blob[]> {
  if (typeof document === "undefined") return rasterizeInNode(data);
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: copyBytes(data), useSystemFonts: true }).promise;
  const blobs: Blob[] = [];
  const total = Math.min(pdf.numPages, OCR_PAGE_LIMIT);
  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      onPage(pageNumber, total);
      const page = await pdf.getPage(pageNumber);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: renderScale(natural.width, natural.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) continue;
      await page.render({ canvasContext: context, canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      // Free the pixels now. Safari keeps a detached canvas's memory until it is resized.
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
      if (blob) blobs.push(blob);
    }
  } finally {
    await closePdf(pdf);
  }
  return blobs;
}
