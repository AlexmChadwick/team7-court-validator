export const MAX_BYTES = 15 * 1024 * 1024;
export const MAX_PAGES = 20;

const PDF = [0x25, 0x50, 0x44, 0x46];
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];

export type FileKind = "pdf" | "png" | "jpeg" | "heic" | "unknown";

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, index) => bytes[index] === byte);
}

export function detectKind(bytes: Uint8Array, name: string): FileKind {
  if (startsWith(bytes, PDF)) return "pdf";
  if (startsWith(bytes, PNG)) return "png";
  if (startsWith(bytes, JPEG)) return "jpeg";
  const brand = new TextDecoder().decode(bytes.slice(4, 16)).toLowerCase();
  if (brand.includes("heic") || brand.includes("heif") || name.toLowerCase().endsWith(".heic")) return "heic";
  return "unknown";
}

export function limitMessage(bytes: number): string | null {
  if (bytes > MAX_BYTES) return "This file is larger than 15 MB. Choose a smaller copy.";
  if (bytes === 0) return "This file is empty.";
  return null;
}
