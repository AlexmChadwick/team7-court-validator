import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { Incident, Petition } from "../../domain/types";
import type { FormAnswers, FormExtras } from "../../form/answers";
import { checksForFilling, toFixBySection, type PlacedCheck } from "../../form/placement";
import { usePageTitle } from "../../lib/a11y";
import { noteStepPush, stepOfEntry } from "../../lib/step-history";
import { usePetition } from "../../state/store";
import { ActionBar, FormLayout } from "../ui/Layouts";
import { SectionNav, type SectionItem } from "../ui/SectionNav";
import { Button } from "../ui/Button";
import { SECTIONS, buildFlow, progressLabel, screenPath, type FillScreen, type ScreenKind, FILL_BASE } from "./flow";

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

function sectionItems(flow: readonly FillScreen[], current: FillScreen, visited: ReadonlySet<string>, toFix: Record<string, number>, detail: string): SectionItem[] {
  return SECTIONS.map((section) => {
    const screens = flow.filter((item) => item.section === section.id);
    const first = screens[0];
    const seen = screens.some((item) => visited.has(item.key));
    let status: SectionItem["status"] = "todo";
    if (section.id === current.section) status = "current";
    else if (seen && toFix[section.id] > 0) status = "fix";
    else if (screens.every((item) => visited.has(item.key))) status = "done";
    return {
      id: section.id,
      label: section.label,
      to: first ? screenPath(first) : FILL_BASE,
      status,
      fixCount: toFix[section.id],
      detail: status === "current" ? detail : undefined,
    };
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
      incidentNumber,
      startOver: () => {
        if (!window.confirm("Erase all of your answers and start over?")) return;
        setVisited(new Set());
        setTouched(new Set());
        store.startFresh(screenPath(flow[0]));
      },
      touch: (answerKey) => setTouched((seen) => (seen.has(answerKey) ? seen : new Set(seen).add(answerKey))),
      ready: (answerKey) => visited.has(screen.key) || touched.has(answerKey),
    };
  }, [answers, petition, extras, store, flow, screen, index, checks, go, visited, touched]);

  if (index < 0) return <Navigate to={screenPath(flow[0])} replace />;

  const Screen = screens[screen.kind];
  const toFix = toFixBySection(checks);
  const detail = screen.incidentId
    ? `Incident ${value.incidentNumber(screen.incidentId)} of ${petition.incidents.length}`
    : value.progress.replace(/^.*, part/, "Part");

  return (
    <FillContext.Provider value={value}>
      <FormLayout
        nav={
          <SectionNav
            items={sectionItems(flow, screen, visited, toFix, detail)}
            onNavigate={(item) => {
              const first = flow.find((candidate) => candidate.section === item.id);
              if (first) go(first);
            }}
          />
        }
      >
        <Screen key={screen.key} />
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
  continueLabel = "Continue",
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
  continueLabel?: string;
  /** Replaces moving to the next screen. Pass null to hide Continue. */
  onContinue?: (() => void) | null;
  /** Another action beside Back, such as "Start over". */
  startExtra?: ReactNode;
  /** Another action beside Continue, such as "Add another incident". */
  endExtra?: ReactNode;
  hideBack?: boolean;
}) {
  const { progress, next, back, index } = useFill();
  usePageTitle(`${pageTitle} · Fill out your petition`);
  return (
    <>
      <p className="m-0 mb-5 text-small text-surface-on-variant">{progress}</p>
      {title ? <h1 className="m-0 text-headline">{title}</h1> : null}
      {lead ? <p className="m-0 mt-4 max-w-measure text-body-lg text-surface-on-variant">{lead}</p> : null}
      <div className={title ? "mt-8 flex flex-col gap-7" : "flex flex-col gap-7"}>{children}</div>
      <ActionBar
        start={
          <>
            {hideBack || index === 0 ? null : (
              <Button variant="text" onClick={back}>
                Back
              </Button>
            )}
            {startExtra}
          </>
        }
        end={
          <>
            {endExtra}
            {onContinue === null ? null : <Button onClick={onContinue ?? next}>{continueLabel}</Button>}
          </>
        }
      />
    </>
  );
}
