import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { review } from "../domain/engine";
import type { Flag, Severity } from "../domain/types";
import { Button } from "../components/ui/button";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import {
  CLARITY_UNAVAILABLE,
  clarityRetryNote,
  requestClarityReviewWithConsent,
  type ClaritySuggestion,
} from "../clarity/review";
import { AI_SOURCE_LINKS, aiReviewText, mergeAiFindings } from "../clarity/findings";
import { maskKnownNames, petitionNarrative, scrubLeftovers } from "../redact/narrative";
import type { RedactionMode } from "../redact/client";
import { MODEL_NOT_LOADED, PATTERNS_ONLY, shownCount, shownCountText } from "./results-status";
import { MisreadNote, ReadFromFilePanel, readMayBeWrong, readWasCorrected } from "./read-from-file";
import { AiCard, FlagCard } from "./finding-card";
import { TRUTH_NOTE } from "../domain/catalog";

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
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; suggestions: ClaritySuggestion[]; disclaimer: string }
  | { status: "unavailable"; retryAfterSeconds: number | null }
  | { status: "skipped"; message: string };

const quietLink = "inline-flex min-h-11 items-center px-2 font-semibold text-pine underline underline-offset-4 hover:text-navy";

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
    <div className="grid gap-2">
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
  const [clarity, setClarity] = useState<ClarityState>({ status: "idle" });
  const [reviewConsent, setReviewConsent] = useState(false);
  const [reviewText, setReviewText] = useState<string | null>(null);
  const likely = flags.filter((flag) => flag.severity === "likely-denial").length;
  const check = flags.filter((flag) => flag.severity === "worth-checking").length;
  const info = flags.filter((flag) => flag.severity === "info").length;

  // A closed <details> hides its contents in print whatever the CSS says, so open each finding's
  // Details and "More sources" boxes for printing and close the ones we opened afterwards.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = Array.from(document.querySelectorAll<HTMLDetailsElement>(
          "details.flag-details:not([open]), details.more-sources:not([open])",
        ));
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
    setClarity({ status: "idle" });
    setReviewConsent(false);
    setReviewText(null);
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
          label: maskKnownNames(many.texts[0] ?? "Your petition", names),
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
        setReviewText(aiReviewText(petition, safeNarrative));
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

  async function setAiReviewConsent(consented: boolean) {
    setReviewConsent(consented);
    if (!consented || reviewText === null) return;
    setClarity({ status: "loading" });
    const pending = requestClarityReviewWithConsent(consented, reviewText, { cache: true });
    if (pending === null) return;
    const clarityReview = await pending;
    setClarity(
      clarityReview.status === "ok"
        ? {
            status: "ready",
            suggestions: clarityReview.suggestions,
            disclaimer: clarityReview.disclaimer,
          }
        : { status: "unavailable", retryAfterSeconds: clarityReview.retryAfterSeconds },
    );
  }

  function shownLabel(): string {
    if (!hideDetails) return petition.practiceLabel;
    if (hidden) return hidden.label;
    return "Your petition";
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

  const isUpload = importReport !== null || petition.practiceLabel === "Uploaded petition";
  const aiLoading = clarity.status === "loading";
  return (
    <div className="grid gap-8">
      <header className="print-header grid gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-clay">
            Your checklist · Not a court order
          </p>
          <h1 ref={headingRef} tabIndex={-1} className="mt-2 text-3xl font-semibold text-navy outline-none sm:text-4xl">
            {isUpload ? "Your petition check" : shownLabel()}
          </h1>
        </div>
        <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="sr-only">
            Summary
          </h2>
          <p className="max-w-3xl text-lg leading-relaxed" aria-live="polite">
            {likely === 0
              ? "No listed denial reason was flagged. That is not a promise that a judge will sign an order."
              : `${likely} ${likely === 1 ? "item matches" : "items match"} a reason the instructions list, or a definition those instructions quote. A judge decides the real petition.`}
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="flex flex-col rounded bg-[#fdf1f1] px-2 py-3">
              <dt className="text-xs font-semibold text-clay sm:text-sm">Listed denial reasons</dt>
              <dd className="order-first text-2xl font-semibold text-clay">{likely}</dd>
            </div>
            <div className="flex flex-col rounded bg-[#fdf6e7] px-2 py-3">
              <dt className="text-xs font-semibold text-[#6b4a12] sm:text-sm">worth a closer look</dt>
              <dd className="order-first text-2xl font-semibold text-[#6b4a12]">{check}</dd>
            </div>
            <div className="flex flex-col rounded bg-[#e8f1fa] px-2 py-3">
              <dt className="text-xs font-semibold text-pine sm:text-sm">{info === 1 ? "note" : "notes"}</dt>
              <dd className="order-first text-2xl font-semibold text-pine">{info}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-[#3d4551]">
            {flags.length} total
          </p>
        </section>
        {hidden?.mode === "validators" ? (
          <p className="text-sm" role="status">
            {PATTERNS_ONLY}
          </p>
        ) : null}
        {showMisread && importReport ? (
          <MisreadNote report={importReport} onFix={fixRead} onStartFresh={startFresh} />
        ) : null}
        {petition.formRecognized === false && !showMisread ? (
          <div className="rounded-lg border-l-4 border-clay bg-white p-5 shadow-card" role="status">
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
          <p className="text-sm" role="status">
            Personal details could not be hidden on this device. Turn the switch off only if you
            are ready to see what you typed.
          </p>
        ) : null}
      </header>

      <section className="no-print grid gap-4 rounded-lg bg-white p-5 shadow-card" aria-labelledby="actions-heading">
        <h2 id="actions-heading" className="sr-only">
          Save or share this check
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button size="lg" onClick={() => window.print()}>
            Print or save as PDF
          </Button>
          <Button variant="secondary" onClick={printForAdvocate} disabled={hideDetails && !hidden && !hideFailed}>
            Make a private copy for an advocate
          </Button>
          <div className="flex flex-wrap gap-x-2">
            <Link to="/check" replace className={quietLink} onClick={() => setStep(0)}>
              Edit answers
            </Link>
            <Link to="/help" replace className={quietLink}>
              Talk with an advocate
            </Link>
          </div>
        </div>
        <div className="border-t border-ink/10 pt-3">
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
            Names, addresses, phone numbers, birth dates, IDs, and case numbers show as [REDACTED]
            when you print or share. The check still uses your answers.
          </p>
        </div>
      </section>

      {importReport ? (
        <div className="no-print">
          <ReadFromFilePanel report={importReport} corrected={corrected} onFix={fixRead} />
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="grid gap-4" aria-labelledby="findings-heading">
          <div className="grid gap-3">
            <h2 id="findings-heading" className="text-2xl font-semibold text-navy">
              What to look at
            </h2>
            <div className="no-print flex flex-wrap gap-2" role="group" aria-label="Filter flags">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  className={cn(
                    "min-h-11 shrink-0 rounded-[1.5rem] border px-4 py-2 text-sm font-semibold",
                    filter === item.id ? "border-navy bg-navy text-white" : "border-ink/25 bg-white text-ink hover:border-navy",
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
          </div>
          <p role="status" className="sr-only">
            {filterPicked
              ? shownCountText(shownCount(flags.map((flag) => flag.severity), ai.shown.length, filter))
              : ""}
          </p>
          <p className="truth-note rounded-lg bg-[#e8eef5] px-4 py-3 text-sm leading-relaxed text-navy">
            {TRUTH_NOTE}
          </p>
          <ol className="grid gap-3 sm:gap-4">
            {flags.map((flag) => (
              <FlagCard
                key={flag.id}
                flag={flag}
                problem={shownFlag(flag, "plainLanguage")}
                change={shownFlag(flag, "whatYouCanAdd")}
                hidden={filter !== "all" && flag.severity !== filter}
              />
            ))}
            {ai.shown.map((finding, index) => (
              <AiCard
                key={`ai-${finding.incident}-${finding.category}-${index}`}
                eyebrow={`AI suggestion · ${finding.severity === "likely-issue" ? "Missing detail" : "Worth checking"} · ${
                  finding.incident > 0 ? `Incident ${finding.incident}` : "Whole petition"
                } · ${AI_CATEGORY_LABELS[finding.category]}`}
                issue={finding.issue}
                why={finding.why}
                question={finding.questionToAskYourself}
                source={AI_SOURCE_LINKS[finding.source]}
                hidden={filter !== "all" && filter !== "worth-checking"}
              />
            ))}
          </ol>
        </section>

        <section
          className="rounded-lg bg-white p-5 shadow-card lg:sticky lg:top-4"
          aria-labelledby="clarity-heading"
          aria-busy={aiLoading}
        >
          <h2 id="clarity-heading" className="text-xl font-semibold text-navy">
            AI review
          </h2>
          <p className="mt-2 text-sm font-semibold">AI suggestions, not legal advice</p>
          <p className="mt-2 text-sm leading-relaxed text-[#3d4551]">
            The AI review is off unless you choose it. If you turn it on, only a redacted copy of
            your answers goes to the AI reviewer to look for missing details and unclear wording.
          </p>
          {clarity.status === "idle" ? (
            <div className="mt-4 border-t border-ink/10 pt-3">
              <label htmlFor="allow-ai-review" className="flex min-h-11 items-center gap-3 font-semibold">
                <input
                  id="allow-ai-review"
                  type="checkbox"
                  className="size-5 accent-pine"
                  checked={reviewConsent}
                  disabled={reviewText === null}
                  onChange={(event) => void setAiReviewConsent(event.target.checked)}
                />
                Send my redacted answers for AI review
              </label>
              <p className="text-sm leading-relaxed text-[#3d4551]">
                {reviewText === null
                  ? "Preparing the redacted copy on this device. Nothing has been sent."
                  : "Off by default. Nothing is sent until you turn this on."}
              </p>
            </div>
          ) : null}
          <div className="mt-4 text-sm" role="status" aria-live="polite">
            {aiLoading ? (
              <div className="grid gap-3">
                <p className="flex items-center gap-2 font-semibold text-navy">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" className="size-5 shrink-0 animate-spin">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="#dfe1e2" strokeWidth="3" />
                    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="#005ea2" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Checking the redacted text.
                </p>
                <p className="text-[#3d4551]">This can take up to 90 seconds. The rule checks are already done.</p>
                <div className="grid gap-2" aria-hidden="true">
                  <span className="block h-3 w-full animate-pulse rounded bg-sand" />
                  <span className="block h-3 w-5/6 animate-pulse rounded bg-sand" />
                  <span className="block h-3 w-2/3 animate-pulse rounded bg-sand" />
                </div>
              </div>
            ) : null}
            {clarity.status === "unavailable" ? (
              <UnavailableReview retryAfterSeconds={clarity.retryAfterSeconds} />
            ) : null}
            {clarity.status === "skipped" ? <p>{clarity.message}</p> : null}
            {clarity.status === "ready" ? (
              <p>
                {ai.shown.length === 0
                  ? "No AI suggestions beyond the rule checks."
                  : `${ai.shown.length} AI ${ai.shown.length === 1 ? "suggestion is" : "suggestions are"} listed with the checklist, labeled AI suggestion.`}
                {ai.duplicates > 0
                  ? ` ${ai.duplicates} ${ai.duplicates === 1 ? "repeat was" : "repeats were"} left out because a rule check already covers ${ai.duplicates === 1 ? "it" : "them"}.`
                  : ""}
              </p>
            ) : null}
          </div>
          {clarity.status === "ready" ? (
            <p className="mt-3 text-sm leading-relaxed text-[#3d4551]">{clarity.disclaimer}</p>
          ) : null}
        </section>
      </div>

      <section className="rounded-lg bg-[#e8eef5] p-5">
        <h2 className="text-xl font-semibold text-navy">Before you file</h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm leading-relaxed">
          <li>
            Sign and date PO-0100. The reminder above about telling the truth applies when you sign.
          </li>
          <li>Fill out the confidential form, PO-0104, and the notice of exclusion. Do not put a secret address on the petition.</li>
          <li>The PO-0102 instructions say there is no filing fee for this kind of case. Your county clerk can confirm.</li>
          <li>If a hearing is set, go. The court may dismiss the case if you do not appear.</li>
          <li>Not sure what to write? Talk with an advocate before you file.</li>
        </ul>
      </section>
    </div>
  );
}
