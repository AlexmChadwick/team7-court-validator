import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { attachBoxes } from "../../import/boxes";
import { flaggedNames, petitionFromConfirm } from "../../import/confirm";
import { applyFieldEdits, keyFieldCount, missingCoreLabels, recordFromReadings, type ReadField } from "../../import/fields";
import {
  HANDWRITING_DOWN,
  abortHandwritingReads,
  mergeAiPages,
  readingsFromAi,
  requestHandwritingRead,
} from "../../import/handwriting";
import { HANDWRITING_READER_ON } from "../../import/handwritingFlag";
import type { ImportResult, ImportSuccess } from "../../import/ingest";
import { READER_NOT_LOADED_MESSAGE, limitMessage } from "../../import/limits";
import { blobAsImageSrc } from "../../lib/image-src";
import { isOlderBrowser } from "../../lib/compat";
import { usePetition } from "../../state/store";
import { AllAnswersScreen, ChooseFileScreen, ConfirmScreen, UploadResultsScreen } from "./screens";

/**
 * Checking a petition the person already filled out: choose a file, confirm what was hard to read, see the checks.
 * Reading happens in the browser (src/import). Moving between these screens replaces the history entry, like every
 * in-app link, so nothing from the file is left for Back to reopen.
 */

import { UPLOAD_PATHS } from "../paths";
import { PageMotion } from "../ui/PageMotion";

export { UPLOAD_PATHS };

export interface FileRead {
  result: ImportSuccess;
  /** A picture of each page, as data URLs (the site's CSP allows data: images, not blob: URLs). */
  pages: string[];
  /** Shown when the read fell back from the handwriting reader. */
  notice?: string;
}

interface UploadValue {
  busy: boolean;
  status: string;
  error: string;
  readFile: (file: File | undefined) => Promise<void>;
  /** Set when a file looks handwritten and the handwriting reader is turned on for this site. */
  handwriting: ImportSuccess | null;
  acceptHandwriting: () => Promise<void>;
  declineHandwriting: () => Promise<void>;
  cancelHandwriting: () => void;
  read: FileRead | null;
  /** What was read, with the person's corrections. */
  readings: ReadField[];
  setValue: (name: string, value: string) => void;
  /** Answers that were hard to read or are missing, in the form's order. */
  flagged: string[];
  confirmed: ReadonlySet<string>;
  confirm: (name: string) => void;
  /** Which of the flagged answers is on screen. */
  position: number;
  setPosition: (index: number) => void;
  checkPetition: () => void;
  chooseAnother: () => void;
  go: (path: string) => void;
}

const UploadContext = createContext<UploadValue | null>(null);

export function useUpload(): UploadValue {
  const value = useContext(UploadContext);
  if (!value) throw new Error("useUpload must be used inside UploadFlow");
  return value;
}

/** Like useUpload, but null outside the upload flow (unit tests render one screen on its own). */
export function useUploadIfAny(): UploadValue | null {
  return useContext(UploadContext);
}

function UploadProvider({ children }: { children: ReactNode }) {
  const { acceptUpload } = usePetition();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [handwriting, setHandwriting] = useState<ImportSuccess | null>(null);
  const [preparedPages, setPreparedPages] = useState<string[] | null>(null);
  const [read, setRead] = useState<FileRead | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<ReadonlySet<string>>(new Set());
  const [position, setPosition] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const cancelToOcr = useRef(false);

  const go = useCallback((path: string) => navigate(path, { replace: true }), [navigate]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      abortHandwritingReads();
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    abortHandwritingReads();
    setHandwriting(null);
    setPreparedPages(null);
    setRead(null);
    setEdits({});
    setConfirmed(new Set());
    setPosition(0);
  }, []);

  async function pagesFor(result: ImportSuccess): Promise<string[]> {
    let pages = result.pages;
    if (result.needPageImages && result.pdfBytes && typeof document !== "undefined") {
      setStatus("Getting each page ready so you can compare.");
      const { rasterizePdf } = await import("../../import/pdf-read");
      const blobs = await rasterizePdf(result.pdfBytes, (page, total) => setStatus(`Getting page ${page} of ${total} ready.`));
      pages = blobs.map((blob) => ({ blob, words: [], fieldBoxes: result.fieldBoxes }));
    }
    return Promise.all(pages.map((page) => blobAsImageSrc(page.blob)));
  }

  async function finishRead(result: ImportSuccess, notice?: string, readings?: ReadField[], readyPages?: string[]) {
    const pages = readyPages ?? preparedPages ?? (await pagesFor(result));
    if (!mounted.current) return;
    const next: ImportSuccess = readings
      ? {
          ...result,
          report: {
            ...result.report,
            readings,
            missing: missingCoreLabels(recordFromReadings(readings)),
            readCount: keyFieldCount(recordFromReadings(readings)),
          },
        }
      : result;
    setHandwriting(null);
    setRead({ result: next, pages, notice });
    setBusy(false);
    setStatus("");
    go(UPLOAD_PATHS.confirm);
  }

  async function readFile(file: File | undefined) {
    setError("");
    if (!file) return;
    const tooBig = limitMessage(file.size);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    reset();
    setBusy(true);
    setStatus("Reading your file.");
    try {
      let ingest: typeof import("../../import/ingest");
      try {
        ingest = await import("../../import/ingest");
      } catch {
        setError(READER_NOT_LOADED_MESSAGE);
        setBusy(false);
        setStatus("");
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result: ImportResult = await ingest.ingestBytes(file.name, bytes, { onStatus: setStatus });
      if (!mounted.current) return;
      if (!result.ok) {
        setError(result.message);
        setBusy(false);
        setStatus("");
        return;
      }
      if (HANDWRITING_READER_ON && result.looksHandwritten) {
        const pages = await pagesFor(result);
        if (!mounted.current) return;
        setPreparedPages(pages);
        setHandwriting(result);
        setBusy(false);
        setStatus("");
        return;
      }
      await finishRead(result);
    } catch (caught) {
      console.error("[po-checker] file read failed", caught);
      setError(
        isOlderBrowser()
          ? "This browser couldn’t read the file. It may be out of date. Update it, or open this page in a current Chrome or Firefox."
          : "This file couldn’t be read. It may be damaged. Try another copy.",
      );
      setBusy(false);
      setStatus("");
    }
  }

  async function readOnDevice(result: ImportSuccess, notice?: string) {
    const boxed = attachBoxes(result.report.readings, result.pages.flatMap((page) => page.words), result.fieldBoxes);
    await finishRead(result, notice, boxed);
  }

  async function acceptHandwriting() {
    const prompt = handwriting;
    if (!HANDWRITING_READER_ON || !prompt) return;
    cancelToOcr.current = false;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setStatus("Reading the picture with AI.");
    const aiPages = [];
    for (const page of prompt.pages) {
      if (controller.signal.aborted) break;
      const result = await requestHandwritingRead(page.blob, { signal: controller.signal });
      if (!result.ok) break;
      aiPages.push(readingsFromAi(result.fields, aiPages.length));
    }
    if (controller.signal.aborted && !cancelToOcr.current) return;
    if (controller.signal.aborted || aiPages.length < prompt.pages.length) {
      await readOnDevice(prompt, HANDWRITING_DOWN);
      return;
    }
    const merged = attachBoxes(
      mergeAiPages([mergeAiPages(aiPages), prompt.report.readings]),
      prompt.pages.flatMap((page) => page.words),
      prompt.fieldBoxes,
    );
    await finishRead(prompt, undefined, merged);
  }

  const original = read?.result.report.readings;
  const readings = useMemo(() => (original ? applyFieldEdits(original, edits) : []), [original, edits]);
  // Which answers to confirm comes from what was read, not the person's edits, so an answer doesn't vanish
  // from the list while they type in it.
  const flagged = useMemo(() => (original ? flaggedNames(original) : []), [original]);

  const value: UploadValue = {
    busy,
    status,
    error,
    readFile,
    handwriting,
    acceptHandwriting,
    declineHandwriting: async () => {
      if (handwriting) await readOnDevice(handwriting);
    },
    cancelHandwriting: () => {
      cancelToOcr.current = true;
      abortRef.current?.abort();
      abortHandwritingReads();
    },
    read,
    readings,
    setValue: (name, next) => setEdits((current) => ({ ...current, [name]: next })),
    flagged,
    confirmed,
    confirm: (name) => setConfirmed((current) => new Set(current).add(name)),
    position,
    setPosition,
    checkPetition: () => {
      if (!read) return;
      const record = recordFromReadings(readings);
      acceptUpload(
        petitionFromConfirm(readings),
        { ...read.result.report, readings, missing: missingCoreLabels(record), readCount: keyFieldCount(record) },
        UPLOAD_PATHS.results,
      );
    },
    chooseAnother: () => {
      reset();
      setError("");
      go(UPLOAD_PATHS.choose);
    },
    go,
  };

  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}

/** A screen that needs a file read in this visit. After a reload the file is gone, so it starts over. */
function NeedsRead({ children }: { children: ReactNode }) {
  const { read } = useUpload();
  return read ? <>{children}</> : <Navigate to={UPLOAD_PATHS.choose} replace />;
}

/** The upload flow, at /upload/*. */
export function UploadFlow() {
  const location = useLocation();
  // A file dropped outside the drop zone must not open in the tab and lose the page (77d69c5 had this guard;
  // QA-464 finding 10). The drop zone handles its own drop before this runs.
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
  return (
    <UploadProvider>
      <PageMotion kind="steps" key={location.pathname}>
      <Routes>
        <Route index element={<ChooseFileScreen />} />
        <Route
          path="confirm"
          element={
            <NeedsRead>
              <ConfirmScreen />
            </NeedsRead>
          }
        />
        <Route
          path="all"
          element={
            <NeedsRead>
              <AllAnswersScreen />
            </NeedsRead>
          }
        />
        <Route path="results" element={<UploadResultsScreen />} />
        <Route path="*" element={<Navigate to={UPLOAD_PATHS.choose} replace />} />
      </Routes>
      </PageMotion>
    </UploadProvider>
  );
}
