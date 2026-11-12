import { Link } from "react-router-dom";
import type { Petition } from "../domain/types";
import type { ImportReport } from "../import/report";
import { cn } from "../lib/cn";
import { Button } from "../components/ui/button";

export const FIX_READ_LABEL = "Fix what we read";

/** A scan, a photo, or a file we could not match to PO-0100 is where a misread letter can cause a false finding. */
export function readMayBeWrong(report: ImportReport): boolean {
  return report.method === "ocr" || report.method === "mixed" || !report.recognized;
}

/** Any edit on the question form drops the read markers, so the check now uses the person's corrections. */
export function readWasCorrected(petition: Petition): boolean {
  return petition.readFieldNames === undefined && petition.formRecognized === undefined;
}

const primaryLink =
  "inline-flex min-h-11 items-center justify-center rounded bg-pine px-4 py-2.5 font-semibold text-white hover:bg-navy";
const secondaryLink = "inline-flex min-h-11 items-center font-semibold text-pine underline";

interface FixLinkProps {
  onFix: () => void;
  primary?: boolean;
  className?: string;
}

export function FixReadLink({ onFix, primary = false, className }: FixLinkProps) {
  return (
    <Link to="/check" replace className={cn(primary ? primaryLink : secondaryLink, className)} onClick={onFix}>
      {FIX_READ_LABEL}
    </Link>
  );
}

/** Shown near the top of the results when letters may have been misread. */
interface NoteProps {
  report: ImportReport;
  onFix: () => void;
  onStartFresh: () => void;
}

export function MisreadNote({ report, onFix, onStartFresh }: NoteProps) {
  return (
    <section className="rounded-lg border-l-4 border-[#ffbe2e] bg-white p-5 shadow-card" aria-labelledby="misread-heading">
      <h2 id="misread-heading" className="text-xl font-semibold text-navy">
        {report.recognized ? "Letters can be misread" : "We could not recognize this as form PO-0100"}
      </h2>
      <p className="mt-2 leading-relaxed">
        {report.recognized
          ? `${
              report.method === "mixed"
                ? "Part of this file was read from an image (a scan or a photo)."
                : "This file was read as a picture, from a scan or a photo."
            } Some letters or boxes may have been read wrong, so a finding below can come from a misread, not from your petition.`
          : "Too little of the July 2026 form was readable, so nothing here is scored as a listed denial reason. Letters can be misread, or this may not be the July 2026 PO-0100."}
      </p>
      <p className="mt-2 leading-relaxed">
        Before you change your PDF, check what we read. If something was read wrong, fix it in the questions,
        then check again.
      </p>
      <div className="no-print mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <FixReadLink onFix={onFix} primary />
        {report.recognized ? null : (
          <Button type="button" variant="secondary" onClick={onStartFresh}>
            Answer the questions instead
          </Button>
        )}
      </div>
    </section>
  );
}

interface PanelProps {
  report: ImportReport;
  corrected: boolean;
  onFix: () => void;
}

/** A short account of the read, so the person knows what the findings are based on. */
export function ReadFromFilePanel({ report, corrected, onFix }: PanelProps) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="read-from-file-heading">
      <h2 id="read-from-file-heading" className="text-xl font-semibold text-navy">
        What we read from your file
      </h2>
      <p className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere]">File: {report.fileName}</p>
      <p className="mt-2 text-sm leading-relaxed">
        {corrected
          ? "You changed some of the answers we read. The check below uses your changes."
          : "The check below uses the answers read from this file."}{" "}
        Each finding says what to change in your petition. Make those changes in your PDF or on the
        paper form. This page does not edit your file.
      </p>
      {report.warnings.map((warning) => (
        <p key={warning} className="mt-2 border-l-4 border-[#ffbe2e] bg-white px-3 py-2 text-sm">
          {warning}
        </p>
      ))}
      {report.missing.length > 0 ? (
        <div className="mt-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[#3d4551]">Could not be read</h3>
          <p className="mt-1 text-sm leading-relaxed">
            These parts were blank or could not be read. If they are filled in on your petition, check
            that they are clear and in the right box.
          </p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {report.missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="mt-3 text-sm">
        Something read wrong?{" "}
        <FixReadLink onFix={onFix} />
      </p>
    </section>
  );
}
