import { presenceLabel } from "../domain/labels";
import type { Presence } from "../domain/types";
import type { ImportReport } from "../import/report";

/** Where a value in the read-out came from, in words a filer knows. */
export function sourceLabel(source: string): string {
  if (source === "form-field") return "Fillable form box";
  if (source === "text") return "Printed text";
  if (source === "ocr") return "Scanned picture";
  return "Not found";
}

function displayRead(value: string, source: string): string {
  if (!value.trim() || source === "missing") return "Not found";
  if (value === "i-was-there" || value === "someone-else" || value === "unsure") {
    return presenceLabel(value as Presence);
  }
  if (value === "yes") return "Yes";
  if (value === "no") return "No";
  return value;
}

function confidenceLabel(confidence: string): string {
  if (confidence === "high") return "High";
  if (confidence === "medium") return "Medium";
  if (confidence === "low") return "Low";
  return "None";
}

/** What an uploaded file was read as, shown on the first step after "Fix what we read". */
export function ReadPanel({ report }: { report: ImportReport }) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="read-heading">
      <h2 id="read-heading" className="text-2xl font-semibold text-navy">
        Here&apos;s what we read
      </h2>
      <p className="mt-2 text-sm leading-relaxed">
        File: {report.fileName}. Fix anything we read wrong in the steps below. The check updates as
        you go.
      </p>
      {report.warnings.map((warning) => (
        <p key={warning} className="mt-2 border-l-4 border-[#ffbe2e] bg-white px-3 py-2 text-sm">
          {warning}
        </p>
      ))}
      {report.missing.length > 0 ? (
        <div className="mt-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[#3d4551]">Not found</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {report.missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="relative isolate mt-3 max-h-80 overflow-auto border border-ink/10" tabIndex={0} role="region" aria-label="Fields read from the file">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Fields read from the file</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky top-0 z-10 bg-sand p-2 font-semibold">Field</th>
              <th scope="col" className="sticky top-0 z-10 bg-sand p-2 font-semibold">Read as</th>
              <th scope="col" className="sticky top-0 z-10 bg-sand p-2 font-semibold">Source</th>
              <th scope="col" className="sticky top-0 z-10 bg-sand p-2 font-semibold">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {report.readings
              .filter((field) => field.value.trim() !== "" || field.source === "missing")
              .map((field) => (
                <tr key={field.name} className="border-t border-ink/10 align-top">
                  <th className="p-2 font-medium" scope="row">
                    {field.label}
                  </th>
                  <td className="p-2">{displayRead(field.value, field.source)}</td>
                  <td className="p-2">{sourceLabel(field.source)}</td>
                  <td className="p-2">{confidenceLabel(field.confidence)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
