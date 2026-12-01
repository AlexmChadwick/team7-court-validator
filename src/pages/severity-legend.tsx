import { AI_SUGGESTION_LABEL, AI_SUGGESTION_MEANING, severityLabel, severityMeaning } from "../domain/labels";
import type { Severity } from "../domain/types";
import { H } from "../components/heading-level";

const ROWS: { severity: Severity; box: string; text: string }[] = [
  { severity: "likely-denial", box: "border-clay bg-[#fdf1f1]", text: "text-clay" },
  { severity: "worth-checking", box: "border-gold bg-[#fdf6e7]", text: "text-[#6b4a12]" },
  { severity: "info", box: "border-pine bg-[#e8f1fa]", text: "text-pine" },
];

/** Always visible, never inside details. Color is never the only cue: each row names its level in words. */
export function SeverityLegend({ offset = 1 }: { offset?: number }) {
  return (
    <section aria-labelledby="severity-legend-heading" data-testid="severity-legend" className="rounded-lg bg-white p-4 shadow-card sm:p-5">
      <H levelOffset={offset} id="severity-legend-heading" className="text-lg font-semibold text-navy">
        How to read the colors
      </H>
      <ul className="mt-3 grid gap-2">
        {ROWS.map((row) => (
          <li key={row.severity} className="flex items-start gap-3 text-sm leading-snug">
            <span aria-hidden="true" className={`mt-0.5 size-5 shrink-0 rounded border-2 ${row.box}`} />
            <span>
              <strong className={`font-semibold ${row.text}`}>{severityLabel(row.severity)}:</strong>{" "}
              {severityMeaning(row.severity)}
            </span>
          </li>
        ))}
        <li className="flex items-start gap-3 text-sm leading-snug">
          <span aria-hidden="true" className="mt-0.5 shrink-0 rounded border-2 border-navy bg-white px-1 text-[0.65rem] font-bold leading-4 text-navy">
            AI
          </span>
          <span>
            <strong className="font-semibold text-navy">{AI_SUGGESTION_LABEL}:</strong> {AI_SUGGESTION_MEANING}
          </span>
        </li>
      </ul>
    </section>
  );
}
