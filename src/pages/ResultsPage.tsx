import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { review } from "../domain/engine";
import { checkAnswers } from "../form/po0100-check";
import type { Flag, Severity } from "../domain/types";
import { Button } from "../components/ui/button";
import { focusForReader, useFocusHeading, usePageTitle } from "../lib/a11y";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import { mergeAiFindings } from "../clarity/findings";
import { maskKnownNames } from "../redact/narrative";
import type { RedactionMode } from "../redact/client";
import { PATTERNS_ONLY, shownCount, shownCountText } from "./results-status";
import { placeCheck } from "../form/placement";
import { buildFlow, screenForAnswer, screenPath } from "../app/fill/flow";
import { REVIEW_HELD_BACK, REVIEW_HELD_BACK_NOTE, UnavailableReview, useClarityReview } from "./clarity-run";
import { MisreadNote, ReadFromFilePanel, readMayBeWrong, readWasCorrected } from "./read-from-file";
import { AiSummary } from "./ai-summary";
import { FlagCard } from "./finding-card";
import { GroupedFindings } from "./finding-groups";
import { OpenStateProvider } from "./open-state";
import { TRUTH_NOTE } from "../domain/catalog";
import { severityLabel } from "../domain/labels";
import { SeverityLegend } from "./severity-legend";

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


const quietLink = "inline-flex min-h-11 items-center px-2 font-semibold text-pine underline underline-offset-4 hover:text-navy";

/** A hidden name never shows as "[REDACTED]'s sample petition". Samples are fictional, so say Sample petition. */
function safeLabel(masked: string, original: string): string {
  if (!masked.includes("[REDACTED]")) return masked;
  return /sample petition$/i.test(original) ? "Sample petition" : "Your petition";
}

export function ResultsPage() {
  usePageTitle("Results");
  const { petition, extras, startFresh, importReport } = usePetition();
  const location = useLocation();
  const guidedResults = location.state?.guidedResults === true;
  const corrected = readWasCorrected(petition);
  const showMisread = importReport !== null && readMayBeWrong(importReport) && !corrected;
  const navigate = useNavigate();
  /** Fixing what was read happens in the fill-out flow; FixReadLink opens it. */
  const fixRead = () => undefined;
  /** Opens the fill-out screen that asks the answer a finding is about. */
  const questionFor = (flag: Flag) => {
    let place: ReturnType<typeof placeCheck>;
    try {
      place = placeCheck(flag);
    } catch {
      return undefined;
    }
    if (!place.answer) return undefined;
    const screen = screenForAnswer(buildFlow({ petition, extras }), place.answer, place.incidentId);
    if (!screen) return undefined;
    const href = screenPath(screen);
    return { href, go: () => navigate(href, { replace: true }) };
  };
  const returnFocus = location.state?.returnFocus;
  const shouldRestoreFocus = returnFocus === "results-advocate" || returnFocus === "header-help";
  const headingRef = useFocusHeading(petition.practiceLabel, true, !shouldRestoreFocus);
  const flags = useMemo(
    () => guidedResults ? checkAnswers({ petition, extras }) : review(petition),
    [guidedResults, petition, extras],
  );
  const filter = FILTERS.find(({ id }) => id === location.state?.filter)?.id ?? "all";
  useEffect(() => {
    if (returnFocus !== "results-advocate" && returnFocus !== "header-help") return;
    const frame = requestAnimationFrame(() => focusForReader(document.getElementById(returnFocus)));
    return () => cancelAnimationFrame(frame);
  }, [returnFocus]);
  const [announcement, setAnnouncement] = useState("");
  const lastMessages = useRef({ review: "", privacy: "" });
  const [hideDetails, setHideDetails] = useState(true);
  const [hidden, setHidden] = useState<HiddenCopy | null>(null);
  const [hideFailed, setHideFailed] = useState(false);
  const clarity = useClarityReview(petition, extras);
  const likely = flags.filter((flag) => flag.severity === "likely-denial").length;
  const check = flags.filter((flag) => flag.severity === "worth-checking").length;
  const info = flags.filter((flag) => flag.severity === "info").length;

  // A closed <details> hides its contents in print whatever the CSS says, so open each finding's
  // Details and "More sources" boxes for printing and close the ones we opened afterwards.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = Array.from(document.querySelectorAll<HTMLDetailsElement>(
          "details.flag-details:not([open]), details.more-sources:not([open]), details.review-details:not([open])",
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
    const snapshot = flags;
    void (async () => {
      try {
        const { redactMany } = await import("../redact/client");
        if (cancelled) return;
        const names = [petition.petitionerName, petition.respondentName];
        const pieces = [
          petition.practiceLabel,
          ...snapshot.flatMap((flag) => [flag.plainLanguage, flag.whatYouCanAdd]),
        ];
        const many = await redactMany(pieces);
        if (cancelled) return;
        const byId: HiddenCopy["byId"] = {};
        snapshot.forEach((flag, index) => {
          const plainLanguage = many.texts[1 + index * 2];
          const whatYouCanAdd = many.texts[2 + index * 2];
          if (plainLanguage === undefined || whatYouCanAdd === undefined) return;
          byId[flag.id] = { plainLanguage, whatYouCanAdd };
        });
        setHidden({
          label: safeLabel(maskKnownNames(many.texts[0] ?? "Your petition", names), petition.practiceLabel),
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
      } catch {
        if (cancelled) return;
        setHideFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [flags, petition]);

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
  const waiting = isUpload && aiLoading;
  const skippedNote = clarity.status === "skipped"
    ? clarity.message === REVIEW_HELD_BACK ? REVIEW_HELD_BACK_NOTE : clarity.message
    : "";
  const reviewMessage = waiting
    ? "Checking your petition. This can take up to 3 minutes."
    : isUpload
      ? `Results are ready: ${likely} listed denial ${likely === 1 ? "reason" : "reasons"}, ${check} worth checking, ${info} good to know.`
      : aiLoading
        ? "Checking the redacted text. This can take up to 3 minutes. The rule checks are already done."
        : clarity.status === "ready"
          ? `AI review finished: ${ai.shown.length} ${ai.shown.length === 1 ? "suggestion" : "suggestions"}.`
          : clarity.status === "skipped"
            ? skippedNote
            : clarity.status === "unavailable"
              ? "AI review is not available right now. The rule checks are done."
              : "";
  const privacyMessage = [
    petition.formRecognized === false && !showMisread ? "We could not recognize this as form PO-0100." : "",
    hidden?.mode === "validators" ? PATTERNS_ONLY : "",
    hideFailed ? "Personal details could not be hidden on this device." : "",
  ].filter(Boolean).join(" ");

  useEffect(() => {
    const previous = lastMessages.current;
    lastMessages.current = { review: reviewMessage, privacy: privacyMessage };
    const message = [
      reviewMessage !== previous.review ? reviewMessage : "",
      privacyMessage !== previous.privacy ? privacyMessage : "",
    ].filter(Boolean).join(" ");
    if (message) setAnnouncement(message);
  }, [reviewMessage, privacyMessage]);
  return (
    <OpenStateProvider>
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
        {/* The page's one live region. It stays mounted from the wait to the answer and speaks the loading line, the
            finished check with any fallback note, and later the filter count, so a screen reader hears one voice. */}
        <p role="status" aria-live="polite" className="sr-only" data-testid="results-status">
          {announcement}
        </p>
        {waiting ? (
          <section className="rounded-lg bg-white p-5 shadow-card" data-testid="results-loading">
            <p className="flex items-center gap-2 text-lg font-semibold text-navy">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" className="size-6 shrink-0 animate-spin">
                <circle cx="12" cy="12" r="9" fill="none" stroke="#dfe1e2" strokeWidth="3" />
                <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="#005ea2" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Checking your petition
            </p>
            <p className="mt-2 leading-relaxed text-[#3d4551]">
              The rule checks are done. The AI review of a redacted copy usually takes under a minute and can take up
              to 3 minutes. All results show here together when it finishes.
            </p>
          </section>
        ) : null}
        {waiting ? null : (<>
        <section className="rounded-lg bg-white p-5 shadow-card" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="sr-only">
            Summary
          </h2>
          {/* Not a live region: on upload the one results-status line above says this, and on the form the heading takes focus. */}
          <p className="max-w-3xl text-lg leading-relaxed">
            {likely === 0
              ? "No listed denial reason was flagged. That is not a promise that a judge will sign an order."
              : `${likely} ${likely === 1 ? "item matches" : "items match"} a reason the instructions list, or a definition those instructions quote. A judge decides the real petition.`}
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="flex flex-col rounded bg-[#fdf1f1] px-2 py-3">
              <dt className="text-xs font-semibold text-clay sm:text-sm">{severityLabel("likely-denial")}s</dt>
              <dd className="order-first text-2xl font-semibold text-clay">{likely}</dd>
            </div>
            <div className="flex flex-col rounded bg-[#fdf6e7] px-2 py-3">
              <dt className="text-xs font-semibold text-[#6b4a12] sm:text-sm">{severityLabel("worth-checking")}</dt>
              <dd className="order-first text-2xl font-semibold text-[#6b4a12]">{check}</dd>
            </div>
            <div className="flex flex-col rounded bg-[#e8f1fa] px-2 py-3">
              <dt className="text-xs font-semibold text-pine sm:text-sm">{severityLabel("info")}</dt>
              <dd className="order-first text-2xl font-semibold text-pine">{info}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-[#3d4551]">
            {flags.length} total
          </p>
        </section>
        <SeverityLegend />
        {hidden?.mode === "validators" ? (
          <p className="text-sm">
            {PATTERNS_ONLY}
          </p>
        ) : null}
        {showMisread && importReport ? (
          <MisreadNote report={importReport} onFix={fixRead} onStartFresh={() => startFresh()} />
        ) : null}
        {petition.formRecognized === false && !showMisread ? (
          <div className="rounded-lg border-l-4 border-clay bg-white p-5 shadow-card">
            <h2 className="text-xl font-semibold text-navy">We could not recognize this as form PO-0100</h2>
            <p className="mt-2 leading-relaxed">
              This may be the wrong document. We could not find the July 2026 PO-0100 petition in it, or
              the copy is too hard to read. Nothing here is scored as a listed denial reason. Check that you
              picked your petition, upload a clearer copy, or answer the questions instead.
            </p>
            <Button type="button" className="mt-3" onClick={() => startFresh()}>
              Answer the questions instead
            </Button>
          </div>
        ) : null}
        {hideFailed ? (
          <p className="text-sm">
            Personal details could not be hidden on this device. Turn the switch off only if you
            are ready to see what you typed.
          </p>
        ) : null}
        </>)}
      </header>
      {waiting ? null : (<>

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
            <Link to="/fill/check" replace className={quietLink}>
              Edit answers
            </Link>
            {/* Help reads this state to offer "Back to your results" and to restore the results the filer came from. */}
            <Link
              id="results-advocate"
              to="/help"
              replace
              state={{
                from: `${location.pathname}${location.search}`,
                returnState: { ...location.state, filter, returnFocus: "results-advocate" },
              }}
              className={quietLink}
            >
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

      <div className="grid items-start gap-8">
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
                    "min-h-11 max-w-full min-w-0 whitespace-normal rounded-[1.5rem] border px-4 py-2 text-sm font-semibold",
                    filter === item.id ? "border-navy bg-navy text-white" : "border-ink/25 bg-white text-ink hover:border-navy",
                  )}
                  onClick={() => {
                    navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...location.state, filter: item.id } });
                    setAnnouncement(shownCountText(shownCount(flags.map((flag) => flag.severity), 0, item.id)));
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <p className="truth-note rounded-lg bg-[#e8eef5] px-4 py-3 text-sm leading-relaxed text-navy">
            {TRUTH_NOTE}
          </p>
          <GroupedFindings
            flags={flags}
            hiddenGroups={filter === "all" ? [] : FILTERS.flatMap((item) => (item.id === "all" || item.id === filter ? [] : [item.id]))}
            renderCard={(flag) => (
              <FlagCard
                key={flag.id}
                flag={flag}
                problem={shownFlag(flag, "plainLanguage")}
                change={shownFlag(flag, "whatYouCanAdd")}
                hidden={filter !== "all" && flag.severity !== filter}
                headingLevel={4}
                question={questionFor(flag)}
              />
            )}
          />
        </section>

        <section
          className="max-w-3xl rounded-lg bg-white p-5 shadow-card"
          aria-labelledby="clarity-heading"
          aria-busy={aiLoading}
        >
          <h2 id="clarity-heading" className="text-xl font-semibold text-navy">
            AI review
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3d4551]">
            Only a redacted copy of your answers goes to the AI reviewer automatically. It looks for missing
            details and unclear wording.
          </p>
          <div className="mt-4 text-sm">
            {aiLoading ? (
              <div className="grid gap-3">
                <p className="flex items-center gap-2 font-semibold text-navy">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" className="size-5 shrink-0 animate-spin">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="#dfe1e2" strokeWidth="3" />
                    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="#005ea2" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Checking the redacted text.
                </p>
                <p className="text-[#3d4551]">This can take up to 3 minutes. The rule checks are already done.</p>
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
            {skippedNote ? <p>{skippedNote}</p> : null}
            {clarity.status === "ready" ? (
              <AiSummary suggestions={ai.shown} duplicates={ai.duplicates} disclaimer={clarity.disclaimer} />
            ) : null}
          </div>
        </section>
      </div>

      <section className="rounded-lg bg-[#e8eef5] p-5">
        <h2 className="text-xl font-semibold text-navy">Before you give it to the court</h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm leading-relaxed">
          <li>
            Sign and date PO-0100. The reminder above about telling the truth applies when you sign.
          </li>
          <li>Fill out the confidential form, PO-0104, and the notice of exclusion. Do not put a secret address on the petition.</li>
          <li>The PO-0102 instructions say there is no fee for this kind of case. Your county clerk can confirm.</li>
          <li>If a hearing is set, go. The court may dismiss the case if you do not appear.</li>
          <li>Not sure what to write? Talk with an advocate before you turn it in.</li>
        </ul>
      </section>
      </>)}
    </div>
    </OpenStateProvider>
  );
}
