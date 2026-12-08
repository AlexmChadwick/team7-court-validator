import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { CLARITY_NOTICE } from "../clarity/review";
import { H } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import { usePetition } from "../state/store";
import { isOlderBrowser } from "../lib/compat";
import { limitMessage, READER_NOT_LOADED_MESSAGE } from "../import/limits";
import {
  keyFieldCount,
  missingCoreLabels,
  recordFromReadings,
  type ReadField,
} from "../import/fields";
import type { ImportResult, ImportSuccess } from "../import/ingest";
import {
  HANDWRITING_ACCEPT,
  HANDWRITING_CANCEL,
  HANDWRITING_DECLINE,
  HANDWRITING_DOWN,
  HANDWRITING_PROMPT_BODY,
  HANDWRITING_PROMPT_TITLE,
  HANDWRITING_READING,
  abortHandwritingReads,
  mergeAiPages,
  readingsFromAi,
  requestHandwritingRead,
} from "../import/handwriting";
import { HANDWRITING_READER_ON } from "../import/handwritingFlag";
import { attachBoxes } from "../import/boxes";
import { Button } from "../components/ui/button";
import { cn } from "../lib/cn";
import { ConfirmRead, petitionFromConfirm, type ConfirmPage } from "./ConfirmRead";

export type UploadStage = "idle" | "prompt" | "confirm";

/** Shown on the confirm view when the file does not look like PO-0100 (Rath 4:25: people upload the wrong document). */
const WRONG_DOCUMENT_NOTICE =
  "This may be the wrong document. We could not find the July 2026 PO-0100 petition in this file, or the copy is too hard to read. Check that you picked your petition, or choose another file below.";

async function blobAsImageSrc(blob: Blob): Promise<string> {
  if (typeof FileReader === "undefined") return URL.createObjectURL(blob);
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the page image."));
    reader.readAsDataURL(blob);
  });
}

export function UploadPage({
  embedded = false,
  onStageChange,
  onAlertChange,
}: {
  embedded?: boolean;
  onStageChange?: (stage: UploadStage) => void;
  onAlertChange?: (visible: boolean) => void;
}) {
  usePageTitle("Upload a finished petition", !embedded);
  const inputId = useId();
  const { acceptUpload } = usePetition();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [prompt, setPrompt] = useState<ImportSuccess | null>(null);
  const [confirm, setConfirm] = useState<{ result: ImportSuccess; pages: ConfirmPage[]; notice?: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const pageUrls = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const cancelToOcr = useRef(false);
  const [preparedPages, setPreparedPages] = useState<ConfirmPage[] | null>(null);

  function revokePages() {
    for (const url of pageUrls.current) {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    }
    pageUrls.current = [];
  }

  function resetReader() {
    abortRef.current?.abort();
    abortRef.current = null;
    abortHandwritingReads();
    revokePages();
    setPreparedPages(null);
    setPrompt(null);
    setConfirm(null);
  }

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortHandwritingReads();
      revokePages();
    };
  }, []);

  useEffect(() => {
    onStageChange?.(confirm ? "confirm" : prompt ? "prompt" : "idle");
  }, [confirm, prompt, onStageChange]);

  useEffect(() => {
    onAlertChange?.(Boolean(error));
    return () => onAlertChange?.(false);
  }, [error, onAlertChange]);

  useEffect(() => () => onStageChange?.("idle"), [onStageChange]);

  useEffect(() => {
    const stop = (event: globalThis.DragEvent) => {
      if (event.dataTransfer && Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  function onDrag(event: DragEvent<HTMLDivElement>, kind: "enter" | "over" | "leave") {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    if (busy || prompt || confirm) return;
    if (kind === "over") event.dataTransfer.dropEffect = "copy";
    if (kind === "enter") dragDepth.current += 1;
    if (kind === "leave") dragDepth.current = Math.max(0, dragDepth.current - 1);
    setDragging(dragDepth.current > 0);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (busy || prompt || confirm) return;
    void onFile(event.dataTransfer.files[0]);
  }

  async function pagesFor(result: ImportSuccess): Promise<ConfirmPage[]> {
    let importPages = result.pages;
    if (result.needPageImages && result.pdfBytes && typeof document !== "undefined") {
      setStatus("Preparing a picture of each page so you can check what we read.");
      const { rasterizePdf } = await import("../import/pdf-read");
      const blobs = await rasterizePdf(result.pdfBytes, (page, total) => {
        setStatus(`Preparing page ${page} of ${total} so you can check what we read.`);
      });
      importPages = blobs.map((blob) => ({ blob, words: [], fieldBoxes: result.fieldBoxes }));
    }
    revokePages();
    const urls = [];
    for (const page of importPages) {
      // The live CSP allows data: images and not blob: URLs, so the page preview is a data URL.
      const url = await blobAsImageSrc(page.blob);
      pageUrls.current.push(url);
      urls.push({ url });
    }
    return urls;
  }

  async function showConfirm(result: ImportSuccess, notice?: string, readings?: ReadField[], readyPages?: ConfirmPage[]) {
    const pages = readyPages ?? preparedPages ?? (await pagesFor(result));
    const next: ImportSuccess = readings
      ? {
          ...result,
          report: {
            ...result.report,
            readings,
            missing: missingCoreLabels(recordFromReadings(readings)),
            readCount: keyFieldCount(recordFromReadings(readings)),
            method: readings.some((field) => field.source === "ai")
              ? readings.some((field) => field.source === "ocr" || field.source === "form-field" || field.source === "text")
                ? "mixed"
                : "ai"
              : result.report.method,
          },
        }
      : result;
    setPrompt(null);
    setConfirm({ result: next, pages, notice });
    setBusy(false);
    setStatus("");
  }

  async function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    const tooBig = limitMessage(file.size);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    resetReader();
    setBusy(true);
    setStatus("Reading the file on this device.");
    try {
      let ingest: typeof import("../import/ingest");
      try {
        ingest = await import("../import/ingest");
      } catch {
        setError(READER_NOT_LOADED_MESSAGE);
        setStatus("");
        setBusy(false);
        return;
      }
      const { ingestBytes } = ingest;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result: ImportResult = await ingestBytes(file.name, bytes, { onStatus: setStatus });
      if (!result.ok) {
        setError(result.message);
        setStatus("");
        setBusy(false);
        return;
      }
      if (HANDWRITING_READER_ON && result.looksHandwritten) {
        const pages = await pagesFor(result);
        setConfirm(null);
        setPreparedPages(pages);
        setPrompt(result);
        setBusy(false);
        setStatus("");
        return;
      }
      await showConfirm(result);
    } catch (caught) {
      console.error("[po-checker] file read failed", caught);
      setError(
        isOlderBrowser()
          ? "This file could not be read in this browser. The browser may be out of date. Update Safari (or your browser), or open this page in a current Chrome or Firefox."
          : "This file could not be read. It may be damaged.",
      );
      setStatus("");
      setBusy(false);
    }
  }

  async function fallbackToOnDevice(result: ImportSuccess, notice?: string) {
    const boxed = attachBoxes(result.report.readings, result.pages.flatMap((page) => page.words), result.fieldBoxes);
    await showConfirm(result, notice, boxed, preparedPages ?? undefined);
  }

  async function acceptHandwriting() {
    if (!HANDWRITING_READER_ON || !prompt) return;
    cancelToOcr.current = false;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setStatus(HANDWRITING_READING);
    const pageBlobs = prompt.pages.length > 0 ? prompt.pages : [];
    const aiPages = [];
    let failed = false;
    for (const page of pageBlobs) {
      if (controller.signal.aborted) {
        if (cancelToOcr.current) await fallbackToOnDevice(prompt, HANDWRITING_DOWN);
        return;
      }
      const result = await requestHandwritingRead(page.blob, { signal: controller.signal });
      if (result.ok) aiPages.push(readingsFromAi(result.fields, aiPages.length));
      else if (result.reason === "aborted") {
        if (cancelToOcr.current) await fallbackToOnDevice(prompt, HANDWRITING_DOWN);
        return;
      } else {
        failed = true;
        break;
      }
    }
    if (controller.signal.aborted) {
      if (cancelToOcr.current) await fallbackToOnDevice(prompt, HANDWRITING_DOWN);
      return;
    }
    if (failed || aiPages.length === 0) {
      await fallbackToOnDevice(prompt, HANDWRITING_DOWN);
      return;
    }
    const merged = attachBoxes(
      mergeAiPages(aiPages).length > 0
        ? mergeAiPages([mergeAiPages(aiPages), prompt.report.readings])
        : prompt.report.readings,
      prompt.pages.flatMap((page) => page.words),
      prompt.fieldBoxes,
    );
    await showConfirm(prompt, undefined, merged, preparedPages ?? undefined);
  }

  function cancelHandwritingToOcr() {
    cancelToOcr.current = true;
    abortRef.current?.abort();
    abortHandwritingReads();
  }

  async function declineHandwriting() {
    if (!prompt) return;
    await fallbackToOnDevice(prompt);
  }

  function runCheck(readings: ReadField[]) {
    if (!confirm) return;
    const petition = petitionFromConfirm(readings);
    const record = recordFromReadings(readings);
    acceptUpload(petition, {
      ...confirm.result.report,
      readings,
      missing: missingCoreLabels(record),
      readCount: keyFieldCount(record),
    });
  }

  if (confirm) {
    return (
      <article className="grid gap-4">
        <ConfirmRead
          fileName={confirm.result.report.fileName}
          pages={confirm.pages}
          readings={confirm.result.report.readings}
          notice={
            [confirm.result.report.recognized ? "" : WRONG_DOCUMENT_NOTICE, confirm.notice ?? ""].filter(Boolean).join(" ") ||
            undefined
          }
          onRun={runCheck}
        />
        <p className="text-sm">
          <button type="button" className="font-semibold text-pine underline" onClick={() => resetReader()}>
            Choose another file
          </button>
        </p>
      </article>
    );
  }

  if (HANDWRITING_READER_ON && prompt) {
    return (
      <article className="grid max-w-3xl gap-6">
        <header>
          <H className="text-3xl font-semibold text-navy sm:text-4xl">{HANDWRITING_PROMPT_TITLE}</H>
          <p className="mt-3 leading-relaxed">{HANDWRITING_PROMPT_BODY}</p>
        </header>
        {busy ? (
          <div className="grid gap-3">
            <p role="status" aria-live="polite" className="font-semibold text-navy">
              {status || HANDWRITING_READING}
            </p>
            <Button type="button" variant="secondary" onClick={cancelHandwritingToOcr}>
              {HANDWRITING_CANCEL}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => void acceptHandwriting()}>{HANDWRITING_ACCEPT}</Button>
            <Button variant="secondary" onClick={() => void declineHandwriting()}>
              {HANDWRITING_DECLINE}
            </Button>
          </div>
        )}
      </article>
    );
  }

  const progress = /(\d+) of (\d+)/.exec(status);
  return (
    <article className="grid max-w-3xl gap-6">
      <header>
        <H id="upload-path-heading" tabIndex={-1} className="text-3xl font-semibold text-navy focus:outline-none sm:text-4xl">
          Upload a finished petition
        </H>
      </header>
      <div>
        <label htmlFor={inputId} className="block font-semibold text-navy">
          Petition file
        </label>
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-[#3d4551]">
          On a phone, you can take a photo now.
        </p>
        <p className="mt-1 text-sm">
          <a className="font-semibold text-pine underline" href="/samples/sample-petition-casey.pdf" download data-testid="sample-download">
            Download a sample petition (made-up details)
          </a>
        </p>
        <div
          data-testid="drop-zone"
          data-state={busy ? "reading" : error ? "error" : dragging ? "dragging" : "idle"}
          className={cn(
            "drop-zone mt-3 flex flex-col items-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors sm:px-8",
            dragging ? "border-pine bg-[#e8f1fa]" : error ? "border-clay bg-white" : "border-[#71767a] bg-white",
            busy && "border-solid border-pine",
          )}
          onDragEnter={(event) => onDrag(event, "enter")}
          onDragOver={(event) => onDrag(event, "over")}
          onDragLeave={(event) => onDrag(event, "leave")}
          onDrop={onDrop}
        >
          {busy ? <Spinner /> : <FileIcon error={Boolean(error)} />}
          <p className="mt-3 text-lg font-semibold text-navy">
            {busy ? "Reading your file" : "Drop your PO-0100 here, or choose a file"}
          </p>
          <p className="mt-1 text-sm text-[#3d4551]">PDF, JPG, or PNG · up to 15 MB and 20 pages</p>
          <input
            ref={inputRef}
            id={inputId}
            className="sr-only"
            tabIndex={-1}
            type="file"
            accept="application/pdf,.pdf,image/png,image/jpeg,.jpg,.jpeg"
            aria-describedby={`${inputId}-hint`}
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              void onFile(file);
              event.target.value = "";
            }}
          />
          {busy ? null : (
            <Button className="mt-5" onClick={() => inputRef.current?.click()} aria-describedby={`${inputId}-hint`}>
              {error ? "Choose another file" : "Choose a file"}
            </Button>
          )}
          <div className={cn("w-full max-w-sm", busy ? "mt-4" : "sr-only")}>
            {busy && progress ? (
              <progress
                className="upload-progress h-2 w-full"
                value={Number(progress[1])}
                max={Number(progress[2])}
                aria-label="Reading progress"
              />
            ) : null}
            <p role="status" aria-live="polite" className="mt-2 text-sm font-semibold text-navy">
              {status}
            </p>
          </div>
          {error ? (
            <p role="alert" className="mt-4 flex w-full max-w-md items-start gap-2 rounded border-l-4 border-clay bg-[#fdf1f1] px-3 py-2 text-left text-sm">
              <span aria-hidden="true" className="font-bold text-clay">!</span>
              <span>{error}</span>
            </p>
          ) : null}
        </div>
      </div>
      <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="privacy-file">
        <H levelOffset={1} id="privacy-file" className="text-lg font-semibold text-navy">
          Your file is read on this device
        </H>
        <p className="mt-2 text-sm leading-relaxed">
          {HANDWRITING_READER_ON
            ? "The file is read on this device, unless you later choose the handwriting option. If you do, the picture of your page, including any names and addresses on it, is sent to an outside AI service. The service may keep it under its standard terms. After we read it, you can check what we read, then run the check. A scan or photo can be read wrong, and you can fix what we read."
            : "After we read it, you can check what we read, then run the check. A scan or photo can be read wrong, and you can fix what we read."}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[#3d4551]">{CLARITY_NOTICE}</p>
      </section>
    </article>
  );
}

function FileIcon({ error }: { error: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" className="size-12">
      <path d="M13 5h15l9 9v29H13z" fill="#f0f4f8" stroke={error ? "#b50909" : "#112f4e"} strokeWidth="2" strokeLinejoin="round" />
      <path d="M28 5v9h9" fill="none" stroke={error ? "#b50909" : "#112f4e"} strokeWidth="2" strokeLinejoin="round" />
      <path d="M25 36V22m-6 6l6-6 6 6" fill="none" stroke={error ? "#b50909" : "#005ea2"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" className="size-12 animate-spin">
      <circle cx="24" cy="24" r="19" fill="none" stroke="#dfe1e2" strokeWidth="5" />
      <path d="M24 5a19 19 0 0 1 19 19" fill="none" stroke="#005ea2" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
