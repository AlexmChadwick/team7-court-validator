import { useEffect, useMemo, useState, type ComponentType, type KeyboardEvent, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FieldFindingsProvider } from "../components/fields";
import { Button } from "../components/ui/button";
import { focusForReader, useFocusHeading, usePageTitle } from "../lib/a11y";
import { cn } from "../lib/cn";
import { checkAnswers } from "../form/po0100-check";
import { FORM_STEPS, fieldForFinding, stepsForFinding, type FormStepId } from "../form/steps";
import { noteStepPush, stepOfEntry } from "../lib/step-history";
import type { Flag } from "../domain/types";
import { emptyPetition } from "../domain/petition";
import { emptyExtras } from "../form/answers";
import { usePetition } from "../state/store";
import { CheckStep, DownloadStep, StepFindings, loadBlankPo0100 } from "./form-finish";
import {
  ActsStep,
  AddressStep,
  CasesStep,
  CourtStep,
  GroundsStep,
  HearingStep,
  HomeStep,
  IncidentsStep,
  PeopleStep,
  RelationshipStep,
  SafetyStep,
  SignStep,
  type StepProps,
} from "./form-steps";
import { ReadPanel } from "./read-panel";

/** The same words as the main navigation link to this page. */
export const FORM_TITLE = "Fill out your petition";

/** The title of the browser tab on a step: the step name comes first so tabs and history entries tell steps apart. */
export function stepDocumentTitle(index: number): string {
  const item = FORM_STEPS[index] ?? FORM_STEPS[0];
  return `${item.title} (step ${index + 1} of ${FORM_STEPS.length}) · ${FORM_TITLE}`;
}

/** Enter in a one-line field must not act like Continue. Only the button moves on. Textareas keep their line breaks. */
export function stopEnterSubmit(event: Pick<KeyboardEvent, "key" | "target" | "preventDefault">): void {
  if (event.key !== "Enter") return;
  const tag = (event.target as HTMLElement | null)?.tagName;
  if (tag === "INPUT" || tag === "SELECT") event.preventDefault();
}

function fieldFindingMap(flags: readonly Flag[]): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, string[]>();
  for (const flag of flags) {
    const field = fieldForFinding(flag);
    if (field) map.set(field, [...(map.get(field) ?? []), flag.id]);
  }
  return map;
}

const STEP_BODY: Record<Exclude<FormStepId, "incidents" | "check" | "download">, ComponentType<StepProps>> = {
  court: CourtStep,
  people: PeopleStep,
  grounds: GroundsStep,
  relationship: RelationshipStep,
  cases: CasesStep,
  address: AddressStep,
  acts: ActsStep,
  safety: SafetyStep,
  home: HomeStep,
  hearing: HearingStep,
  sign: SignStep,
};

function StepList({ index, go, className }: { index: number; go: (next: number) => void; className: string }) {
  return (
    <ol className={className}>
      {FORM_STEPS.map((item, itemIndex) => (
        <li key={item.id}>
          <button
            type="button"
            className={cn(
              "min-h-11 w-full border border-ink/15 px-3 py-2 text-left text-sm font-semibold",
              itemIndex === index ? "border-l-4 border-l-pine bg-white text-navy" : "bg-white text-ink",
            )}
            aria-current={itemIndex === index ? "step" : undefined}
            onClick={() => go(itemIndex)}
          >
            {itemIndex + 1}. {item.short}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function FormPage() {
  const store = usePetition();
  const navigate = useNavigate();
  const location = useLocation();
  const { petition, extras, step, setStep, update, updateExtras, startFresh, clearAnswers, importReport } = store;
  const entryStep = stepOfEntry({ usr: location.state });
  const index = Math.min(Math.max(entryStep ?? step, 0), FORM_STEPS.length - 1);
  usePageTitle(stepDocumentTitle(index));
  const current = FORM_STEPS[index] ?? FORM_STEPS[0];
  const headingRef = useFocusHeading(current.id);
  const answers = useMemo(() => ({ petition, extras }), [petition, extras]);
  const flags = useMemo(() => checkAnswers(answers), [answers]);
  const stepFlags = useMemo(
    () => flags.filter((flag) => stepsForFinding(flag.ruleId, flag.formSection).includes(current.id)),
    [flags, current.id],
  );
  const last = index === FORM_STEPS.length - 1;

  // Load the blank form ahead of the download, so it still works if the connection drops later.
  useEffect(() => {
    if (current.id === "check" || current.id === "download") void loadBlankPo0100().catch(() => undefined);
  }, [current.id]);

  // The router entry drives Back and Forward. Keep the in-memory step for route changes.
  useEffect(() => {
    if (entryStep !== null) setStep(index);
  }, [entryStep, index, setStep]);

  // Tag an untagged entry, including the blank form opened by Start over.
  useEffect(() => {
    if (entryStep === null && stepOfEntry(window.history.state) === null) {
      navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: { formStep: index } });
    }
  }, [entryStep, index, location.pathname, location.search, navigate]);

  // A step marks its questions invalid only after the person has typed in it or moved on from it.
  const [attempted, setAttempted] = useState<ReadonlySet<string>>(new Set());

  function go(next: number) {
    const target = Math.min(Math.max(next, 0), FORM_STEPS.length - 1);
    if (target === index) return;
    const formStart = noteStepPush();
    setAttempted((seen) => new Set(seen).add(current.id));
    navigate({ pathname: location.pathname, search: location.search }, { state: { formStep: target, formStart } });
    window.scrollTo({ top: 0 });
  }

  const [pendingField, setPendingField] = useState<{ id: string; step: number } | null>(null);
  function goToQuestion(flag: Flag) {
    const stepId = stepsForFinding(flag.ruleId, flag.formSection)[0];
    const target = FORM_STEPS.findIndex((item) => item.id === stepId);
    if (target < 0) return;
    const field = fieldForFinding(flag);
    setPendingField(field ? { id: field, step: target } : null);
    if (stepId) setAttempted((seen) => new Set(seen).add(stepId));
    go(target);
  }
  // Once the step has drawn, put the cursor in the question. Without one, the heading already has focus.
  useEffect(() => {
    if (!pendingField || pendingField.step !== index) return;
    // This runs after the heading focus effect, once the target step is rendered.
    focusForReader(document.getElementById(pendingField.id));
    setPendingField(null);
  }, [pendingField, index]);

  const fieldFindings = useMemo(
    () => fieldFindingMap(attempted.has(current.id) ? stepFlags : []),
    [attempted, current.id, stepFlags],
  );
  function hasAnswers(): boolean {
    const plain = (value: typeof petition) => JSON.stringify({ ...value, incidents: value.incidents.map((i) => ({ ...i, id: "" })) });
    return (
      importReport !== null ||
      plain(petition) !== plain(emptyPetition()) ||
      JSON.stringify({ ...extras, cases: [] }) !== JSON.stringify({ ...emptyExtras(), cases: [] })
    );
  }
  function chooseDifferentWay(event: MouseEvent<HTMLAnchorElement>) {
    if (hasAnswers() && !window.confirm("Go back and choose a different way? Your answers here will be cleared.")) {
      event.preventDefault();
      return;
    }
    clearAnswers();
  }
  const props: StepProps = { petition, extras, update, updateExtras };
  const Body = current.id in STEP_BODY ? STEP_BODY[current.id as keyof typeof STEP_BODY] : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Form steps" className="no-print lg:sticky lg:top-28 lg:self-start">
        {/* Phones get the list folded away, so the question is the first thing on screen. */}
        <details className="rounded border border-ink/15 bg-white lg:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-semibold text-navy">
            All steps ({index + 1} of {FORM_STEPS.length}: {current.short})
          </summary>
          <StepList index={index} go={go} className="grid gap-1 p-2" />
        </details>
        <StepList index={index} go={go} className="hidden lg:grid lg:gap-2" />
      </nav>
      <form
        className="grid min-w-0 gap-5"
        autoComplete="off"
        onKeyDown={stopEnterSubmit}
        onInput={() => setAttempted((seen) => (seen.has(current.id) ? seen : new Set(seen).add(current.id)))}
        onSubmit={(event) => {
          event.preventDefault();
          if (!last) go(index + 1);
        }}
      >
        <p className="text-sm font-semibold text-pine">
          {FORM_TITLE} · Step {index + 1} of {FORM_STEPS.length}
        </p>
        <div aria-hidden="true" className="flex h-2 gap-0.5">
          {FORM_STEPS.map((item, itemIndex) => (
            <span key={item.id} className={cn("h-full flex-1", itemIndex <= index ? "bg-pine" : "bg-sand")} />
          ))}
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold leading-tight text-navy outline-none">
          {current.title}
        </h1>
        {index === 0 ? (
          <>
            <p className="text-sm">
              <Link
                to="/"
                replace
                aria-label="Go back and choose upload instead. Your answers here will be cleared."
                className="inline-flex min-h-[44px] items-center font-semibold text-pine underline"
                onClick={chooseDifferentWay}
              >
                Choose a different way
              </Link>
            </p>
            <p className="text-sm leading-relaxed text-[#3d4551]">
              Answer one topic at a time. Your answers stay in this tab and clear when you use Quick exit
              or press Esc. When you reach Review, only a redacted copy goes to an outside AI service.
            </p>
          </>
        ) : null}
        {index === 0 && petition.formRecognized === false ? (
          <div className="border-l-4 border-clay bg-white p-4" role="status">
            <h2 className="text-xl font-semibold text-navy">We could not recognize this as form PO-0100</h2>
            <p className="mt-2 leading-relaxed">
              Too little of the July 2026 form was readable. Answer the questions here, or start over with a blank form.
            </p>
            <Button type="button" className="mt-3" onClick={startFresh}>
              Fill out your petition instead
            </Button>
          </div>
        ) : null}
        {index === 0 && importReport ? (
          <>
            <ReadPanel report={importReport} />
            <p className="text-sm leading-relaxed">
              Use these answers to check what we read. Before downloading a new petition, compare
              every page with your original and fill in any details the reader missed.
            </p>
          </>
        ) : null}

        <FieldFindingsProvider value={fieldFindings}>
          {Body ? <Body {...props} /> : null}
          {current.id === "incidents" ? (
            <IncidentsStep
              {...props}
              updateIncident={store.updateIncident}
              addIncident={store.addIncident}
              removeIncident={store.removeIncident}
            />
          ) : null}
        </FieldFindingsProvider>
        {current.id === "check" ? <CheckStep answers={answers} flags={flags} onGoToQuestion={goToQuestion} /> : null}
        {current.id === "download" ? (
          <DownloadStep
            answers={answers}
            flags={flags}
            onFix={() => go(FORM_STEPS.findIndex((item) => item.id === "check"))}
            onGoToQuestion={goToQuestion}
          />
        ) : null}
        {current.id !== "check" && current.id !== "download" ? <StepFindings flags={stepFlags} idle={!attempted.has(current.id)} /> : null}

        <div className="no-print flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0}>
            Back
          </Button>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="quiet"
              onClick={() => {
                if (window.confirm("Erase all of your answers?")) startFresh();
              }}
            >
              Start over
            </Button>
            {last ? null : (
              <Button type="submit" size="lg">
                {current.id === "check" ? "Go to download" : "Continue"}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
