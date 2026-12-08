import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { Incident, Petition } from "../domain/types";
import { blankIncident, emptyPetition } from "../domain/petition";
import { getSample } from "../domain/samples";
import type { ImportReport } from "../import/report";
import { IN_APP_NAVIGATE_OPTIONS, clearOwnedStorage, executeQuickExit } from "../lib/safety";
import { backPastSteps } from "../lib/step-history";
import { clearClarityCache } from "../clarity/review";
import { abortHandwritingReads } from "../import/handwriting";
import { emptyExtras, type FormExtras } from "../form/answers";
import { topicsFromRelief } from "../form/relief-topics";
import { loadAnswers, saveAnswers, scheduleAnswerExpiry, suspendSaving } from "./session-answers";

interface StoreValue {
  petition: Petition;
  /** Parts of the paper form the checks do not read on their own. */
  extras: FormExtras;
  step: number;
  update: (patch: Partial<Petition>) => void;
  updateExtras: (patch: Partial<FormExtras>) => void;
  setStep: (step: number) => void;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
  openSample: (id: string, dest: "check" | "results") => void;
  /** Erases every answer and opens a blank form at the fill-out flow, or at the path given. */
  startFresh: (path?: string) => void;
  /** Keeps the answers read from a file and opens the upload results, or the path given. */
  acceptUpload: (petition: Petition, report: ImportReport, path?: string) => void;
  quickExit: () => void;
  importReport: ImportReport | null;
}

const StoreContext = createContext<StoreValue | null>(null);

function dropReadState(petition: Petition): Petition {
  if (petition.formRecognized === undefined && petition.readFieldNames === undefined) return petition;
  const next = { ...petition };
  delete next.formRecognized;
  delete next.readFieldNames;
  return next;
}

function readInitial(): { petition: Petition; extras: FormExtras; step: number; savedAt?: number } {
  if (typeof window === "undefined") {
    return { petition: emptyPetition(), extras: emptyExtras(), step: 0 };
  }
  const params = new URLSearchParams(window.location.search);
  const sample = params.get("sample");
  const requested = Number(params.get("step"));
  const step = Number.isInteger(requested) && params.has("step") ? requested : 0;
  const example = sample ? getSample(sample) : undefined;
  // Answers saved earlier in this tab (src/state/session-answers.ts), so a reload does not lose them.
  const saved = loadAnswers();
  return {
    petition: example ?? saved?.petition ?? emptyPetition(),
    extras: example ? emptyExtras() : saved?.extras ?? emptyExtras(),
    step,
    // A sample view is not the saved answers, so their deadline must not clear it.
    savedAt: example ? undefined : saved?.savedAt,
  };
}

export function PetitionProvider({
  children,
  initial: given,
}: {
  children: ReactNode;
  /** Starting answers, for tests. The app reads them from the address and this tab's saved answers. */
  initial?: { petition: Petition; extras: FormExtras };
}) {
  const navigate = useNavigate();
  const lastAnswers = useRef<ReturnType<typeof readInitial> | null>(null);
  if (lastAnswers.current === null) lastAnswers.current = given ? { ...given, step: 0 } : readInitial();
  const [petition, setPetition] = useState(lastAnswers.current.petition);
  const [extras, setExtras] = useState(lastAnswers.current.extras);
  const [step, setStepState] = useState(lastAnswers.current.step);
  const [leaving, setLeaving] = useState(false);
  const [answerSession, setAnswerSession] = useState(0);
  const exitStarted = useRef(false);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  function releaseReader() {
    setImportReport(null);
    abortHandwritingReads();
    void import("../redact/client").then((mod) => mod.releaseRedactor()).catch(() => undefined);
  }

  function clearAnswers() {
    const blank = { petition: emptyPetition(), extras: emptyExtras(), step: 0 };
    lastAnswers.current = blank;
    setPetition(blank.petition);
    setExtras(blank.extras);
    releaseReader();
    clearClarityCache();
  }

  // A reload keeps the old deadline. Only an answer change writes a new copy and starts a new deadline.
  useEffect(() => {
    const previous = lastAnswers.current;
    if (!previous || exitStarted.current) return;

    let { savedAt } = previous;
    if (previous.petition !== petition || previous.extras !== extras) {
      savedAt = Date.now();
      lastAnswers.current = { ...previous, petition, extras, savedAt };
      saveAnswers(petition, extras, { now: savedAt });
    }

    if (savedAt === undefined) return;
    return scheduleAnswerExpiry(savedAt, () => {
      clearAnswers();
      // Remount the screens so they release their own copies, such as the upload preview.
      setAnswerSession((current) => current + 1);
    });
  }, [petition, extras]);

  const value = useMemo<StoreValue>(
    () => ({
      petition,
      extras,
      step,
      importReport,
      update: (patch) => setPetition((current) => dropReadState({ ...current, ...patch })),
      updateExtras: (patch) => setExtras((current) => ({ ...current, ...patch })),
      setStep: (next) => setStepState(next),
      updateIncident: (id, patch) =>
        setPetition((current) =>
          dropReadState({
            ...current,
            incidents: current.incidents.map((incident) =>
              incident.id === id ? { ...incident, ...patch } : incident,
            ),
          }),
        ),
      addIncident: () =>
        setPetition((current) => {
          if (current.incidents.length >= 8) return current;
          return dropReadState({
            ...current,
            incidents: [...current.incidents, blankIncident(`inc-${crypto.randomUUID()}`)],
          });
        }),
      removeIncident: (id) =>
        setPetition((current) => {
          if (current.incidents.length === 1) {
            return dropReadState({ ...current, incidents: [blankIncident(id)] });
          }
          return dropReadState({
            ...current,
            incidents: current.incidents.filter((incident) => incident.id !== id),
          });
        }),
      openSample: (id, dest) => {
        const sample = getSample(id);
        if (!sample) return;
        clearClarityCache();
        setPetition(sample);
        setExtras(emptyExtras());
        setImportReport(null);
        setStepState(0);
        navigate(
          {
            pathname: dest === "results" ? "/results" : "/fill/check",
            search: `?sample=${id}`,
          },
          IN_APP_NAVIGATE_OPTIONS,
        );
      },
      startFresh: (path = "/fill") => {
        clearClarityCache();
        setPetition(emptyPetition());
        setExtras(emptyExtras());
        releaseReader();
        setStepState(0);
        navigate({ pathname: path, search: "" }, { ...IN_APP_NAVIGATE_OPTIONS, state: { formStep: 0 } });
      },
      acceptUpload: (next, report, path = "/upload/results") => {
        abortHandwritingReads();
        clearClarityCache();
        setPetition(next);
        // Topics the requests already imply, so the fill-out flow shows every request read from the file.
        setExtras({ ...emptyExtras(), courtName: next.formDetails?.courtName ?? "", reliefTopics: topicsFromRelief(next.relief) });
        setImportReport(report);
        // The person will fix the PDF itself, so the check runs on the read answers right away.
        // The results page links back to the question form to fix a misread.
        setStepState(0);
        navigate({ pathname: path, search: "" }, IN_APP_NAVIGATE_OPTIONS);
      },
      quickExit: () => {
        if (exitStarted.current) return;
        exitStarted.current = true;
        suspendSaving();
        // Unmount the screens so held page previews and in-flight reviews are released before navigation.
        flushSync(() => {
          setLeaving(true);
          clearAnswers();
          setStepState(0);
        });
        // Entries this page pushed would let Back return to an app page, so go back past them first, to the entry the
        // site was opened on (markEntry in src/lib/step-history.ts). Replacing that one leaves the page the person came
        // from right behind the exit site.
        backPastSteps(() =>
          void executeQuickExit({
            clearStorage: () =>
              clearOwnedStorage(window.localStorage, window.sessionStorage, window.indexedDB, window.caches),
            // Replace the entry the app is on, after backPastSteps has walked off the step entries it pushed.
            scrubHistory: () => window.history.replaceState(null, "", "/"),
            clearBody: () => document.body.replaceChildren(),
            showLeavingNote: () => {
              const note = document.createElement("p");
              note.textContent = "Leaving this page.";
              document.body.append(note);
            },
            replaceLocation: (url) => window.location.replace(url),
          }),
        );
      },
    }),
    [navigate, petition, extras, step, importReport],
  );

  return (
    <StoreContext.Provider value={value}>
      {leaving ? null : <Fragment key={answerSession}>{children}</Fragment>}
    </StoreContext.Provider>
  );
}

export function usePetition(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) {
    throw new Error("usePetition must be used inside PetitionProvider");
  }
  return value;
}
