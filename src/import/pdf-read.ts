import "../lib/compat";
import { PDFCheckBox, PDFDocument, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } from "pdf-lib";
import { parseTranscript, type FieldRecord } from "./fields";

export interface PdfRead {
  fields: FieldRecord;
  text: FieldRecord;
  plainText: string;
  pages: number;
}

function fieldValue(entry: object): string {
  const record = entry as { value?: unknown; fieldValue?: unknown };
  const raw = record.value ?? record.fieldValue ?? "";
  if (typeof raw === "boolean") return raw ? "yes" : "no";
  if (Array.isArray(raw)) return raw.map((item) => String(item)).join(" ").trim();
  return String(raw ?? "").trim();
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
}

function linesFromItems(items: PositionedText[]): string[] {
  const positioned = items
    .filter((item) => item.str.trim().length > 0)
    .map((item) => ({
      str: item.str,
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
    }));
  positioned.sort((a, b) => b.y - a.y || a.x - b.x);
  const grouped: { y: number; parts: { x: number; str: string }[] }[] = [];
  for (const item of positioned) {
    const last = grouped[grouped.length - 1];
    if (last && Math.abs(last.y - item.y) <= 2) {
      last.parts.push({ x: item.x, str: item.str });
    } else {
      grouped.push({ y: item.y, parts: [{ x: item.x, str: item.str }] });
    }
  }
  return grouped.map((line) =>
    line.parts
      .sort((a, b) => a.x - b.x)
      .map((part) => part.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

interface AnnotationLike {
  subtype?: string;
  rect?: number[];
  contentsObj?: { str?: string };
  contents?: string;
  textContent?: string[];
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
        "8",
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

export async function readPdf(data: Uint8Array): Promise<PdfRead> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: copyBytes(data),
    useSystemFonts: true,
  });
  const pdf = await task.promise;
  const values: Record<string, string> = {};
  const present = new Set<string>();
  const fieldMap = await pdf.getFieldObjects();
  if (fieldMap) {
    for (const [name, entries] of fieldMap.entries()) {
      const first = entries[0];
      if (!first) continue;
      values[name] = fieldValue(first);
      present.add(name);
    }
  }
  const lines: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageItems: PositionedText[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      pageItems.push({ str: item.str, transform: item.transform });
    }
    try {
      const annotations = (await page.getAnnotations()) as AnnotationLike[];
      pageItems.push(...annotationText(annotations));
    } catch {
      // A page with unreadable annotations still has its printed text.
    }
    lines.push(...linesFromItems(pageItems));
    lines.push(`--- page ${pageNumber} ---`);
  }
  const plainText = lines.join("\n");
  const pages = pdf.numPages;
  await closePdf(pdf);
  const formFields = present.size > 0 ? { values, present } : await readAcroForm(data);
  return {
    fields: formFields,
    text: parseTranscript(plainText),
    plainText,
    pages,
  };
}

export async function rasterizePdf(data: Uint8Array, onPage: (page: number, total: number) => void): Promise<Blob[]> {
  if (typeof document === "undefined") return rasterizeInNode(data);
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: copyBytes(data), useSystemFonts: true }).promise;
  const blobs: Blob[] = [];
  const total = Math.min(pdf.numPages, 10);
  for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
    onPage(pageNumber, total);
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) continue;
    await page.render({ canvasContext: context, canvas, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) blobs.push(blob);
  }
  await closePdf(pdf);
  return blobs;
}
