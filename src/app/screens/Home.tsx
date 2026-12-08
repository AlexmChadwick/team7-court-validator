import { Link, Navigate } from "react-router-dom";
import { usePageTitle } from "../../lib/a11y";
import { introSeen } from "../../state/session-answers";
import { PATHS } from "../paths";
import { DocumentCheckIcon, PencilIcon } from "../ui/icons";
import { ChoiceTile } from "../ui/Tiles";

const MORE = [
  { to: PATHS.help, label: "Talk with an advocate" },
  { to: PATHS.words, label: "What the form’s words mean" },
  { to: PATHS.welcome, label: "See the intro again" },
  { to: PATHS.about, label: "About Petition Checker" },
];

/** The first visit in a tab starts with the intro; after that, "/" is Home. */
export function HomeOrIntro() {
  return introSeen() ? <Home /> : <Navigate to={PATHS.welcome} replace />;
}

export function Home() {
  usePageTitle("Home");
  return (
    <div className="flex flex-1 flex-col px-4 pb-8 pt-4 sm:px-16 sm:pb-10 sm:pt-6">
      <h1 className="m-0 mt-4 text-display sm:mt-8">What do you want to do?</h1>
      <p data-testid="home-summary" className="m-0 mt-4 max-w-measure text-body text-surface-on-variant">
        This tool flags missing or unclear details tied to published reasons petitions are denied.
        It does not give legal advice and is not a court site.
        It helps people in Indiana check or fill out their protection order petition (form PO-0100) before they turn it in.
      </p>
      <div className="mt-8 flex flex-1 flex-wrap gap-6 sm:mt-12">
        <ChoiceTile
          to={PATHS.fill}
          className="flex-[1_1_25rem]"
          icon={<PencilIcon size={72} />}
          title="Fill out your petition"
          description="Answer one question at a time. You’ll see what to fix as you go, then print it and sign it."
          action="Start"
        />
        <ChoiceTile
          to={PATHS.upload}
          className="flex-[1_1_25rem]"
          icon={<DocumentCheckIcon size={72} />}
          title="Check a petition you filled out"
          description="Upload a PDF, or take a photo of the paper form. You’ll see what’s missing or unclear."
          action="Upload"
        />
      </div>
      <nav aria-label="More" className="-ml-5 mt-8 flex flex-wrap gap-2">
        {MORE.map((item) => (
          <Link
            key={item.to}
            replace
            to={item.to}
            className="inline-flex min-h-12 items-center rounded-pill px-5 text-label font-bold text-primary-strong no-underline hover:bg-surface-hover"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
