import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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

interface StoreValue {
  petition: Petition;
  /** Parts of the paper form the checks do not read on their own. Kept in memory only, like the petition. */
  extras: FormExtras;
  step: number;
  update: (patch: Partial<Petition>) => void;
  updateExtras: (patch: Partial<FormExtras>) => void;
  setStep: (step: number) => void;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
  openSample: (id: string, dest: "check" | "results") => void;
  startFresh: () => void;
  /** Clears every answer and read file in memory without navigating, so the person can pick a different way to start. */
  clearAnswers: () => void;
  acceptUpload: (petition: Petition, report: ImportReport) => void;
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

function readInitial(): { petition: Petition; step: number } {
  if (typeof window === "undefined") {
    return { petition: emptyPetition(), step: 0 };
  }
  const params = new URLSearchParams(window.location.search);
  const sample = params.get("sample");
  const petition = (sample && getSample(sample)) || emptyPetition();
  const requested = Number(params.get("step"));
  const step = Number.isInteger(requested) && params.has("step") ? requested : 0;
  return { petition, step };
}

export function PetitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const initial = useMemo(readInitial, []);
  const [petition, setPetition] = useState<Petition>(initial.petition);
  const [extras, setExtras] = useState<FormExtras>(emptyExtras);
  const [step, setStepState] = useState(initial.step);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  function releaseReader() {
    setImportReport(null);
    abortHandwritingReads();
    void import("../redact/client").then((mod) => mod.releaseRedactor()).catch(() => undefined);
  }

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
            pathname: dest === "results" ? "/results" : "/check",
            search: `?sample=${id}`,
          },
          IN_APP_NAVIGATE_OPTIONS,
        );
      },
      startFresh: () => {
        clearClarityCache();
        setPetition(emptyPetition());
        setExtras(emptyExtras());
        releaseReader();
        setStepState(0);
        navigate({ pathname: "/check", search: "" }, IN_APP_NAVIGATE_OPTIONS);
      },
      clearAnswers: () => {
        clearClarityCache();
        setPetition(emptyPetition());
        setExtras(emptyExtras());
        releaseReader();
        setStepState(0);
      },
      acceptUpload: (next, report) => {
        abortHandwritingReads();
        clearClarityCache();
        setPetition(next);
        setExtras({ ...emptyExtras(), courtName: next.formDetails?.courtName ?? "" });
        setImportReport(report);
        // The person will fix the PDF itself, so the check runs on the read answers right away.
        // The results page links back to the question form to fix a misread.
        setStepState(0);
        navigate({ pathname: "/results", search: "" }, IN_APP_NAVIGATE_OPTIONS);
      },
      quickExit: () => {
        clearClarityCache();
        setPetition(emptyPetition());
        setExtras(emptyExtras());
        releaseReader();
        setStepState(0);
        // Step entries in history would let Back return to an app page, so go back past them first.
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

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function usePetition(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) {
    throw new Error("usePetition must be used inside PetitionProvider");
  }
  return value;
}
