import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { TRUTH_NOTE } from "../domain/catalog";
import type { Flag } from "../domain/types";
import { AI_SOURCE_LINKS, mergeAiFindings } from "../clarity/findings";
import { clarityRetryNote, CLARITY_UNAVAILABLE } from "../clarity/review";
import { Button } from "../components/ui/button";
import type { FormAnswers } from "../form/answers";
import { fieldForFinding, stepsForFinding } from "../form/steps";
import { checkedPetition } from "../form/po0100-check";
import { PUBLIC_REMINDER, nextSteps, type NextStep } from "../form/next-steps";
import type { FillResult } from "../form/po0100-fill";
import { sendClarityReview, type ClarityState } from "./clarity-run";
import { AiCard, FlagCard } from "./finding-card";

export function mustFix(flags: readonly Flag[]): Flag[] {
  return flags.filter((flag) => flag.severity === "likely-denial");
}

function questionLink(flag: Flag, go?: (flag: Flag) => void) {
  const step = stepsForFinding(flag.ruleId, flag.formSection)[0];
  if (!go || !step) return undefined;
  return { href: `#${fieldForFinding(flag) ?? step}`, go: () => go(flag) };
}

export function FindingList({
  flags,
  onGoToQuestion,
}: {
  flags: readonly Flag[];
  onGoToQuestion?: (flag: Flag) => void;
}) {
  return (
    <ol className="grid gap-3">
      {flags.map((flag) => (
        <FlagCard
          key={flag.id}
          flag={flag}
          problem={flag.plainLanguage}
          change={flag.whatYouCanAdd}
          hidden={false}
          question={questionLink(flag, onGoToQuestion)}
        />
      ))}
    </ol>
  );
}

/** Findings for the step the person is on. Updates as they type. */
export function StepFindings({ flags }: { flags: readonly Flag[] }) {
  return (
    <section className="grid gap-3" aria-labelledby="step-checks-heading">
      <h2 id="step-checks-heading" className="text-xl font-semibold text-navy">
        Checks for this step
      </h2>
      {flags.length === 0 ? (
        <p className="text-sm">Nothing to look at on this step right now.</p>
      ) : (
        <>
          <p className="text-sm">
            {flags.length} {flags.length === 1 ? "thing" : "things"} to look at. These update as you type.
          </p>
          <FindingList flags={flags} />
        </>
      )}
    </section>
  );
}

function Counts({ flags }: { flags: readonly Flag[] }) {
  const likely = mustFix(flags).length;
  const check = flags.filter((flag) => flag.severity === "worth-checking").length;
  const info = flags.filter((flag) => flag.severity === "info").length;
  return (
    <dl className="grid grid-cols-3 gap-3 text-center">
      <div className="flex flex-col rounded bg-[#fdf1f1] px-2 py-3">
        <dt className="text-xs font-semibold text-clay sm:text-sm">Must fix</dt>
        <dd className="order-first text-2xl font-semibold text-clay">{likely}</dd>
      </div>
      <div className="flex flex-col rounded bg-[#fdf6e7] px-2 py-3">
        <dt className="text-xs font-semibold text-[#6b4a12] sm:text-sm">Worth a look</dt>
        <dd className="order-first text-2xl font-semibold text-[#6b4a12]">{check}</dd>
      </div>
      <div className="flex flex-col rounded bg-[#e8f1fa] px-2 py-3">
        <dt className="text-xs font-semibold text-pine sm:text-sm">Good to know</dt>
        <dd className="order-first text-2xl font-semibold text-pine">{info}</dd>
      </div>
    </dl>
  );
}

export function CheckStep({
  answers,
  flags,
  onGoToQuestion,
}: {
  answers: FormAnswers;
  flags: readonly Flag[];
  onGoToQuestion?: (flag: Flag) => void;
}) {
  const [clarity, setClarity] = useState<ClarityState>({ status: "loading" });
  const petition = useMemo(() => checkedPetition(answers), [answers]);
  const ai = useMemo(
    () => (clarity.status === "ready" ? mergeAiFindings([...flags], clarity.suggestions, petition) : { shown: [], duplicates: 0 }),
    [clarity, flags, petition],
  );
  const likely = mustFix(flags).length;

  useEffect(() => {
    let cancelled = false;
    setClarity({ status: "loading" });

    async function reviewIncidents() {
      try {
        const [{ redactText }, { petitionNarrative }] = await Promise.all([
          import("../redact/client"),
          import("../redact/narrative"),
        ]);
        if (cancelled) return;
        const narrative = await redactText(petitionNarrative(petition));
        if (cancelled) return;
        const result = await sendClarityReview(petition, narrative);
        if (!cancelled) setClarity(result);
      } catch {
        if (!cancelled) setClarity({ status: "unavailable", retryAfterSeconds: null });
      }
    }

    void reviewIncidents();
    return () => { cancelled = true; };
  }, [petition]);

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 rounded-lg bg-white p-5 shadow-card" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="text-xl font-semibold text-navy">
          Summary
        </h2>
        <p className="leading-relaxed">
          {likely === 0
            ? "Nothing matches a reason the instructions list for denying a petition. That is not a promise that a judge will sign an order."
            : `${likely} ${likely === 1 ? "thing matches" : "things match"} a reason the instructions list for denying a petition. Fix ${likely === 1 ? "it" : "them"} before you download, if you can.`}
        </p>
        <Counts flags={flags} />
      </section>
      <p className="rounded-lg bg-[#e8eef5] px-4 py-3 text-sm leading-relaxed text-navy">{TRUTH_NOTE}</p>
      <p className="text-sm">
        Want a copy of this list to print or share with an advocate?{" "}
        <Link to="/results" replace className="font-semibold text-pine underline">
          Open the printable results
        </Link>
      </p>
      <section className="grid gap-3" aria-labelledby="all-checks-heading">
        <h2 id="all-checks-heading" className="text-xl font-semibold text-navy">
          Everything the check found
        </h2>
        {flags.length === 0 ? <p>The check found nothing to look at.</p> : <FindingList flags={flags} onGoToQuestion={onGoToQuestion} />}
        {ai.shown.length > 0 ? (
          <ol className="grid gap-3">
            {ai.shown.map((finding, index) => (
              <AiCard
                key={`ai-${finding.incident}-${finding.category}-${index}`}
                eyebrow={`AI suggestion · ${finding.incident > 0 ? `Incident ${finding.incident}` : "Whole petition"}`}
                issue={finding.issue}
                why={finding.why}
                question={finding.questionToAskYourself}
                source={AI_SOURCE_LINKS[finding.source]}
                hidden={false}
              />
            ))}
          </ol>
        ) : null}
      </section>
      <section className="grid gap-3 rounded-lg bg-white p-5 shadow-card" aria-labelledby="ai-heading" aria-busy={clarity.status === "loading"}>
        <h2 id="ai-heading" className="text-xl font-semibold text-navy">
          AI review
        </h2>
        <p className="text-sm leading-relaxed">
          Only a redacted copy of your answers goes to the AI reviewer automatically. It looks for
          missing details and unclear wording. The rule checks run on this device.
        </p>
        <p className="text-sm font-semibold">AI suggestions, not legal advice</p>
        <div className="text-sm" role="status" aria-live="polite">
          {clarity.status === "loading" ? <p>Checking the redacted text. This can take up to 90 seconds.</p> : null}
          {clarity.status === "unavailable" ? (
            <>
              <p>{CLARITY_UNAVAILABLE}</p>
              {clarity.retryAfterSeconds === null ? null : <p>{clarityRetryNote(clarity.retryAfterSeconds)}</p>}
            </>
          ) : null}
          {clarity.status === "skipped" ? <p>{clarity.message}</p> : null}
          {clarity.status === "ready" ? (
            <p>
              {ai.shown.length === 0
                ? "No AI suggestions beyond the rule checks."
                : `${ai.shown.length} AI ${ai.shown.length === 1 ? "suggestion is" : "suggestions are"} listed above, labeled AI suggestion.`}
            </p>
          ) : null}
        </div>
        {clarity.status === "ready" ? <p className="text-sm text-[#3d4551]">{clarity.disclaimer}</p> : null}
      </section>
    </div>
  );
}

function SourcedList({ items }: { items: readonly NextStep[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item.id} className="border-l-4 border-pine bg-white px-4 py-3">
          <p className="leading-relaxed">{item.text}</p>
          <p className="mt-1 text-xs text-[#3d4551] [overflow-wrap:anywhere]">
            Source: {item.sources.map((source) => `${source.document.split(",")[0]}, ${source.location}`).join("; ")}
          </p>
        </li>
      ))}
    </ul>
  );
}

let blankPdf: Promise<Uint8Array> | null = null;

/** The official blank PO-0100, bundled with the site. It is fetched from this site only, once. */
export function loadBlankPo0100(): Promise<Uint8Array> {
  blankPdf ??= import("../form/po0100-blank.pdf?url")
    .then(({ default: url }) => fetch(url))
    .then((response) => {
      if (!response.ok) throw new Error(`Blank form did not load (${response.status})`);
      return response.arrayBuffer();
    })
    .then((buffer) => new Uint8Array(buffer))
    .catch((error: unknown) => {
      blankPdf = null;
      throw error;
    });
  return blankPdf;
}

export const DOWNLOAD_NAME = "PO-0100-petition.pdf";

function saveFile(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = DOWNLOAD_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const FILL_FAILED_MESSAGES = {
  blank: "The blank official PDF failed to load. Check your internet connection or reload the page and try again.",
  create: "The browser failed to make the file. Try again, or try a current Chrome, Edge, Firefox, or Safari.",
} as const;

export function downloadDoneMessage(fileName: string, unfixedMustFixCount = 0): string {
  if (unfixedMustFixCount > 0) {
    const items = unfixedMustFixCount === 1 ? "1 must-fix item not fixed" : `${unfixedMustFixCount} must-fix items not fixed`;
    return `Your filled PO-0100 is downloaded with ${items} as ${fileName}.`;
  }
  return `Your filled PO-0100 is downloaded as ${fileName}.`;
}

type DownloadState =
  | { status: "ready" }
  | { status: "working" }
  | {
      status: "done";
      result: Pick<FillResult, "attachmentPages" | "replaced" | "overflowed">;
      unfixedMustFixCount: number;
    }
  | { status: "failed"; reason: "blank" | "create" };

export function DownloadStep({
  answers,
  flags,
  onFix,
  onGoToQuestion,
}: {
  answers: FormAnswers;
  flags: readonly Flag[];
  onFix: () => void;
  onGoToQuestion?: (flag: Flag) => void;
}) {
  const [state, setState] = useState<DownloadState>({ status: "ready" });
  const blocking = mustFix(flags);

  async function download() {
    setState({ status: "working" });
    const unfixedCount = blocking.length;
    let blank: Uint8Array;
    try {
      blank = await loadBlankPo0100();
    } catch (error) {
      console.error("[po-checker] blank load failed", error);
      setState({ status: "failed", reason: "blank" });
      return;
    }
    try {
      const { fillPo0100 } = await import("../form/po0100-fill");
      const result = await fillPo0100(blank, answers);
      saveFile(result.bytes);
      setState({ status: "done", result, unfixedMustFixCount: unfixedCount });
    } catch (error) {
      console.error("[po-checker] fill failed", error);
      setState({ status: "failed", reason: "create" });
    }
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 rounded-lg border-l-4 border-clay bg-white p-5 shadow-card" aria-labelledby="public-heading">
        <h2 id="public-heading" className="text-xl font-semibold text-navy">
          Before you download: this form is public
        </h2>
        <SourcedList items={PUBLIC_REMINDER} />
      </section>

      {blocking.length > 0 ? (
        <section className="grid gap-3" aria-labelledby="must-fix-heading">
          <h2 id="must-fix-heading" className="text-xl font-semibold text-clay">
            {blocking.length === 1 ? "1 thing to fix first" : `${blocking.length} things to fix first`}
          </h2>
          <p className="leading-relaxed">
            {blocking.length === 1 ? "This matches" : "These match"} a reason the instructions list for
            denying a petition. You can go back and fix {blocking.length === 1 ? "it" : "them"}, or
            download the form as it is.
          </p>
          <FindingList flags={blocking} onGoToQuestion={onGoToQuestion} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={onFix}>
              Go back and fix
            </Button>
            <Button variant="secondary" size="lg" onClick={() => void download()} disabled={state.status === "working"}>
              Download anyway
            </Button>
          </div>
        </section>
      ) : (
        <div>
          <Button size="lg" onClick={() => void download()} disabled={state.status === "working"}>
            Download filled PO-0100
          </Button>
        </div>
      )}

      <div role="status" aria-live="polite" className="grid gap-3">
        {state.status === "working" ? <p>Filling in your form on this device.</p> : null}
        {state.status === "failed" ? (
          <p className="border-l-4 border-clay bg-white px-4 py-3">
            {FILL_FAILED_MESSAGES[state.reason]}
          </p>
        ) : null}
        {state.status === "done" ? (
          <div className="grid gap-3 border-l-4 border-pine bg-white px-4 py-3">
            <p className="font-semibold text-navy">
              {downloadDoneMessage(DOWNLOAD_NAME, state.unfixedMustFixCount)}
            </p>
            <p className="text-sm">The filled PDF was made on this device and stays here unless you share it.</p>
            {state.result.attachmentPages > 0 ? (
              <p className="text-sm">
                {state.result.attachmentPages === 1 ? "1 attached page was" : `${state.result.attachmentPages} attached pages were`} added
                after page 8 for answers that did not fit on the form.
              </p>
            ) : null}
            {state.result.overflowed.length > 0 ? (
              <p className="text-sm">Continued on the attached page: {state.result.overflowed.join("; ")}.</p>
            ) : null}
            {state.result.replaced.length > 0 ? (
              <p className="text-sm">
                Some characters cannot be printed on the PDF and show as a question mark: {state.result.replaced.join(" ")}. Fix
                them by hand, or change them in your answers and download again.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {state.status === "done" ? (
        <section className="grid gap-3" aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-2xl font-semibold text-navy">
            What to do next
          </h2>
          <SourcedList items={nextSteps(answers.petition)} />
        </section>
      ) : null}
    </div>
  );
}
