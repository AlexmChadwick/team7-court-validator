export const MAX_BYTES = 15 * 1024 * 1024;
export const MAX_PAGES = 20;
/** Pages read with OCR when a PDF has no text layer. */
export const OCR_PAGE_LIMIT = 10;
/** pdf.js accepts a PDF whose header starts within the first 1024 bytes, as Acrobat does. */
const PDF_HEADER_WINDOW = 1024;

const PDF = [0x25, 0x50, 0x44, 0x46];
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];
const GIF = [0x47, 0x49, 0x46, 0x38];
const BMP = [0x42, 0x4d];
const TIFF_LE = [0x49, 0x49, 0x2a, 0x00];
const TIFF_BE = [0x4d, 0x4d, 0x00, 0x2a];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0];

export type FileKind = "pdf" | "png" | "jpeg" | "heic" | "gif" | "webp" | "tiff" | "bmp" | "word" | "unknown";

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const end = Math.min(bytes.length - PDF.length, PDF_HEADER_WINDOW);
  for (let offset = 0; offset <= end; offset += 1) {
    if (startsWith(bytes, PDF, offset)) return true;
  }
  return false;
}

export function detectKind(bytes: Uint8Array, name: string): FileKind {
  const lower = name.toLowerCase();
  if (startsWith(bytes, PNG)) return "png";
  if (startsWith(bytes, JPEG)) return "jpeg";
  if (hasPdfHeader(bytes)) return "pdf";
  const ascii = new TextDecoder().decode(bytes.slice(0, 16)).toLowerCase();
  const brand = ascii.slice(4, 16);
  if (brand.includes("heic") || brand.includes("heif") || lower.endsWith(".heic") || lower.endsWith(".heif")) return "heic";
  if (startsWith(bytes, GIF)) return "gif";
  if (ascii.startsWith("riff") && ascii.slice(8, 12) === "webp") return "webp";
  if (startsWith(bytes, TIFF_LE) || startsWith(bytes, TIFF_BE)) return "tiff";
  if (startsWith(bytes, BMP)) return "bmp";
  if ((startsWith(bytes, ZIP) && /\.(docx|docm|dotx)$/.test(lower)) || (startsWith(bytes, OLE) && /\.(doc|dot)$/.test(lower))) {
    return "word";
  }
  return "unknown";
}

const PICTURE_NAMES: Partial<Record<FileKind, string>> = {
  gif: "GIF",
  webp: "WebP",
  tiff: "TIFF",
  bmp: "BMP",
};

/** The message for a file type that is not read, or null when the type is read. */
export function kindMessage(kind: FileKind): string | null {
  if (kind === "pdf" || kind === "png" || kind === "jpeg") return null;
  if (kind === "heic") return "This browser cannot read HEIC photos. Save the picture as a JPG or PNG and try again.";
  if (kind === "word") return "This is a Word file. Save it as a PDF in Word, then open the PDF here.";
  const picture = PICTURE_NAMES[kind];
  if (picture) return `This is a ${picture} picture. Save it as a PDF, JPG, or PNG and try again.`;
  return "Use a PDF, JPG, or PNG. Other file types are not read.";
}

export function limitMessage(bytes: number): string | null {
  if (bytes > MAX_BYTES) return "This file is larger than 15 MB. Choose a smaller copy.";
  if (bytes === 0) return "This file is empty.";
  return null;
}

export const READER_NOT_LOADED_MESSAGE =
  "The file reader did not load. Check your connection, then try again. You can also answer the questions instead.";

export function hasPdfEndMarker(bytes: Uint8Array): boolean {
  const text = new TextDecoder().decode(bytes.slice(Math.max(0, bytes.length - 1024)));
  return /%%EOF/.test(text);
}

export const TOO_MANY_PAGES_MESSAGE = `This PDF has more than ${MAX_PAGES} pages. Split it and try the first part.`;
