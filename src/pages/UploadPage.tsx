import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { CLARITY_NOTICE } from "../clarity/review";
import { usePageTitle } from "../lib/a11y";
import { usePetition } from "../state/store";

const SAMPLES = [
  { href: "/samples/dana.pdf", label: "Dana, fillable PDF" },
  { href: "/samples/riley.pdf", label: "Riley, fillable PDF" },
  { href: "/samples/casey.pdf", label: "Casey, fillable PDF" },
  { href: "/samples/morgan.pdf", label: "Morgan, fillable PDF" },
  { href: "/samples/dana-flat.pdf", label: "Dana, flattened PDF" },
  { href: "/samples/dana-scan.png", label: "Dana, scanned image" },
];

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
    setBusy(true);
    setStatus("Reading the file on this device.");
    try {
      const { ingestBytes } = await import("../import/ingest");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await ingestBytes(file.name, bytes, { onStatus: setStatus });
      if (!result.ok) {
        setError(result.message);
        setStatus("");
        return;
      }
      acceptUpload(result.petition, result.report);
    } catch {
      setError("This file could not be read. It may be damaged.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="grid max-w-3xl gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-pine">Primary path</p>
        <h1 className="mt-2 text-4xl font-semibold text-navy">Check my finished petition</h1>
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
          PDF, JPG, or PNG. 15 MB and 20 pages at most. A scanned page is read with OCR and may be
          misread. After the read, you can correct every answer before the check runs.
        </p>
        <p className="mt-2 text-sm leading-relaxed">{CLARITY_NOTICE}</p>
      </section>
      <div>
        <label htmlFor={inputId} className="block font-semibold">
          Petition file
        </label>
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-[#3d4551]">
          Choose a fillable PDF, a printed PDF, or a photo of the form.
        </p>
        <input
          id={inputId}
          className="mt-2 block w-full border border-ink/30 bg-white px-3 py-3 text-base"
          type="file"
          accept="application/pdf,.pdf,image/png,image/jpeg,.jpg,.jpeg,image/heic,.heic"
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
          These files are made up for class. They are not real cases. Download one, then choose it
          above.
        </p>
        <ul className="mt-3 grid gap-2 text-sm">
          {SAMPLES.map((sample) => (
            <li key={sample.href}>
              <a className="font-semibold text-pine underline" href={sample.href} download>
                {sample.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
