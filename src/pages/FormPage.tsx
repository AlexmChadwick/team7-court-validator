import { useEffect, useMemo, type ComponentType } from "react";
import { Button } from "../components/ui/button";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { cn } from "../lib/cn";
import { checkAnswers } from "../form/po0100-check";
import { FORM_STEPS, stepsForFinding, type FormStepId } from "../form/steps";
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

export const FORM_TITLE = "Fill out your PO-0100";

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
  usePageTitle(FORM_TITLE);
  const store = usePetition();
  const { petition, extras, step, setStep, update, updateExtras, startFresh, importReport } = store;
  const index = Math.min(Math.max(step, 0), FORM_STEPS.length - 1);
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

  function go(next: number) {
    setStep(Math.min(Math.max(next, 0), FORM_STEPS.length - 1));
    window.scrollTo({ top: 0 });
  }

  const props: StepProps = { petition, extras, update, updateExtras };
  const Body = current.id in STEP_BODY ? STEP_BODY[current.id as keyof typeof STEP_BODY] : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Form steps" className="no-print lg:sticky lg:top-36 lg:self-start">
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
          <p className="text-sm leading-relaxed text-[#3d4551]">
            Answer one topic at a time. Your answers stay in this browser tab only. They are not
            saved or sent anywhere. Quick exit, or the Esc key, erases them.
          </p>
        ) : null}
        {index === 0 && petition.formRecognized === false ? (
          <div className="border-l-4 border-clay bg-white p-4" role="status">
            <h2 className="text-xl font-semibold text-navy">We could not recognize this as form PO-0100</h2>
            <p className="mt-2 leading-relaxed">
              Too little of the July 2026 form was readable. Answer the questions here, or start over with a blank form.
            </p>
            <Button type="button" className="mt-3" onClick={startFresh}>
              Answer the questions instead
            </Button>
          </div>
        ) : null}
        {index === 0 && importReport ? <ReadPanel report={importReport} /> : null}

        {Body ? <Body {...props} /> : null}
        {current.id === "incidents" ? (
          <IncidentsStep
            {...props}
            updateIncident={store.updateIncident}
            addIncident={store.addIncident}
            removeIncident={store.removeIncident}
          />
        ) : null}
        {current.id === "check" ? <CheckStep answers={answers} flags={flags} /> : null}
        {current.id === "download" ? (
          <DownloadStep answers={answers} flags={flags} onFix={() => go(FORM_STEPS.findIndex((item) => item.id === "check"))} />
        ) : null}
        {current.id !== "check" && current.id !== "download" ? <StepFindings flags={stepFlags} /> : null}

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
