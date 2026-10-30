function asset(path: string): string {
  if (typeof window === "undefined") {
    return new URL(`../../public${path}`, import.meta.url).pathname;
  }
  return path;
}

// Smallest module that uses a WebAssembly SIMD instruction. The OCR engine is built for SIMD,
// which Safari added in 16.4. Validating does not compile or run code, so the CSP allows it.
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);

export class OcrUnsupportedError extends Error {
  constructor() {
    super("This browser cannot run the OCR engine (WebAssembly SIMD is missing).");
    this.name = "OcrUnsupportedError";
  }
}

export function canRunOcr(): boolean {
  try {
    return typeof WebAssembly === "object" && WebAssembly.validate(SIMD_PROBE);
  } catch {
    return false;
  }
}

export async function recognizeImage(
  image: Blob | File,
  onProgress: (progress: number) => void,
): Promise<string> {
  const logger = (message: { status: string; progress?: number }) => {
    if (message.status === "recognizing text" && typeof message.progress === "number") {
      onProgress(message.progress);
    }
  };
  const browser = typeof window !== "undefined";
  if (browser && !canRunOcr()) throw new OcrUnsupportedError();
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(
    "eng",
    1,
    browser
      ? {
          workerPath: "/tesseract/worker.min.js",
          corePath: "/tesseract/tesseract-core-simd-lstm.wasm.js",
          langPath: "/tesseract",
          workerBlobURL: false,
          gzip: true,
          cacheMethod: "none",
          logger,
        }
      : {
          langPath: asset("/tesseract"),
          gzip: true,
          cacheMethod: "none",
          logger,
        },
  );
  try {
    const source =
      typeof window === "undefined" ? Buffer.from(await image.arrayBuffer()) : image;
    const result = await worker.recognize(source);
    return result.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}
