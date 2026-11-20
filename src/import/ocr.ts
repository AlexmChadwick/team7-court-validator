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

// Tesseract scores an upright page of typed text near 90 and a sideways or upside-down page
// near 40, so a page under this score is tried again at the other quarter turns.
export const UPRIGHT_CONFIDENCE = 60;
// A page with less text than this is treated as blank and is not turned.
const MIN_TEXT_FOR_TURNING = 20;
// Sideways or upside-down typed text still scores 30 to 45. Noise, handwriting, or a dark
// photo scores near 10 at every turn, so turning it only costs time.
export const TURNABLE_CONFIDENCE = 20;
// After this many pages that read badly at every turn, the file is hard to read (noise,
// handwriting, a photo), not turned, so later pages are read once to keep OCR fast.
export const MAX_FAILED_TURN_SEARCHES = 2;
export const QUARTER_TURNS = [0, Math.PI, Math.PI / 2, -Math.PI / 2] as const;

export interface OcrWord {
  text: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OcrPage {
  text: string;
  confidence: number;
  /** Radians the page was turned before it read well. 0 when it was upright. */
  turned: number;
  words: OcrWord[];
}

export interface OcrSession {
  read(image: Blob | File): Promise<OcrPage>;
  close(): Promise<void>;
}

/** Turns to try for one page: the turn that worked on the last page first, then the rest. */
export function turnOrder(preferred: number): number[] {
  return [preferred, ...QUARTER_TURNS.filter((turn) => turn !== preferred)];
}

/** True when trying the other quarter turns cannot help this read. */
export function readsUpright(page: Pick<OcrPage, "text" | "confidence">): boolean {
  if (page.confidence >= UPRIGHT_CONFIDENCE) return true;
  if (page.confidence < TURNABLE_CONFIDENCE) return true;
  return page.text.replace(/\s+/g, "").length < MIN_TEXT_FOR_TURNING;
}

/**
 * One OCR engine for every page of a file. Starting the engine loads the English model,
 * so reusing it is much faster than starting one per page.
 */
export async function openOcrSession(onProgress: (progress: number) => void = () => undefined): Promise<OcrSession> {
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
  let preferred = 0;
  let failedSearches = 0;
  return {
    async read(image) {
      const source = browser ? image : Buffer.from(await image.arrayBuffer());
      let best: OcrPage | null = null;
      const turns = failedSearches >= MAX_FAILED_TURN_SEARCHES ? [preferred] : turnOrder(preferred);
      for (const turn of turns) {
        const result = await worker.recognize(source, { rotateRadians: turn });
        const page: OcrPage = {
          text: result.data.text ?? "",
          confidence: result.data.confidence ?? 0,
          turned: turn,
          words: wordsFromTesseract({ words: (result.data as TesseractData).words }),
        };
        if (!best || page.confidence > best.confidence) best = page;
        if (readsUpright(page)) break;
      }
      if (!best) return { text: "", confidence: 0, turned: 0, words: [] };
      if (best.confidence >= UPRIGHT_CONFIDENCE) {
        preferred = best.turned;
        return best;
      }
      if (turns.length > 1 && !readsUpright(best)) failedSearches += 1;
      return best;
    },
    async close() {
      await worker.terminate();
    },
  };
}

interface TesseractWord {
  text?: string;
  confidence?: number;
  bbox?: { x0?: number; y0?: number; x1?: number; y1?: number };
}

interface TesseractData {
  words?: TesseractWord[];
}

export function wordsFromTesseract(data: TesseractData | { words?: TesseractWord[] }, pageWidth = 0, pageHeight = 0): OcrWord[] {
  const words = ("words" in data ? data.words : undefined) ?? [];
  const maxX = Math.max(pageWidth, ...words.map((word) => word.bbox?.x1 ?? 0), 1);
  const maxY = Math.max(pageHeight, ...words.map((word) => word.bbox?.y1 ?? 0), 1);
  return words
    .map((word) => {
      const x0 = word.bbox?.x0 ?? 0;
      const y0 = word.bbox?.y0 ?? 0;
      const x1 = word.bbox?.x1 ?? 0;
      const y1 = word.bbox?.y1 ?? 0;
      return {
        text: word.text ?? "",
        confidence: word.confidence ?? 0,
        x: x0 / maxX,
        y: y0 / maxY,
        w: Math.max(0, (x1 - x0) / maxX),
        h: Math.max(0, (y1 - y0) / maxY),
      };
    })
    .filter((word) => word.w > 0 && word.h > 0);
}

export async function recognizeImage(
  image: Blob | File,
  onProgress: (progress: number) => void,
): Promise<string> {
  const session = await openOcrSession(onProgress);
  try {
    return (await session.read(image)).text;
  } finally {
    await session.close();
  }
}
