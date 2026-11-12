import { useEffect, useMemo, useState } from "react";
import type { Citation } from "../domain/types";
import { Link } from "react-router-dom";
import { review } from "../domain/engine";
import { severityLabel } from "../domain/labels";
import type { Flag, Severity } from "../domain/types";
import { Button } from "../components/ui/button";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { SourceQuote } from "../components/SourceQuote";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import {
  CLARITY_UNAVAILABLE,
  clarityRetryNote,
  requestClarityReview,
  type ClaritySuggestion,
} from "../clarity/review";
import { AI_SOURCE_LINKS, aiReviewText, mergeAiFindings } from "../clarity/findings";
import { maskKnownNames, petitionNarrative, scrubLeftovers } from "../redact/narrative";
import type { RedactionMode } from "../redact/client";
import { MODEL_NOT_LOADED, PATTERNS_ONLY, shownCount, shownCountText } from "./results-status";
import { PERJURY_PLAIN } from "./perjury-plain";
import { MisreadNote, ReadFromFilePanel, readMayBeWrong, readWasCorrected } from "./read-from-file";

function CitationList({ citations }: { citations: Citation[] }) {
  const [first, ...rest] = citations;
  if (!first) return null;
  return (
    <div className="mt-2 grid gap-3 text-sm">
      <CitationItem citation={first} />
      {rest.length > 0 ? (
        <details className="more-sources border border-ink/15 bg-sand px-3 py-2">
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
      <cite className="block font-semibold not-italic [overflow-wrap:anywhere]">
        {citation.document}, {citation.location}
      </cite>
      <SourceQuote className="mt-1 block leading-relaxed text-[#3d4551]" quote={citation.quote} />
    </div>
  );
}

const FILTERS: { id: "all" | Severity; label: string }[] = [
  { id: "all", label: "All" },
  { id: "likely-denial", label: "Listed denial reasons" },
  { id: "worth-checking", label: "Worth checking" },
  { id: "info", label: "Good to know" },
];

interface HiddenCopy {
  label: string;
  byId: Record<string, { plainLanguage: string; whatYouCanAdd: string }>;
  mode: RedactionMode;
}

type ClarityState =
  | { status: "loading" }
  | { status: "ready"; suggestions: ClaritySuggestion[]; disclaimer: string }
  | { status: "unavailable"; retryAfterSeconds: number | null }
  | { status: "skipped"; message: string };

const linkClass =
  "inline-flex min-h-11 items-center justify-center border border-navy bg-white px-4 font-semibold text-navy hover:bg-sand";

const AI_CATEGORY_LABELS: Record<ClaritySuggestion["category"], string> = {
  when: "When",
  where: "Where",
  what: "What happened",
  witness: "Who was there",
  vague: "Clarity",
  inconsistency: "Inconsistent detail",
  "boxes-mismatch": "Boxes and description",
};

function UnavailableReview({ retryAfterSeconds }: { retryAfterSeconds: number | null }) {
  const retry = retryAfterSeconds === null ? null : clarityRetryNote(retryAfterSeconds);
  return (
    <div className="mt-3 grid gap-2" role="status">
      <p className="text-sm">{CLARITY_UNAVAILABLE}</p>
      {retry ? <p className="text-sm">{retry}</p> : null}
    </div>
  );
}

export function ResultsPage() {
  usePageTitle("Results");
  const { petition, setStep, startFresh, importReport } = usePetition();
  const corrected = readWasCorrected(petition);
  const showMisread = importReport !== null && readMayBeWrong(importReport) && !corrected;
  const fixRead = () => setStep(0);
  const headingRef = useFocusHeading(petition.practiceLabel, true);
  const flags = useMemo(() => review(petition), [petition]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  // Only speak after the user picks a filter. The AI panel already announces its own results.
  const [filterPicked, setFilterPicked] = useState(false);
  const [hideDetails, setHideDetails] = useState(true);
  const [hidden, setHidden] = useState<HiddenCopy | null>(null);
  const [hideFailed, setHideFailed] = useState(false);
  const [clarity, setClarity] = useState<ClarityState>({ status: "loading" });
  const likely = flags.filter((flag) => flag.severity === "likely-denial").length;
  const check = flags.filter((flag) => flag.severity === "worth-checking").length;
  const info = flags.filter((flag) => flag.severity === "info").length;

  // A closed <details> hides its contents in print whatever the CSS says, so open the
  // "More sources" boxes for printing and close the ones we opened afterwards.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = Array.from(document.querySelectorAll<HTMLDetailsElement>("details.more-sources:not([open])"));
      for (const d of opened) d.open = true;
    };
    const after = () => {
      for (const d of opened) d.open = false;
      opened = [];
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const ai = useMemo(
    () =>
      clarity.status === "ready"
        ? mergeAiFindings(flags, clarity.suggestions, petition)
        : { shown: [], duplicates: 0 },
    [clarity, flags, petition],
  );

  useEffect(() => {
    let cancelled = false;
    setHidden(null);
    setHideFailed(false);
    setClarity({ status: "loading" });
    const snapshot = review(petition);
    void (async () => {
      try {
        const { redactMany, redactText } = await import("../redact/client");
        const names = [petition.petitionerName, petition.respondentName];
        const narrative = await redactText(petitionNarrative(petition));
        const pieces = [
          petition.practiceLabel,
          ...snapshot.flatMap((flag) => [flag.plainLanguage, flag.whatYouCanAdd]),
        ];
        const many = await redactMany(pieces);
        if (cancelled) return;
        const incidentText = petition.incidents
          .map((incident) => incident.description.trim())
          .filter((description) => description.length > 0)
          .join(" ");
        const safeNarrative = scrubLeftovers(maskKnownNames(narrative.text, names));
        const byId: HiddenCopy["byId"] = {};
        snapshot.forEach((flag, index) => {
          const plainLanguage = many.texts[1 + index * 2];
          const whatYouCanAdd = many.texts[2 + index * 2];
          if (plainLanguage === undefined || whatYouCanAdd === undefined) return;
          byId[flag.id] = { plainLanguage, whatYouCanAdd };
        });
        setHidden({
          label: maskKnownNames(many.texts[0] ?? "Practice petition", names),
          byId: Object.fromEntries(
            Object.entries(byId).map(([id, copy]) => [
              id,
              {
                plainLanguage: maskKnownNames(copy.plainLanguage, names),
                whatYouCanAdd: maskKnownNames(copy.whatYouCanAdd, names),
              },
            ]),
          ),
          mode: many.mode,
        });
        if (incidentText.length < 20 || incidentText === "Uploaded petition") {
          setClarity({
            status: "skipped",
            message: "Clarity review was not sent. There is not enough incident text to review.",
          });
          return;
        }
        if (narrative.mode !== "model") {
          setClarity({
            status: "skipped",
            message: MODEL_NOT_LOADED,
          });
          return;
        }
        const clarityReview = await requestClarityReview(aiReviewText(petition, safeNarrative), {
          cache: true,
        });
        if (cancelled) return;
        setClarity(
          clarityReview.status === "ok"
            ? {
                status: "ready",
                suggestions: clarityReview.suggestions,
                disclaimer: clarityReview.disclaimer,
              }
            : { status: "unavailable", retryAfterSeconds: clarityReview.retryAfterSeconds },
        );
      } catch {
        if (cancelled) return;
        setHideFailed(true);
        setClarity({ status: "unavailable", retryAfterSeconds: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [petition]);

  function shownLabel(): string {
    if (!hideDetails) return petition.practiceLabel;
    if (hidden) return hidden.label;
    return "Practice petition";
  }

  function shownFlag(flag: Flag, field: "plainLanguage" | "whatYouCanAdd"): string {
    if (!hideDetails) return flag[field];
    const copy = hidden?.byId[flag.id]?.[field];
    if (copy) return copy;
    return "Details stay hidden until the on-device check finishes.";
  }

  function printForAdvocate() {
    setHideDetails(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.print());
    });
  }

  return (
    <div className="grid gap-6">
      <header className="print-header">
        <p className="text-sm font-semibold uppercase tracking-wide text-clay">
          Practice checklist · Not a court order · Not legal advice
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="mt-2 text-3xl font-semibold text-navy outline-none">
          {shownLabel()}
        </h1>
        <p className="mt-3 max-w-3xl leading-relaxed" aria-live="polite">
          {likely === 0
            ? "No listed denial reason was flagged. That is not a promise that a judge will sign an order."
            : `${likely} ${likely === 1 ? "item matches" : "items match"} a reason the instructions list, or a definition those instructions quote. A judge decides the real petition.`}
        </p>
        <p className="mt-2 text-sm text-[#3d4551]">
          {check} worth a closer look · {info} {info === 1 ? "note" : "notes"} · {flags.length}{" "}
          total
        </p>
        {hideDetails ? (
          <p className="mt-2 text-sm">Personal details are hidden in this copy.</p>
        ) : null}
        {hidden?.mode === "validators" ? (
          <p className="mt-2 text-sm" role="status">
            {PATTERNS_ONLY}
          </p>
        ) : null}
        {showMisread && importReport ? (
          <MisreadNote report={importReport} onFix={fixRead} onStartFresh={startFresh} />
        ) : null}
        {petition.formRecognized === false && !showMisread ? (
          <div className="mt-4 border-l-4 border-clay bg-white p-4" role="status">
            <h2 className="text-xl font-semibold text-navy">We could not recognize this as form PO-0100</h2>
            <p className="mt-2 leading-relaxed">
              Too little of the July 2026 form was readable, so nothing here is scored as a listed
              denial reason. Answer the questions instead, or upload a clearer copy.
            </p>
            <Button type="button" className="mt-3" onClick={startFresh}>
              Answer the questions instead
            </Button>
          </div>
        ) : null}
        {hideFailed ? (
          <p className="mt-2 text-sm" role="status">
            Personal details could not be hidden on this device. Turn the switch off only if you
            are ready to see what you typed.
          </p>
        ) : null}
      </header>

      {importReport ? (
        <div className="no-print">
          <ReadFromFilePanel report={importReport} corrected={corrected} onFix={fixRead} />
        </div>
      ) : null}

      <div className="no-print flex flex-col gap-3 border border-ink/15 bg-white p-4">
        <label htmlFor="hide-personal-details" className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            id="hide-personal-details"
            type="checkbox"
            className="size-5 accent-pine"
            checked={hideDetails}
            onChange={(event) => setHideDetails(event.target.checked)}
          />
          Hide personal details
        </label>
        <p className="text-sm leading-relaxed text-[#3d4551]">
          Names, addresses, phone numbers, dates of birth, IDs, and case numbers are replaced with
          [REDACTED] before this page is shared or printed. The rule check itself still uses the
          answers in this tab.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button onClick={printForAdvocate} disabled={hideDetails && !hidden && !hideFailed}>
            Make a redacted copy to show an advocate
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            Print checklist or save as PDF
          </Button>
          <Link to="/check" replace className={linkClass} onClick={() => setStep(0)}>
            Edit answers
          </Link>
          <Link to="/help" replace className={linkClass}>
            Talk with an advocate
          </Link>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-2" role="group" aria-label="Filter flags">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            className={cn(
              "min-h-11 shrink-0 border px-3 py-2 text-sm font-semibold",
              filter === item.id ? "border-navy bg-navy text-white" : "border-ink/30 bg-white text-ink",
            )}
            onClick={() => {
              setFilter(item.id);
              setFilterPicked(true);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {filterPicked
          ? shownCountText(shownCount(flags.map((flag) => flag.severity), ai.shown.length, filter))
          : ""}
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ol className="grid gap-4">
          {flags.map((flag) => {
            const hiddenFlag = filter !== "all" && flag.severity !== filter;
            return (
              <li
                key={flag.id}
                className={cn(
                  "flag-card border border-ink/15 border-l-4 bg-white p-4",
                  flag.severity === "likely-denial" && "border-l-clay",
                  flag.severity === "worth-checking" && "border-l-gold",
                  flag.severity === "info" && "border-l-pine",
                  hiddenFlag && "screen-filter-hidden",
                )}
              >
                <p
                  className={cn(
                    "text-xs font-bold uppercase tracking-wide",
                    flag.severity === "likely-denial" && "text-clay",
                    flag.severity === "worth-checking" && "text-[#6b4a12]",
                    flag.severity === "info" && "text-pine",
                  )}
                >
                  {severityLabel(flag.severity)} · {flag.formSection}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-navy">{flag.title}</h2>
                <p className="mt-2 leading-relaxed">{shownFlag(flag, "plainLanguage")}</p>
                <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  The Indiana rule, in plain words
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{flag.indianaRule}</p>
                <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  What the instructions ask for
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{shownFlag(flag, "whatYouCanAdd")}</p>
                <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  A question to ask yourself
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{flag.question}</p>
                <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  Source
                </h3>
                <CitationList citations={flag.citations} />
              </li>
            );
          })}
          {ai.shown.map((finding, index) => {
            const source = AI_SOURCE_LINKS[finding.source];
            return (
              <li
                key={`ai-${finding.incident}-${finding.category}-${index}`}
                className={cn(
                  "flag-card border border-dashed border-ink/30 border-l-4 border-l-navy bg-white p-4",
                  filter !== "all" && filter !== "worth-checking" && "screen-filter-hidden",
                )}
              >
                <p className="text-xs font-bold uppercase tracking-wide text-navy">
                  AI suggestion · {finding.severity === "likely-issue" ? "Missing detail" : "Worth checking"} ·{" "}
                  {finding.incident > 0 ? `Incident ${finding.incident}` : "Whole petition"} ·{" "}
                  {AI_CATEGORY_LABELS[finding.category]}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-navy">{finding.issue}</h2>
                <p className="mt-2 leading-relaxed">{finding.why}</p>
                <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
                  A question to ask yourself
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{finding.questionToAskYourself}</p>
                <p className="mt-3 text-sm text-[#3d4551]">
                  {source ? (
                    <>
                      Based on:{" "}
                      <a className="underline" href={source.url} target="_blank" rel="noopener noreferrer">
                        {source.label}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      .{" "}
                    </>
                  ) : null}
                  An AI wrote this from the redacted text. It can be wrong, and it is not legal advice.
                  Only answer with what is true.
                </p>
              </li>
            );
          })}
        </ol>

        <section
          className="border border-ink/15 bg-white p-4 lg:sticky lg:top-4"
          aria-labelledby="clarity-heading"
          aria-busy={clarity.status === "loading"}
        >
          <h2 id="clarity-heading" className="text-xl font-semibold text-navy">
            AI review
          </h2>
          <p className="mt-2 text-sm font-semibold">AI suggestions, not legal advice</p>
          <p className="mt-2 text-sm leading-relaxed text-[#3d4551]">
            A redacted copy of what you wrote and the boxes you checked is sent to an AI reviewer. It
            looks for missing when, where, what, and who was there, unclear wording, and boxes that
            do not match the story. It is not legal advice.
          </p>
          {clarity.status === "loading" ? (
            <p className="mt-3 text-sm" role="status" aria-live="polite">
              Checking the redacted text. This can take up to 90 seconds.
            </p>
          ) : null}
          {clarity.status === "unavailable" ? (
            <UnavailableReview retryAfterSeconds={clarity.retryAfterSeconds} />
          ) : null}
          {clarity.status === "skipped" ? <p className="mt-3 text-sm" role="status" aria-live="polite">{clarity.message}</p> : null}
          {clarity.status === "ready" ? (
            <p className="mt-3 text-sm" role="status">
              {ai.shown.length === 0
                ? "No AI suggestions beyond the rule checks."
                : `${ai.shown.length} AI ${ai.shown.length === 1 ? "suggestion is" : "suggestions are"} listed with the checklist, labeled AI suggestion.`}
              {ai.duplicates > 0
                ? ` ${ai.duplicates} ${ai.duplicates === 1 ? "repeat was" : "repeats were"} left out because a rule check already covers ${ai.duplicates === 1 ? "it" : "them"}.`
                : ""}
            </p>
          ) : null}
          {clarity.status === "ready" ? (
            <p className="mt-3 text-sm leading-relaxed text-[#3d4551]">{clarity.disclaimer}</p>
          ) : null}
        </section>
      </div>

      <section className="border border-ink/15 bg-white p-4">
        <h2 className="text-xl font-semibold text-navy">Before you file the real forms</h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm leading-relaxed">
          <li>
            Sign and date PO-0100. The form says you sign under penalties for perjury.{" "}
            {PERJURY_PLAIN}
          </li>
          <li>Fill out the confidential form, PO-0104, and the notice of exclusion. Do not put a secret address on the petition.</li>
          <li>The PO-0102 instructions say there is no filing fee for this kind of case. Your county clerk can confirm.</li>
          <li>If a hearing is set, go. The form says the court may dismiss the case if you do not appear.</li>
          <li>If you are unsure what to write, talk with an advocate before you file. Do not add facts that did not happen.</li>
        </ul>
      </section>
    </div>
  );
}
