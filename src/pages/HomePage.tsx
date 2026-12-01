import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HeadingScope } from "../components/heading-level";
import { Button } from "../components/ui/button";
import { checkAnswers } from "../form/po0100-check";
import { stepsForFinding } from "../form/steps";
import { usePageTitle } from "../lib/a11y";
import { noteStepPush } from "../lib/step-history";
import { usePetition } from "../state/store";
import { AboutPage } from "./AboutPage";
import { CourtStep } from "./form-steps";
import { StepFindings } from "./form-finish";
import { GlossaryPage } from "./GlossaryPage";
import { HelpPage } from "./HelpPage";
import { UploadPage, type UploadStage } from "./UploadPage";

function MapSection({ hideFallback = false }: { hideFallback?: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [MapView, setMapView] = useState<ComponentType<{ embedded?: boolean }> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const onOnline = () => setAttempt((n) => n + 1);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);
  useEffect(() => {
    let live = true;
    setFailed(false);
    // Leaflet stays in its own chunk so the node unit renderer and the first paint do not load the map.
    void import("./MapPage")
      .then((mod) => {
        if (live) setMapView(() => mod.MapPage);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  if (failed) {
    // Hide this fallback when the page already shows its own alert (for example the
    // upload reader error), so a screen reader hears one message, not two.
    if (hideFallback) return null;
    return <p role="alert">This section did not load. It will try again when you reconnect.</p>;
  }
  if (!MapView) return <p role="status">Loading the map...</p>;
  return (
    <HeadingScope level={2}>
      <MapView embedded />
    </HeadingScope>
  );
}

function scrollToHash(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export function HomePage() {
  usePageTitle("Start");
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { petition, extras, update, updateExtras, setStep } = usePetition();
  const [uploadStage, setUploadStage] = useState<UploadStage>("idle");
  const [uploadAlert, setUploadAlert] = useState(false);
  // The confirm audit and the handwriting prompt need the full page width, so step 1
  // moves under them until the person is back to choosing a file.
  const uploadExpanded = uploadStage !== "idle";
  const answers = useMemo(() => ({ petition, extras }), [petition, extras]);
  const stepFlags = useMemo(
    () => checkAnswers(answers).filter((flag) => stepsForFinding(flag.ruleId, flag.formSection).includes("court")),
    [answers],
  );

  useEffect(() => {
    if (!hash) return;
    scrollToHash(hash);
  }, [hash]);

  function continueForm() {
    const formStart = noteStepPush();
    setStep(1);
    navigate("/check", { state: { formStep: 1, formStart } });
  }

  return (
    <div className="grid gap-16 sm:gap-20">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-semibold leading-tight text-navy sm:text-4xl">
          Check your petition before you file it.
        </h1>
        <p className="mt-4 text-lg font-semibold leading-relaxed text-pine">
          For people filing for a protective order in Indiana.
        </p>
        <p className="mt-3 font-semibold leading-relaxed">Not an official court site.</p>
        <p className="mt-3 max-w-3xl leading-relaxed">
          We point out gaps the court’s instructions list. We cannot tell you if a judge will sign an order.
          We do not file anything.
        </p>
        <p className="mt-4 leading-relaxed">
          <Link className="font-semibold text-pine underline" to="/#get-help" replace>
            Get help
          </Link>{" "}
          lists advocate and hotline numbers. Quick exit stays at the top of this page.
        </p>
      </header>

      <div className={uploadExpanded ? "grid items-start gap-10" : "grid items-start gap-10 xl:grid-cols-2 xl:gap-12"}>
        <section id="check-file" className="scroll-mt-32 min-w-0">
          <HeadingScope level={2}>
            <UploadPage embedded onStageChange={setUploadStage} onAlertChange={setUploadAlert} />
          </HeadingScope>
        </section>
        <section id="file-where" aria-labelledby="file-where-heading" className="scroll-mt-32 min-w-0 rounded-lg bg-white p-5 shadow-card sm:p-6">
          <p className="text-sm font-semibold text-pine">Fill out your petition · Step 1 of 14</p>
          <h2 id="file-where-heading" className="mt-2 text-2xl font-semibold leading-tight text-navy">
            Where will you file?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#3d4551]">
            Do not type a Social Security number, birth date, or private home address here. Your answers stay in
            this tab and clear when you use Quick exit.
          </p>
          <div className="mt-5">
            <CourtStep petition={petition} extras={extras} update={update} updateExtras={updateExtras} />
          </div>
          <StepFindings flags={stepFlags} />
          <div className="mt-5">
            <Button size="lg" onClick={continueForm}>
              Continue
            </Button>
          </div>
        </section>
      </div>

      <section id="word-list" className="scroll-mt-32 max-w-3xl">
        <HeadingScope level={2}>
          <GlossaryPage embedded />
        </HeadingScope>
      </section>

      <section id="about" className="scroll-mt-32 max-w-3xl">
        <HeadingScope level={2}>
          <AboutPage embedded />
        </HeadingScope>
      </section>

      <section id="get-help" className="scroll-mt-32 max-w-3xl rounded-lg bg-[#e8eef5] p-6 sm:p-8">
        <HeadingScope level={2}>
          <HelpPage embedded />
        </HeadingScope>
      </section>

      <section id="resource-map" className="scroll-mt-32">
        <MapSection hideFallback={uploadAlert} />
      </section>
    </div>
  );
}
