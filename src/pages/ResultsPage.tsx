import { useMemo, useState } from "react";
import type { Citation } from "../domain/types";
import { Link } from "react-router-dom";
import { review } from "../domain/engine";
import { severityLabel } from "../domain/labels";
import type { Severity } from "../domain/types";
import { Button } from "../components/ui/button";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { SourceQuote } from "../components/SourceQuote";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";

function CitationList({ citations }: { citations: Citation[] }) {
  const [first, ...rest] = citations;
  if (!first) return null;
  return (
    <div className="mt-2 grid gap-3 text-sm">
      <CitationItem citation={first} />
      {rest.length > 0 ? (
        <details className="more-sources rounded-xl bg-sand/60 px-3 py-2">
          <summary className="min-h-11 cursor-pointer font-semibold">
            More sources ({rest.length})
          </summary>
          <ul className="mt-2 grid gap-3">
            {rest.map((citation) => (
              <li key={`${citation.location}-${citation.quote.slice(0, 40)}`}>
                <CitationItem citation={citation} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function CitationItem({ citation }: { citation: Citation }) {
  return (
    <div>
      <cite className="block font-semibold not-italic">
        {citation.document}, {citation.location}
      </cite>
      <SourceQuote className="mt-1 block leading-relaxed text-[#3d3832]" quote={citation.quote} />
    </div>
  );
}

const FILTERS: { id: "all" | Severity; label: string }[] = [
  { id: "all", label: "All" },
  { id: "likely-denial", label: "Listed denial reasons" },
  { id: "worth-checking", label: "Worth checking" },
  { id: "info", label: "Good to know" },
];

export function ResultsPage() {
  usePageTitle("Results");
  const { petition, setStep } = usePetition();
  const headingRef = useFocusHeading(petition.practiceLabel);
  const flags = useMemo(() => review(petition), [petition]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const likely = flags.filter((flag) => flag.severity === "likely-denial").length;
  const check = flags.filter((flag) => flag.severity === "worth-checking").length;
  const info = flags.filter((flag) => flag.severity === "info").length;

  return (
    <div className="grid gap-6">
      <header className="print-header">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#6f221f]">
          Practice checklist · Not a court order · Not legal advice
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="mt-2 font-serif text-4xl outline-none">
          {petition.practiceLabel}
        </h1>
        <p className="mt-3 max-w-3xl leading-relaxed" aria-live="polite">
          {likely === 0
            ? "No listed denial reason was flagged. That is not a promise that a judge will sign an order."
            : `${likely} ${likely === 1 ? "item matches" : "items match"} a reason the instructions list, or a definition those instructions quote. A judge decides the real petition.`}
        </p>
        <p className="mt-2 text-sm text-[#3d3832]">
          {check} worth a closer look · {info} {info === 1 ? "note" : "notes"} · {flags.length}{" "}
          total
        </p>
      </header>

      <div className="no-print flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button onClick={() => window.print()}>Print checklist or save as PDF</Button>
        <Link
          to="/check"
          replace
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-ink/20 bg-white px-4 font-semibold"
          onClick={() => setStep(0)}
        >
          Edit answers
        </Link>
        <Link
          to="/help"
          replace
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-ink/20 bg-white px-4 font-semibold"
        >
          Talk with an advocate
        </Link>
      </div>

      <div className="no-print flex flex-wrap gap-2" role="group" aria-label="Filter flags">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            className={cn(
              "min-h-11 shrink-0 rounded-full px-3 py-2 text-sm font-semibold",
              filter === item.id ? "bg-ink text-white" : "bg-white text-ink",
            )}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <ol className="grid gap-4">
        {flags.map((flag) => {
          const hidden = filter !== "all" && flag.severity !== filter;
          return (
            <li
              key={flag.id}
              className={cn(
                "flag-card rounded-2xl bg-card p-5 shadow-card",
                hidden && "screen-filter-hidden",
              )}
            >
              <p
                className={cn(
                  "text-xs font-bold uppercase tracking-wide",
                  flag.severity === "likely-denial" && "text-[#6f221f]",
                  flag.severity === "worth-checking" && "text-[#6b4a12]",
                  flag.severity === "info" && "text-pine",
                )}
              >
                {severityLabel(flag.severity)} · {flag.formSection}
              </p>
              <h2 className="mt-1 font-serif text-2xl">{flag.title}</h2>
              <p className="mt-2 leading-relaxed">{flag.plainLanguage}</p>
              <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d3832]">
                The Indiana rule, in plain words
              </h3>
              <p className="mt-1 text-sm leading-relaxed">{flag.indianaRule}</p>
              <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d3832]">
                What you can add
              </h3>
              <p className="mt-1 text-sm leading-relaxed">{flag.whatYouCanAdd}</p>
              <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d3832]">
                Source
              </h3>
              <CitationList citations={flag.citations} />
            </li>
          );
        })}
      </ol>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Before you file the real forms</h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm leading-relaxed">
          <li>Sign and date PO-0100. The form says you affirm the facts under penalties for perjury.</li>
          <li>Fill out the confidential form, PO-0104, and the notice of exclusion. Do not put a secret address on the petition.</li>
          <li>There is no filing fee for this kind of case, the instructions say.</li>
          <li>If a hearing is set, go. The form says the court may dismiss the case if you do not appear.</li>
          <li>If you are unsure what to write, talk with an advocate before you file. Do not add facts that did not happen.</li>
        </ul>
      </section>
    </div>
  );
}
