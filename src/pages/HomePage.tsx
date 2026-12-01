import { useEffect, useRef, useState, type ComponentType } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HeadingScope } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import { noteStepPush } from "../lib/step-history";
import { usePetition } from "../state/store";
import { AboutPage } from "./AboutPage";
import { GlossaryPage } from "./GlossaryPage";
import { HelpPage } from "./HelpPage";
import { UploadPage } from "./UploadPage";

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

type StartPath = "choose" | "upload";

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false" className="size-[18px]">
      <circle cx="10" cy="10" r="9" fill="#1f5f4a" />
      <path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PathCard({
  label,
  title,
  text,
  action,
  controls,
  onChoose,
}: {
  label: string;
  title: string;
  text: string;
  action: string;
  controls: string;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded="false"
      aria-controls={controls}
      onClick={onChoose}
      className="flex min-h-[44px] w-full flex-col items-start rounded-lg border-2 border-[#c9d3df] bg-white p-5 text-left shadow-card transition-colors hover:border-pine focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-pine sm:p-6"
    >
      <span className="text-sm font-semibold text-pine">{label}</span>
      <span className="mt-1 text-xl font-semibold leading-tight text-navy">{title}</span>
      <span className="mt-2 text-sm leading-relaxed text-[#3d4551]">{text}</span>
      <span className="mt-4 inline-flex min-h-[44px] items-center rounded bg-pine px-4 font-semibold text-white">
        {action}
      </span>
    </button>
  );
}

export function HomePage() {
  usePageTitle("Check or fill out form PO-0100");
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { setStep, clearAnswers } = usePetition();
  const [path, setPath] = useState<StartPath>(() => (hash === "#check-file" ? "upload" : "choose"));
  const [uploadAlert, setUploadAlert] = useState(false);
  const focusPath = useRef(false);

  useEffect(() => {
    if (hash === "#check-file") {
      setPath("upload");
      return;
    }
    if (hash === "#file-where") {
      navigate("/check", { replace: true });
      return;
    }
    if (!hash) return;
    scrollToHash(hash);
  }, [hash, navigate]);

  useEffect(() => {
    if (path !== "upload" || !focusPath.current) return;
    focusPath.current = false;
    const heading = document.getElementById("upload-path-heading");
    heading?.focus();
  }, [path]);

  function continueForm() {
    const formStart = noteStepPush();
    setStep(1);
    navigate("/check", { state: { formStep: 1, formStart } });
  }

  function chooseUpload() {
    focusPath.current = true;
    setPath("upload");
  }

  function chooseDifferentWay() {
    // Whatever was read or typed is cleared in memory. The person stays on the site.
    clearAnswers();
    setUploadAlert(false);
    setPath("choose");
    if (hash === "#check-file") navigate("/", { replace: true });
    window.requestAnimationFrame(() => document.getElementById("choose-heading")?.focus());
  }

  return (
    <div className="grid gap-16 sm:gap-20">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-semibold leading-tight text-navy sm:text-4xl">
          Check your protection order petition before you file it.
        </h1>
        <p className="mt-4 text-lg font-semibold leading-relaxed text-pine">
          Petition Checker looks over Indiana form PO-0100, the Petition for an Order for Protection, and lists
          answers that are missing or unclear.
        </p>
        <p className="mt-3 leading-relaxed">
          It is for people filing on their own. An advocate or court helper can use it too.
        </p>
        <p className="mt-3 font-semibold leading-relaxed">
          Not an official court site. It gives legal information, not legal advice. We cannot tell you if a judge
          will sign an order. We do not file anything for you.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Need to talk to a person?{" "}
          <Link className="font-semibold text-pine underline" to="/#get-help" replace>
            Get help
          </Link>{" "}
          lists advocate and hotline numbers. Quick exit is always at the top of the page.
        </p>
      </header>

      {path === "choose" ? (
        <section id="start-chooser" aria-labelledby="choose-heading" className="scroll-mt-32 min-w-0">
          <h2 id="choose-heading" tabIndex={-1} className="text-2xl font-semibold text-navy focus:outline-none">
            Pick one way to start
          </h2>
          <div className="mt-4 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-4">
            <PathCard
              label="Option 1"
              title="Upload a finished petition"
              text="You already filled out your PO-0100. Upload it as a PDF, JPG, or PNG. We read it on this device, you check what we read, then we list what to fix."
              action="Upload my petition"
              controls="path-upload"
              onChoose={chooseUpload}
            />
            <p aria-hidden="true" className="flex items-center justify-center text-sm font-semibold uppercase tracking-wide text-[#3d4551]">
              <span className="rounded-full border border-[#c9d3df] bg-white px-3 py-1">or</span>
            </p>
            <PathCard
              label="Option 2"
              title="Fill out your petition"
              text="Answer questions one step at a time. At the end you get a filled PO-0100 to print, and a list of what to fix."
              action="Start the questions"
              controls="path-form"
              onChoose={continueForm}
            />
          </div>
          <p className="mt-3 text-sm text-[#3d4551]">You only need one. You can come back and pick the other way later.</p>
        </section>
      ) : (
        <section id="path-upload" aria-label="Upload a finished petition" className="scroll-mt-32 min-w-0">
          <p className="mb-4 flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-navy">
              <CheckIcon /> Chosen: Option 1
            </span>
            <button
              type="button"
              className="min-h-[44px] font-semibold text-pine underline"
              onClick={chooseDifferentWay}
            >
              Choose a different way
            </button>
          </p>
          <HeadingScope level={2}>
            <div id="check-file">
              <UploadPage embedded onAlertChange={setUploadAlert} />
            </div>
          </HeadingScope>
        </section>
      )}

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
