import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { Incident, Petition } from "../../domain/types";
import type { FormAnswers, FormExtras } from "../../form/answers";
import { checksForFilling, type PlacedCheck } from "../../form/placement";
import { usePageTitle } from "../../lib/a11y";
import { noteStepPush, stepOfEntry } from "../../lib/step-history";
import { usePetition } from "../../state/store";
import { ActionBar, FormLayout, ScreenBody } from "../ui/Layouts";
import { QuestionNavigation } from "../ui/Field";
import { PageMotion } from "../ui/PageMotion";
import { SectionNav, type NavEntry, type NavSection, type StepStatus } from "../ui/SectionNav";
import { ArrowIcon } from "../ui/icons";
import { Button } from "../ui/Button";
import { cn } from "../ui/cn";
import { SECTIONS, buildFlow, nextLabel, progressLabel, screenPath, type FillScreen, type ScreenKind, FILL_BASE } from "./flow";

export interface FillValue {
  answers: FormAnswers;
  petition: Petition;
  extras: FormExtras;
  update: (patch: Partial<Petition>) => void;
  updateExtras: (patch: Partial<FormExtras>) => void;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
  flow: FillScreen[];
  screen: FillScreen;
  index: number;
  checks: PlacedCheck[];
  /**
   * Moves to another screen, adding a history entry Quick exit knows how to remove. With showChecks, the target's
   * checks show at once, as when the person follows "Fix this".
   */
  go: (target: FillScreen | string, options?: { showChecks?: boolean }) => void;
  next: () => void;
  back: () => void;
  progress: string;
  /** The next screen's name, for "Next: Mailing address". Empty on the last screen. */
  nextLabel: string;
  /** Erases every answer, after the person confirms, and opens the first screen. */
  startOver: () => void;
  /** 1-based, for "Incident 2". */
  incidentNumber: (id: string) => number;
  /** Marks an answer as answered, so its checks may show. Key: answer id, plus ":" and the incident id. */
  touch: (key: string) => void;
  /** Whether the person has been past this screen before, or left this answer, so its checks may show. */
  ready: (key: string) => boolean;
}

const FillContext = createContext<FillValue | null>(null);

export function useFill(): FillValue {
  const value = useContext(FillContext);
  if (!value) throw new Error("useFill must be used inside FillShell");
  return value;
}

/** Whether the person has been to a screen, is on it, or left something there to fix. */
function stepStatus(screen: FillScreen, current: FillScreen, visited: ReadonlySet<string>, checks: readonly PlacedCheck[]): StepStatus {
  if (screen.key === current.key) return "current";
  if (!visited.has(screen.key)) return "todo";
  const toFix = checks.some(
    (check) =>
      check.answer !== null &&
      check.display !== "review" &&
      screen.answers.includes(check.answer) &&
      (screen.incidentId === undefined || check.incidentId === screen.incidentId),
  );
  return toFix ? "fix" : "done";
}

/** The section list: each section's screens, an incident's three screens folded under its name. */
function navSections(
  flow: readonly FillScreen[],
  current: FillScreen,
  visited: ReadonlySet<string>,
  checks: readonly PlacedCheck[],
  incidentNumber: (id: string) => number,
  go: (target: FillScreen) => void,
): NavSection[] {
  return SECTIONS.map((section) => {
    const screens = flow.filter((item) => item.section === section.id);
    const steps = screens.map((item) => ({ screen: item, step: { key: item.key, label: item.label, status: stepStatus(item, current, visited, checks), onSelect: () => go(item) } }));
    const entries: NavEntry[] = [];
    for (const { screen, step } of steps) {
      if (!screen.incidentId) {
        entries.push(step);
        continue;
      }
      const last = entries[entries.length - 1];
      if (last && "parts" in last && last.key === screen.incidentId) last.parts.push(step);
      else entries.push({ key: screen.incidentId, label: `Incident ${incidentNumber(screen.incidentId)}`, status: "todo", note: "", parts: [step] });
    }
    for (const entry of entries) {
      if (!("parts" in entry)) continue;
      const statuses = entry.parts.map((part) => part.status);
      const done = statuses.filter((status) => status === "done").length;
      const fixes = statuses.filter((status) => status === "fix").length;
      entry.status = statuses.includes("current") ? "current" : fixes ? "fix" : done === statuses.length ? "done" : "todo";
      entry.note = fixes ? `${fixes} to fix` : done === statuses.length ? "Done" : done ? `${done} of ${statuses.length} done` : `${statuses.length} parts`;
    }
    const statuses = steps.map(({ step }) => step.status);
    const fixes = statuses.filter((status) => status === "fix").length;
    const at = statuses.indexOf("current");
    const status: StepStatus = at >= 0 ? "current" : fixes ? "fix" : statuses.every((item) => item === "done") ? "done" : "todo";
    const meta =
      status === "current" ? `Step ${at + 1} of ${steps.length}` : fixes ? `${fixes} to fix` : status === "done" ? "Done" : `${steps.length} ${steps.length === 1 ? "step" : "steps"}`;
    return { id: section.id, label: section.label, status, meta, entries };
  });
}

/** The fill-out flow's frame: section list, the current screen, and moving between screens. */
export function FillShell({ screens }: { screens: Record<ScreenKind, ComponentType> }) {
  const store = usePetition();
  const { petition, extras } = store;
  const answers = useMemo(() => ({ petition, extras }), [petition, extras]);
  const flow = useMemo(() => buildFlow(answers), [answers]);
  const checks = useMemo(() => checksForFilling(answers), [answers]);
  const navigate = useNavigate();
  const location = useLocation();
  const key = location.pathname.slice(FILL_BASE.length + 1).replace(/\/$/, "");
  const index = flow.findIndex((item) => item.key === key);
  const screen = flow[Math.max(index, 0)];
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set());
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  // A screen shows all its checks if it had been visited when it opened. Leaving it marks it visited, but that must
  // not show its checks on the way out: when the screens slide, the screen being left is drawn once more first.
  const [arrival, setArrival] = useState(() => ({ key: screen.key, visited: visited.has(screen.key) }));
  if (arrival.key !== screen.key) setArrival({ key: screen.key, visited: visited.has(screen.key) });
  const visitedOnArrival = arrival.key === screen.key ? arrival.visited : visited.has(screen.key);

  // Every screen's history entry is tagged, including one opened from a link or a reload, so Quick exit can
  // walk back past all of them (backPastSteps in src/lib/step-history.ts).
  useEffect(() => {
    if (index < 0) return;
    if (stepOfEntry(window.history.state) === null) {
      navigate(location.pathname, { replace: true, state: { formStep: index } });
    }
  }, [index, location.pathname, navigate]);

  const go = useCallback(
    (target: FillScreen | string, options: { showChecks?: boolean } = {}) => {
      const to = typeof target === "string" ? flow.find((item) => item.key === target) : target;
      if (!to || to.key === screen.key) return;
      setVisited((seen) => {
        const next = new Set(seen).add(screen.key);
        if (options.showChecks) next.add(to.key);
        return next;
      });
      navigate(screenPath(to), { state: { formStep: flow.indexOf(to), formStart: noteStepPush() } });
    },
    [flow, navigate, screen.key],
  );

  const value = useMemo<FillValue>(() => {
    const incidentNumber = (id: string) => petition.incidents.findIndex((incident) => incident.id === id) + 1;
    return {
      answers,
      petition,
      extras,
      update: store.update,
      updateExtras: store.updateExtras,
      updateIncident: store.updateIncident,
      addIncident: store.addIncident,
      removeIncident: store.removeIncident,
      flow,
      screen,
      index,
      checks,
      go,
      next: () => {
        const following = flow[index + 1];
        if (following) go(following);
      },
      back: () => {
        const previous = flow[index - 1];
        if (previous) go(previous);
      },
      progress: progressLabel(flow, screen, screen.incidentId ? incidentNumber(screen.incidentId) : undefined),
      nextLabel: nextLabel(flow, index, incidentNumber),
      incidentNumber,
      startOver: () => {
        if (!window.confirm("Erase all of your answers and start over?")) return;
        setVisited(new Set());
        setTouched(new Set());
        store.startFresh(screenPath(flow[0]));
      },
      touch: (answerKey) => setTouched((seen) => (seen.has(answerKey) ? seen : new Set(seen).add(answerKey))),
      ready: (answerKey) => visitedOnArrival || touched.has(answerKey),
    };
  }, [answers, petition, extras, store, flow, screen, index, checks, go, visited, visitedOnArrival, touched]);

  if (index < 0) return <Navigate to={screenPath(flow[0])} replace />;

  const Screen = screens[screen.kind];

  return (
    <FillContext.Provider value={value}>
      <FormLayout
        nav={
          <SectionNav sections={navSections(flow, screen, visited, checks, value.incidentNumber, (target) => go(target))} />
        }
      >
        <PageMotion kind="steps" key={screen.key}>
          <Screen />
        </PageMotion>
      </FormLayout>
    </FillContext.Provider>
  );
}

/**
 * The parts every fill-out screen shares: where it is in the flow, its question (or a heading when the question
 * is a field's label), and Back and Continue at the bottom.
 */
export function FillScreenFrame({
  pageTitle,
  title,
  lead,
  children,
  continueLabel,
  onContinue,
  endExtra,
  startExtra,
  hideBack = false,
}: {
  /** For the browser tab and history list: the question, in a few words. */
  pageTitle: string;
  /** The screen's h1. Leave out when a field's label is the question (TextArea or ChoiceGroup with `question`). */
  title?: ReactNode;
  lead?: ReactNode;
  children: ReactNode;
  /** Replaces "Next: <the next screen>". */
  continueLabel?: string;
  /** Replaces moving to the next screen. Pass null to hide Continue. */
  onContinue?: (() => void) | null;
  /** Another action beside Back, such as "Start over". */
  startExtra?: ReactNode;
  /** Another action beside Continue, such as "Add another incident". */
  endExtra?: ReactNode;
  hideBack?: boolean;
}) {
  const { progress, next, back, index, nextLabel: following } = useFill();
  const goNext = onContinue ?? next;
  const label = continueLabel ?? (following ? `Next: ${following}` : "Continue");
  usePageTitle(`${pageTitle} · Fill out your petition`);
  const backButton = hideBack || index === 0 ? null : (
    <Button variant="text" onClick={back}>Back</Button>
  );
  const nextButton = onContinue === null ? null : (
    <Button onClick={goNext} className="pr-7">
      <span className="min-w-0 break-words">{label}</span>
      <ArrowIcon size={20} className="shrink-0" />
    </Button>
  );
  const top = (
    <nav aria-label="Step navigation, top" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {backButton ? (
        <Button variant="text" size="md" onClick={back} className="min-h-[44px] px-3">Back</Button>
      ) : null}
      {nextButton ? (
        <Button size="md" onClick={goNext} className="min-h-[44px] px-3">Next</Button>
      ) : null}
    </nav>
  );
  return (
    <>
      <ScreenBody>
      <p className="m-0 mb-[var(--space-xs)] text-small text-surface-on-variant">{progress}</p>
      {title ? (
        <div className="flex min-w-0 flex-col items-start gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <h1 className="m-0 min-w-0 text-headline">{title}</h1>
          <div className="max-w-full lg:shrink-0">{top}</div>
        </div>
      ) : null}
      {lead ? <p className="m-0 mt-2 max-w-measure text-body-lg text-surface-on-variant">{lead}</p> : null}
      <div className={cn("flex flex-col gap-[var(--space-m)]", title && "mt-[var(--space-s)]")}>
        <QuestionNavigation.Provider value={title ? null : top}>{children}</QuestionNavigation.Provider>
      </div>
      </ScreenBody>
      <ActionBar
        label="Step navigation"
        compact
        start={<>{backButton}{startExtra}</>}
        end={<>{endExtra}{nextButton}</>}
      />
    </>
  );
}
