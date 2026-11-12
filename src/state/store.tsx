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
import { IN_APP_NAVIGATE_OPTIONS, executeQuickExit } from "../lib/safety";
import { clearClarityCache } from "../clarity/review";

interface StoreValue {
  petition: Petition;
  step: number;
  update: (patch: Partial<Petition>) => void;
  setStep: (step: number) => void;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
  openSample: (id: string, dest: "check" | "results") => void;
  startFresh: () => void;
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
  const onResults = window.location.pathname.startsWith("/results");
  const step = Number.isFinite(requested) && params.has("step") ? requested : onResults ? 7 : 0;
  return { petition, step };
}

export function PetitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const initial = useMemo(readInitial, []);
  const [petition, setPetition] = useState<Petition>(initial.petition);
  const [step, setStepState] = useState(initial.step);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  function releaseReader() {
    setImportReport(null);
    void import("../redact/client").then((mod) => mod.releaseRedactor()).catch(() => undefined);
  }

  const value = useMemo<StoreValue>(
    () => ({
      petition,
      step,
      importReport,
      update: (patch) => setPetition((current) => dropReadState({ ...current, ...patch })),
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
        setPetition(sample);
        setImportReport(null);
        setStepState(dest === "results" ? 7 : 0);
        navigate(
          {
            pathname: dest === "results" ? "/results" : "/check",
            search: `?sample=${id}`,
          },
          IN_APP_NAVIGATE_OPTIONS,
        );
      },
      startFresh: () => {
        setPetition(emptyPetition());
        releaseReader();
        setStepState(0);
        navigate({ pathname: "/check", search: "" }, IN_APP_NAVIGATE_OPTIONS);
      },
      acceptUpload: (next, report) => {
        setPetition(next);
        setImportReport(report);
        // The person will fix the PDF itself, so the check runs on the read answers right away.
        // The results page links back to the question form to fix a misread.
        setStepState(7);
        navigate({ pathname: "/results", search: "" }, IN_APP_NAVIGATE_OPTIONS);
      },
      quickExit: () => {
        setPetition(emptyPetition());
        releaseReader();
        setStepState(0);
        executeQuickExit({
          forgetState: clearClarityCache,
          scrubHistory: () => window.history.replaceState(null, "", "/"),
          clearBody: () => document.body.replaceChildren(),
          showLeavingNote: () => {
            const note = document.createElement("p");
            note.textContent = "Leaving this page.";
            document.body.append(note);
          },
          replaceLocation: (url) => window.location.replace(url),
        });
      },
    }),
    [navigate, petition, step, importReport],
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
