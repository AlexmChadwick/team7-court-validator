import { checkFix, checkTitle } from "../../domain/wording";
import { useEffect, useMemo, useRef, useState } from "react";
import { signNameOf } from "../../form/answers";
import { DOWNLOAD_NAME, FILL_FAILED_MESSAGES, loadBlankPo0100, saveFile } from "../../form/download";
import { PUBLIC_REMINDER, nextSteps } from "../../form/next-steps";
import { ANSWER_SECTION, type PlacedCheck } from "../../form/placement";
import { checkedPetition } from "../../form/po0100-check";
import { AiCheck } from "./ai-check";
import { PERJURY_PLAIN } from "../../pages/perjury-plain";
import { Button, ButtonLink } from "../ui/Button";
import { cn } from "../ui/cn";
import { Disclosure } from "../ui/Disclosure";
import { TextField } from "../ui/Field";
import { AlertIcon, DoneIcon } from "../ui/icons";
import { useAnswerChecks } from "./checks";
import { FillScreenFrame, useFill } from "./FillShell";
import { screenForAnswer, sectionLabel } from "./flow";

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function count(n: number, one: string, many: string): string {
  return `${NUMBER_WORDS[n] ?? n} ${n === 1 ? one : many}`;
}

export function SignScreen() {
  const { answers, extras, updateExtras } = useFill();
  const name = useAnswerChecks("signName");
  return (
    <FillScreenFrame
      pageTitle="How you’ll sign"
      title="How will you sign it?"
      lead={`You’ll sign and date the printed petition by hand. Signing means you swear that what it says is true. ${PERJURY_PLAIN}`}
    >
      <TextField
        label="Your name as you’ll sign it"
        help="It’s printed under the signature line. It should match your name at the top."
        value={signNameOf(answers)}
        onChange={(event) => updateExtras({ signName: event.target.value })}
        onBlur={name.onBlur}
        check={name.check}
        tone={name.tone}
      />
      <TextField
        label="Pages you’ll attach yourself"
        help="For example, sworn statements from people who saw what happened. Leave it blank if there are none. Pages this site adds are counted for you."
        width="short"
        inputMode="numeric"
        value={extras.ownPagesAttached}
        onChange={(event) => updateExtras({ ownPagesAttached: event.target.value })}
      />
    </FillScreenFrame>
  );
}

function FixItem({ check, onFix, where }: { check: PlacedCheck; onFix: () => void; where: string }) {
  const card = check.display === "card";
  return (
    <li className={cn("flex flex-wrap items-start gap-4 rounded-card px-6 py-5", card ? "bg-danger-container text-danger-on-container" : "bg-surface-mid")}>
      <AlertIcon tone={card ? "problem" : "attention"} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-1.5">
        <p className={cn("m-0 text-caption", card ? "text-danger-meta" : "text-surface-on-variant")}>{where}</p>
        <p className="m-0 text-body font-bold">{checkTitle(check.flag, "fill")}</p>
        <p className={cn("m-0 text-label", !card && "text-surface-on-variant")}>{checkFix(check.flag)}</p>
      </div>
      <Button variant={card ? "danger" : "tonal"} size="md" className="self-center" onClick={onFix}>
        Fix this
      </Button>
    </li>
  );
}

export function CheckScreen() {
  const { checks, flow, go, answers, extras, incidentNumber } = useFill();
  const toFix = useMemo(
    () => checks.filter((check) => check.display !== "review").sort((a, b) => (a.display === b.display ? 0 : a.display === "card" ? -1 : 1)),
    [checks],
  );
  const notes = checks.filter((check) => check.display === "review");
  const petition = useMemo(() => checkedPetition(answers), [answers]);

  const whereOf = (check: PlacedCheck) => {
    if (!check.answer) return "";
    const section = sectionLabel(ANSWER_SECTION[check.answer]);
    return check.incidentId ? `${section}, incident ${incidentNumber(check.incidentId)}` : section;
  };
  const fix = (check: PlacedCheck) => {
    if (!check.answer) return;
    const target = screenForAnswer(flow, check.answer, check.incidentId);
    if (target) go(target, { showChecks: true });
  };

  return (
    <FillScreenFrame
      pageTitle="Check before you print"
      title={toFix.length === 0 ? "Nothing to fix before you print" : `${count(toFix.length, "thing", "things")} to look at before you print`}
      lead={
        toFix.length === 0
          ? "That doesn’t promise the judge will grant it. Read it through once more before you sign."
          : "You can print now if you want. Fixing these first gives the judge what they need to decide."
      }
    >
      <Button className="self-start" onClick={() => go("download")}>Download</Button>
      <section aria-labelledby="rule-review-heading" className="flex flex-col gap-4">
        <h2 id="rule-review-heading" className="m-0 text-body font-bold">Rule checks</h2>
        {toFix.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {toFix.map((check) => (
              <FixItem key={check.flag.id} check={check} where={whereOf(check)} onFix={() => fix(check)} />
            ))}
          </ul>
        ) : (
          <p className="m-0 flex items-center gap-3 text-body text-primary-on-container">
            <DoneIcon /> Every answer is filled out.
          </p>
        )}

        <AiCheck petition={petition} extras={extras} flags={checks.map((check) => check.flag)} onGoToIncident={(id) => go(`incident/${id}/what`)} />

        {notes.length > 0 ? (
          <Disclosure label={`${count(notes.length, "thing", "things")} to know before you file`}>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {notes.map(({ flag }) => (
                <li key={flag.id} className="flex flex-col gap-1">
                  <p className="m-0 font-bold">{checkTitle(flag, "fill")}</p>
                  <p className="m-0">{checkFix(flag)}</p>
                </li>
              ))}
            </ul>
          </Disclosure>
        ) : null}
      </section>
      <ButtonLink to="/results" state={{ guidedResults: true }} variant="text" className="self-start">
        Open the printable results
      </ButtonLink>
    </FillScreenFrame>
  );
}

type DownloadState =
  | { status: "ready" }
  | { status: "working" }
  | { status: "done"; attachmentPages: number; overflowed: string[]; replaced: string[] }
  | { status: "failed"; reason: "blank" | "create" };

export function DownloadScreen() {
  const { answers, checks, go, startOver } = useFill();
  const [state, setState] = useState<DownloadState>({ status: "ready" });
  const active = useRef<AbortController | null>(null);
  const denials = checks.filter((check) => check.display === "card").length;
  useEffect(() => {
    // Fetch the blank form now, so the download still works if the connection drops later.
    void loadBlankPo0100().catch(() => undefined);
    return () => active.current?.abort();
  }, []);

  async function download() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState({ status: "working" });
    let failure: "blank" | "create" = "blank";
    try {
      const blank = await loadBlankPo0100();
      failure = "create";
      const { fillPo0100 } = await import("../../form/po0100-fill");
      const result = await fillPo0100(blank, answers);
      if (controller.signal.aborted) return;
      saveFile(result.bytes);
      setState({ status: "done", attachmentPages: result.attachmentPages, overflowed: result.overflowed, replaced: result.replaced });
    } catch {
      if (!controller.signal.aborted) setState({ status: "failed", reason: failure });
    } finally {
      active.current = null;
    }
  }

  return (
    <FillScreenFrame
      pageTitle="Download"
      title="Download your petition"
      lead="It’s filled out in your browser. Nothing is uploaded."
      onContinue={null}
      startExtra={
        <Button variant="text" onClick={startOver}>
          Start over
        </Button>
      }
      // In the action bar, where Next is on the other screens, so it stays on screen when the notes above need a scroll.
      endExtra={
        <Button onClick={() => void download()} disabled={state.status === "working"}>
          {state.status === "done" ? "Download again" : "Download PDF"}
        </Button>
      }
    >
      <section aria-labelledby="public-heading" className="flex flex-col gap-3 rounded-sheet bg-surface-mid px-7 py-6">
        <h2 id="public-heading" className="m-0 text-body font-bold">
          Before you print: this form is public
        </h2>
        <ul className="m-0 flex list-disc flex-col gap-2 pl-6 text-label">
          {PUBLIC_REMINDER.map((item) => (
            <li key={item.id}>{item.text}</li>
          ))}
        </ul>
      </section>

      {denials > 0 ? (
        <div className="flex flex-wrap items-center gap-4 rounded-card bg-danger-container px-6 py-5 text-danger-on-container">
          <AlertIcon className="shrink-0" />
          <p className="m-0 flex-[1_1_18rem] text-label">
            <strong>{count(denials, "thing a judge may deny it for is", "things a judge may deny it for are")} still there.</strong> You can go back and
            fix {denials === 1 ? "it" : "them"}, or download it as it is.
          </p>
          <Button variant="danger" size="md" onClick={() => go("check")}>
            Go back and fix
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col items-start gap-4">
        <div role="status" aria-live="polite" className="flex flex-col gap-2 text-label">
          {state.status === "working" ? <p className="m-0">Filling out your form…</p> : null}
          {state.status === "failed" ? <p className="m-0 font-bold text-danger-strong">{FILL_FAILED_MESSAGES[state.reason]}</p> : null}
          {state.status === "done" ? (
            <>
              <p className="m-0 flex items-center gap-3 font-bold text-primary-on-container">
                <DoneIcon /> Saved as {DOWNLOAD_NAME}.
              </p>
              <p className="m-0 text-surface-on-variant">Quick exit clears this tab, but the downloaded file stays on your device.</p>
              {state.attachmentPages > 0 ? (
                <p className="m-0">
                  {count(state.attachmentPages, "page was", "pages were")} added after page 8 for answers that didn’t fit
                  {state.overflowed.length > 0 ? `: ${state.overflowed.join("; ")}` : ""}.
                </p>
              ) : null}
              {state.replaced.length > 0 ? (
                <p className="m-0">These characters show as “?” on the PDF: {state.replaced.join(" ")}. Fix them by hand, or change them here and download again.</p>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {state.status === "done" ? (
        <section aria-labelledby="next-heading" className="flex flex-col gap-3">
          <h2 id="next-heading" className="m-0 text-title">
            What to do next
          </h2>
          <ol className="m-0 flex flex-col gap-3 pl-6 text-body">
            {nextSteps(answers.petition).map((step) => (
              <li key={step.id}>{step.text}</li>
            ))}
          </ol>
        </section>
      ) : null}
    </FillScreenFrame>
  );
}
