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

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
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
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const str = item.str.trim();
      if (!str) continue;
      lines.push(str);
    }
  }
  const plainText = lines.join("\n");
  const pages = pdf.numPages;
  await closePdf(pdf);
  return {
    fields: { values, present },
    text: parseTranscript(plainText),
    plainText,
    pages,
  };
}

export async function rasterizePdf(data: Uint8Array, onPage: (page: number, total: number) => void): Promise<Blob[]> {
  if (typeof document === "undefined") return [];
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
