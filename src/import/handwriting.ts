import {
  ALL_FIELD_NAMES,
  labelForName,
  mergeReadings,
  type FieldBox,
  type ReadConfidence,
  type ReadField,
} from "./fields";
import { UPRIGHT_CONFIDENCE } from "./ocr";

export const HANDWRITING_PROMPT_TITLE = "This looks handwritten. Read it with AI?";
export const HANDWRITING_PROMPT_BODY =
  "If you choose this, the picture of your page, including any names and addresses on it, is sent to an AI model run by Anthropic to read the handwriting. Anthropic may keep it for a limited time under its standard terms.";
export const HANDWRITING_ACCEPT = "Read it with AI";
export const HANDWRITING_DECLINE = "Use what we read here";
export const HANDWRITING_CANCEL = "Cancel and use what we already read";
export const HANDWRITING_DOWN =
  "The AI reader is unavailable. We will use what we read on this device.";
export const HANDWRITING_READING = "Reading the picture with AI.";

export interface AiField {
  name: string;
  value: string;
  confidence: ReadConfidence;
  box?: { x: number; y: number; w: number; h: number };
}

export interface HandwritingSuccess {
  ok: true;
  fields: AiField[];
}

export interface HandwritingFailure {
  ok: false;
  reason: "unavailable" | "aborted";
}

export type HandwritingResult = HandwritingSuccess | HandwritingFailure;

/** Client abort slightly above the server READ_TIMEOUT_S default of 90 seconds. */
export const HANDWRITING_CLIENT_TIMEOUT_MS = 95_000;

const activeReads = new Set<AbortController>();

/** Cancels in-flight handwriting reads, including when Quick Exit runs. */
export function abortHandwritingReads(): void {
  for (const controller of activeReads) controller.abort();
  activeReads.clear();
}

/** True when on-device OCR did not read like upright typed text. */
export function looksHandwritten(pages: { confidence: number; text: string }[]): boolean {
  if (pages.length === 0) return false;
  return pages.some((page) => page.confidence < UPRIGHT_CONFIDENCE);
}

export function readingsFromAi(fields: AiField[], page: number): ReadField[] {
  const byName = new Map(fields.map((field) => [field.name, field]));
  return ALL_FIELD_NAMES.map((name) => {
    const field = byName.get(name);
    if (!field) {
      return { name, label: labelForName(name), value: "", source: "missing" as const, confidence: "none" };
    }
    const box: FieldBox | undefined = field.box
      ? { page, x: field.box.x, y: field.box.y, w: field.box.w, h: field.box.h }
      : undefined;
    return {
      name,
      label: labelForName(name),
      value: field.value,
      source: "ai" as const,
      confidence: field.confidence,
      box,
    };
  });
}

/** Later pages fill gaps. A value already read from an earlier page is kept. */
export function mergeAiPages(pages: ReadField[][]): ReadField[] {
  if (pages.length === 0) return [];
  let merged = pages[0] ?? [];
  for (const page of pages.slice(1)) merged = mergeReadings(merged, page);
  return merged;
}

const MAX_SEND_EDGE = 2000;
const MAX_SEND_BYTES = 6 * 1024 * 1024;

async function prepareImage(image: Blob): Promise<{ blob: Blob; mediaType: "image/png" | "image/jpeg" }> {
  const type = image.type === "image/jpeg" ? "image/jpeg" : "image/png";
  if (typeof document === "undefined") return { blob: image, mediaType: type };
  if (image.size <= MAX_SEND_BYTES && type === "image/jpeg") return { blob: image, mediaType: type };
  const url = URL.createObjectURL(image);
  try {
    const el = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image"));
      img.src = url;
    });
    const scale = Math.min(1, MAX_SEND_EDGE / Math.max(el.width, el.height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(el.width * scale));
    canvas.height = Math.max(1, Math.round(el.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return { blob: image, mediaType: type };
    context.drawImage(el, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    canvas.width = 0;
    canvas.height = 0;
    return { blob: blob && blob.size < image.size ? blob : image, mediaType: blob && blob.size < image.size ? "image/jpeg" : type };
  } catch {
    return { blob: image, mediaType: type };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function isAbortError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name: string }).name === "AbortError",
  );
}

export async function requestHandwritingRead(
  image: Blob,
  options: { signal?: AbortSignal; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<HandwritingResult> {
  if (options.signal?.aborted) return { ok: false, reason: "aborted" };
  const controller = new AbortController();
  activeReads.add(controller);
  const cancel = () => controller.abort();
  options.signal?.addEventListener("abort", cancel, { once: true });
  const timeoutMs = options.timeoutMs ?? HANDWRITING_CLIENT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const prepared = await prepareImage(image);
    if (controller.signal.aborted) return { ok: false, reason: options.signal?.aborted ? "aborted" : "unavailable" };
    const fetchImpl = options.fetchImpl ?? fetch;
    const response = await fetchImpl("/api/read-handwriting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image: await blobToBase64(prepared.blob),
        media_type: prepared.mediaType,
      }),
      signal: controller.signal,
    });
    if (!response.ok) return { ok: false, reason: "unavailable" };
    const body = (await response.json()) as { status?: string; fields?: AiField[] };
    if (body.status !== "ok" || !Array.isArray(body.fields)) return { ok: false, reason: "unavailable" };
    const fields = body.fields.filter(
      (field): field is AiField =>
        Boolean(field) &&
        typeof field.name === "string" &&
        typeof field.value === "string" &&
        (field.confidence === "high" || field.confidence === "medium" || field.confidence === "low"),
    );
    return { ok: true, fields };
  } catch (error) {
    if (options.signal?.aborted) return { ok: false, reason: "aborted" };
    if (isAbortError(error) || controller.signal.aborted) return { ok: false, reason: "unavailable" };
    return { ok: false, reason: "unavailable" };
  } finally {
    clearTimeout(timer);
    activeReads.delete(controller);
    options.signal?.removeEventListener("abort", cancel);
  }
}
