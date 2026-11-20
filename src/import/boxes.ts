import type { FieldBox, ReadField } from "./fields";

export interface WordBox {
  text: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
  page: number;
}

export interface NamedBox extends FieldBox {
  name: string;
}

const WEAK_VALUES = new Set([
  "yes",
  "no",
  "both",
  "personal",
  "information-belief",
  "i-was-there",
  "someone-else",
]);

export function normalizeBox(x: number, y: number, w: number, h: number, page: number): FieldBox | undefined {
  if (![x, y, w, h].every((n) => Number.isFinite(n))) return undefined;
  if (w <= 0 || h <= 0) return undefined;
  const nx = Math.min(Math.max(x, 0), 1);
  const ny = Math.min(Math.max(y, 0), 1);
  const nw = Math.min(w, 1 - nx);
  const nh = Math.min(h, 1 - ny);
  if (nw <= 0 || nh <= 0) return undefined;
  const round = (n: number) => Math.round(n * 10000) / 10000;
  return { page, x: round(nx), y: round(ny), w: round(nw), h: round(nh) };
}

/** Convert a PDF user-space rect (origin at the bottom left) to a top-left 0-1 box. */
export function boxFromPdfRect(rect: number[], pageWidth: number, pageHeight: number, page: number): FieldBox | undefined {
  if (rect.length < 4 || !(pageWidth > 0) || !(pageHeight > 0)) return undefined;
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = rect;
  const left = Math.min(x1, x2) / pageWidth;
  const top = (pageHeight - Math.max(y1, y2)) / pageHeight;
  const w = Math.abs(x2 - x1) / pageWidth;
  const h = Math.abs(y2 - y1) / pageHeight;
  return normalizeBox(left, top, w, h, page);
}

export function unionBoxes(boxes: FieldBox[]): FieldBox | undefined {
  if (boxes.length === 0) return undefined;
  const page = boxes[0]?.page ?? 0;
  const same = boxes.filter((box) => box.page === page);
  if (same.length === 0) return undefined;
  const x = Math.min(...same.map((box) => box.x));
  const y = Math.min(...same.map((box) => box.y));
  const right = Math.max(...same.map((box) => box.x + box.w));
  const bottom = Math.max(...same.map((box) => box.y + box.h));
  return normalizeBox(x, y, right - x, bottom - y, page);
}

function compact(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Match tesseract (or annotation) word boxes to a field value. Skips short generic values like "yes". */
export function boxesForValue(value: string, words: WordBox[], page: number): FieldBox | undefined {
  const needle = compact(value);
  if (needle.length < 3 || WEAK_VALUES.has(needle)) return undefined;
  const hits = words
    .filter((word) => word.page === page)
    .filter((word) => {
      const text = compact(word.text);
      if (text.length < 2) return false;
      if (needle.includes(text)) return text.length >= 2;
      return text.length >= 4 && text.includes(needle);
    })
    .map((word) => normalizeBox(word.x, word.y, word.w, word.h, page))
    .filter((box): box is FieldBox => Boolean(box));
  return unionBoxes(hits);
}

export function attachBoxes(readings: ReadField[], words: WordBox[], named: NamedBox[] = []): ReadField[] {
  return readings.map((field) => {
    if (field.box) return field;
    const fromName = unionBoxes(named.filter((box) => box.name === field.name));
    if (fromName) return { ...field, box: fromName };
    if (!field.value.trim()) return field;
    const pages = [...new Set(words.map((word) => word.page))];
    for (const page of pages) {
      const fromValue = boxesForValue(field.value, words, page);
      if (fromValue) return { ...field, box: fromValue };
    }
    return field;
  });
}

export async function rotateBlob(blob: Blob, radians: number): Promise<Blob> {
  if (!radians || typeof document === "undefined") return blob;
  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = url;
    });
    const quarter = Math.round(radians / (Math.PI / 2));
    const swap = Math.abs(quarter) % 2 === 1;
    const canvas = document.createElement("canvas");
    canvas.width = swap ? image.height : image.width;
    canvas.height = swap ? image.width : image.height;
    const context = canvas.getContext("2d");
    if (!context) return blob;
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(radians);
    context.drawImage(image, -image.width / 2, -image.height / 2);
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, blob.type || "image/png"));
    canvas.width = 0;
    canvas.height = 0;
    return out ?? blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
