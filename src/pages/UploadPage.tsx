import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { CLARITY_NOTICE } from "../clarity/review";
import { usePageTitle } from "../lib/a11y";
import { usePetition } from "../state/store";
import { isOlderBrowser } from "../lib/compat";
import { limitMessage, READER_NOT_LOADED_MESSAGE } from "../import/limits";
import { Button } from "../components/ui/button";
import { cn } from "../lib/cn";

export function UploadPage() {
  usePageTitle("Check a finished petition");
  const inputId = useId();
  const { acceptUpload } = usePetition();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // dragenter and dragleave fire for every child, so count them to know when the file has left the zone.
  const dragDepth = useRef(0);

  // A file dropped next to the zone would make the browser open it in this tab, away from Quick exit.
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
    if (busy) return;
    if (kind === "over") event.dataTransfer.dropEffect = "copy";
    if (kind === "enter") dragDepth.current += 1;
    if (kind === "leave") dragDepth.current = Math.max(0, dragDepth.current - 1);
    setDragging(dragDepth.current > 0);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (busy) return;
    void onFile(event.dataTransfer.files[0]);
  }

  async function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    // Check the size before reading, so a large video picked by mistake does not fill a phone's memory.
    const tooBig = limitMessage(file.size);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setStatus("Reading the file on this device.");
    try {
      let ingest: typeof import("../import/ingest");
      try {
        ingest = await import("../import/ingest");
      } catch {
        setError(READER_NOT_LOADED_MESSAGE);
        setStatus("");
        return;
      }
      const { ingestBytes } = ingest;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await ingestBytes(file.name, bytes, { onStatus: setStatus });
      if (!result.ok) {
        setError(result.message);
        setStatus("");
        return;
      }
      acceptUpload(result.petition, result.report);
    } catch (caught) {
      // Local debugging only. Nothing is sent anywhere.
      console.error("[po-checker] file read failed", caught);
      setError(
        isOlderBrowser()
          ? "This file could not be read in this browser. The browser may be out of date. Update Safari (or your browser), or open this page in a current Chrome or Firefox."
          : "This file could not be read. It may be damaged.",
      );
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  const progress = /(\d+) of (\d+)/.exec(status);
  return (
    <article className="grid max-w-3xl gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-pine">Main way</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">Check my finished petition</h1>
        <p className="mt-3 leading-relaxed">
          Open a finished PO-0100. The file stays in this browser. It is not uploaded and it is not
          saved.
        </p>
      </header>
      <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="privacy-file">
        <h2 id="privacy-file" className="text-lg font-semibold text-navy">
          Your file never leaves this device
        </h2>
        <p className="mt-2 text-sm leading-relaxed">
          PDF, JPG, or PNG. 15 MB and 20 pages at most. A scan or photo is read on this device, and it
          can get letters wrong. The check runs as soon as the file is read. If something was read wrong, you can fix what we read and check again.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[#3d4551]">{CLARITY_NOTICE}</p>
      </section>
      <div>
        <label htmlFor={inputId} className="block font-semibold text-navy">
          Petition file
        </label>
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-[#3d4551]">
          Choose a fillable PDF, a printed PDF, or a photo of the form. On a phone you can pick a photo from your library or take one now.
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
            {busy ? "Reading your file" : "Drop your PO-0100 here or choose a file"}
          </p>
          <p className="mt-1 text-sm text-[#3d4551]">PDF, JPG, or PNG · up to 15 MB and 20 pages</p>
          {/* The native input is the real control. It is hidden from sight, not from screen readers or Playwright. */}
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
      <p className="text-sm">
        No file handy?{" "}
        <Link className="font-semibold text-pine underline" to="/check" replace>
          Answer the questions instead
        </Link>
      </p>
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
