import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HeadingScope } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import { noteStepPush } from "../lib/step-history";
import { usePetition } from "../state/store";
import { UploadPage, type UploadStage } from "./UploadPage";

function scrollToHash(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** Verified Dec 3, 2026: "Indiana Judicial Branch: E-filing Protection Orders". */
export const EFILING_URL = "https://www.in.gov/courts/help/efiling/protection-orders/";

const cardClass =
  "flex min-h-[44px] w-full flex-col items-start justify-center md:min-h-[11rem] rounded-lg border-2 border-pine bg-white p-4 text-left shadow-card transition-colors hover:border-pine focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-pine sm:p-6";

function CardText({ title, text }: { title: string; text: string }) {
  return (
    <>
      <span className="text-lg font-semibold leading-tight text-navy sm:text-xl">{title}</span>
      <span className="mt-1 text-sm leading-snug text-[#3d4551] sm:mt-2 sm:leading-relaxed">{text}</span>
    </>
  );
}

export function HomePage() {
  usePageTitle("Check or fill out form PO-0100");
  const location = useLocation();
  const { hash, key: locationKey } = location;
  const navigate = useNavigate();
  const { setStep } = usePetition();
  const [uploadOpen, setUploadOpen] = useState(() => hash === "#check-file");
  const [, setUploadStage] = useState<UploadStage>("idle");
  const focusTarget = useRef<"panel" | "card" | null>(null);
  const uploadCard = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (hash === "#check-file") {
      setUploadOpen(true);
      return;
    }
    if (hash === "#get-help") {
      navigate("/help", { replace: true });
      return;
    }
    if (hash === "#file-where") {
      navigate("/check", { replace: true });
      return;
    }
    if (hash === "#word-list" || hash === "#about" || hash === "#resource-map") {
      const route = hash === "#word-list" ? "/words" : hash === "#about" ? "/about" : "/map";
      navigate(route, { replace: true });
      return;
    }
    if (!hash) {
      // The header logo goes to "/". Close the upload panel and return to the start choices.
      setUploadOpen(false);
      setUploadStage("idle");
      window.scrollTo(0, 0);
      return;
    }
    scrollToHash(hash);
  }, [hash, locationKey, navigate]);

  useEffect(() => {
    if (focusTarget.current === "panel" && uploadOpen) {
      document.getElementById("upload-path-heading")?.focus();
    } else if (focusTarget.current === "card" && !uploadOpen) {
      uploadCard.current?.focus();
    }
    focusTarget.current = null;
  }, [uploadOpen]);

  function continueForm() {
    const formStart = noteStepPush();
    setStep(0);
    navigate("/check", { state: { formStep: 0, formStart } });
  }

  function openUpload() {
    focusTarget.current = "panel";
    setUploadOpen(true);
    // Same path as the footer and /upload, so the logo can always close the panel.
    if (hash !== "#check-file") navigate({ pathname: "/", hash: "check-file" }, { replace: true });
  }

  function chooseDifferentWay() {
    // Unmounting the panel drops a file that has not been accepted yet.
    focusTarget.current = "card";
    setUploadStage("idle");
    setUploadOpen(false);
    if (hash === "#check-file") navigate("/", { replace: true });
  }

  return (
    <div className="grid gap-6 sm:gap-8">
      <header className="max-w-3xl">
        <h1 className="text-2xl font-semibold leading-tight text-navy sm:text-3xl xl:text-4xl">
          Check or fill out your Indiana petition for an order for protection.
        </h1>
        <p className="mt-2 leading-snug sm:mt-3 sm:text-lg">
          Petition Checker checks form PO-0100 before the court sees it and lists missing or unclear answers. It can
          also check a lawyer&apos;s draft for the items the form asks for.
        </p>
        <p className="mt-2 leading-snug text-[#3d4551] sm:text-base" data-testid="home-summary">
          In short: this tool helps people in Indiana check or fill out their protection order petition (<span className="whitespace-nowrap">form PO-0100</span>)
          before they turn it in. It flags missing or unclear details tied to published reasons petitions are denied. Your
          file is read on this device and nothing is saved to an account, and it is not legal advice or a court site.
        </p>
        <p className="mt-2 text-sm font-semibold leading-snug sm:text-base" data-testid="official-note">
          Not an official court site or the court&apos;s filing tool. Legal information, not legal advice. You turn it in
          yourself, at the clerk or through{" "}
          <a className="text-pine underline" href={EFILING_URL}>
            Indiana&apos;s protection order e-filing
          </a>
          .
        </p>
      </header>

      {uploadOpen ? (
        <section id="path-upload" className="scroll-mt-32 min-w-0">
          <p className="mb-4">
            <button type="button" className="min-h-[44px] font-semibold text-pine underline" onClick={chooseDifferentWay}>
              Choose a different way
            </button>
          </p>
          <div className="mb-4 grid max-w-3xl gap-1 text-sm leading-snug text-[#3d4551]">
            <p data-testid="upload-safety-note">
              <strong className="text-navy">Safety:</strong> use a safe device. Quick exit leaves fast, but it cannot erase
              your browser history.
            </p>
            <p data-testid="privacy-note">
              <strong className="text-navy">Private:</strong> no account. Your PDF stays on this device. A redacted copy goes to
              the AI review, which may keep it.
            </p>
          </div>
          <HeadingScope level={2}>
            <div id="check-file">
              <UploadPage embedded onStageChange={setUploadStage} />
            </div>
          </HeadingScope>
        </section>
      ) : (
        <section aria-labelledby="choose-heading" className="min-w-0">
          <h2 id="choose-heading" className="text-xl font-semibold text-navy sm:text-2xl">
            Pick one way to start
          </h2>
          <div className="mt-3 grid max-w-4xl items-stretch gap-2 md:grid-cols-[1fr_auto_1fr] md:gap-4">
            <button
              ref={uploadCard}
              type="button"
              aria-expanded="false"
              aria-controls="path-upload"
              onClick={openUpload}
              className={cardClass}
            >
              <CardText
                title="Upload a finished petition"
                text="Have a filled PO-0100? Upload a PDF, JPG, or PNG. It is read on this device."
              />
            </button>
            <p aria-hidden="true" className="flex items-center justify-center text-sm font-semibold text-[#3d4551]">
              or
            </p>
            <Link
              to="/check"
              replace
              className={`${cardClass} no-underline`}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                continueForm();
              }}
            >
              <CardText
                title="Fill out your petition"
                text="Answer one question at a time and get a filled PO-0100 to print."
              />
            </Link>
          </div>
          <div className="mt-3 grid max-w-4xl gap-1 text-sm leading-snug text-[#3d4551]">
            <p data-testid="safety-note">
              <strong className="text-navy">Safety:</strong> use a safe device. Quick exit or Esc leaves fast.{" "}
              <Link className="font-semibold text-pine underline" to="/help" replace>
                Get help
              </Link>
              .
            </p>
            <p data-testid="privacy-note">
              <strong className="text-navy">Private:</strong> no account. Your PDF stays on this device. A redacted copy goes to
              the AI review, which may keep it.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
