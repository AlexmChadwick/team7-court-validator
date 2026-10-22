function asset(path: string): string {
  if (typeof window === "undefined") {
    return new URL(`../../public${path}`, import.meta.url).pathname;
  }
  return path;
}

export async function recognizeImage(
  image: Blob | File,
  onProgress: (progress: number) => void,
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const logger = (message: { status: string; progress?: number }) => {
    if (message.status === "recognizing text" && typeof message.progress === "number") {
      onProgress(message.progress);
    }
  };
  const browser = typeof window !== "undefined";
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
