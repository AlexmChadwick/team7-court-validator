import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { CLARITY_NOTICE } from "../clarity/review";
import { usePageTitle } from "../lib/a11y";
import { UPLOAD_SAMPLES } from "../domain/samples";
import { usePetition } from "../state/store";
import { isOlderBrowser } from "../lib/compat";
import { limitMessage, READER_NOT_LOADED_MESSAGE } from "../import/limits";


export function UploadPage() {
  usePageTitle("Check a finished petition");
  const inputId = useId();
  const { acceptUpload } = usePetition();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      <section className="border border-ink/15 bg-white p-4" aria-labelledby="privacy-file">
        <h2 id="privacy-file" className="text-xl font-semibold text-navy">
          Your file never leaves this device
        </h2>
        <p className="mt-2 text-sm leading-relaxed">
          PDF, JPG, or PNG. 15 MB and 20 pages at most. A scan or photo is read on this device, and it
          can get letters wrong. The check runs as soon as the file is read. If something was read wrong, you can fix what we read and check again.
        </p>
        <p className="mt-2 text-sm leading-relaxed">{CLARITY_NOTICE}</p>
      </section>
      <div>
        <label htmlFor={inputId} className="block font-semibold">
          Petition file
        </label>
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-[#3d4551]">
          Choose a fillable PDF, a printed PDF, or a photo of the form. On a phone you can pick a photo from your library or take one now.
        </p>
        <input
          id={inputId}
          className="mt-2 block w-full border border-ink/30 bg-white px-3 py-3 text-base"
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
      </div>
      <p role="status" aria-live="polite" className="min-h-6 text-sm font-semibold text-navy">
        {status}
      </p>
      {error ? (
        <p role="alert" className="border-l-4 border-[#b50909] bg-white px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}
      <p>
        <Link className="font-semibold text-pine underline" to="/check" replace>
          Answer the questions instead
        </Link>
      </p>
      <section>
        <h2 className="text-xl font-semibold text-navy">Try a sample PDF</h2>
        <p className="mt-2 text-sm leading-relaxed">
          These are filled-in copies of the real PO-0100 form. The people and facts are made up for
          class. They are not real cases. Download one, then choose it above.
        </p>
        <ul className="mt-3 grid gap-1 text-sm">
          {UPLOAD_SAMPLES.map((sample) => (
            <li key={sample.href}>
              <a className="inline-flex min-h-11 items-center font-semibold text-pine underline" href={sample.href} download>
                {sample.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
