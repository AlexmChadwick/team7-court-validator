import { Link, Navigate } from "react-router-dom";
import { usePageTitle } from "../../lib/a11y";
import { introSeen } from "../../state/session-answers";
import { PATHS } from "../paths";
import { ButtonLink } from "../ui/Button";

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
    <div className="mx-auto flex w-full max-w-[86rem] flex-1 flex-col px-4 pb-8 pt-6 sm:px-10 sm:pt-10">
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-0">
        <div className="flex min-w-0 flex-col items-center gap-5 text-center md:pr-8">
          <img
            src="/images/po0100-blank-page1.png"
            alt="First page of the blank PO-0100 petition form"
            width={816}
            height={1056}
            className="h-auto w-full max-w-[min(100%,14rem)] border border-line-soft"
          />
          <h1 className="m-0 max-w-full text-headline">What do you want to do?</h1>
        </div>
        <div className="min-w-0 md:border-l md:border-line-soft md:py-12 md:pl-8">
          <p data-testid="home-summary" className="m-0 max-w-measure text-body text-surface-on-variant">
            This tool flags missing or unclear details tied to published reasons petitions are denied.
            It helps people in Indiana check or fill out their protection order petition (form PO-0100) before they turn it in.
          </p>
          <p className="m-0 mt-4 text-body text-surface-on-variant">
            It does not give legal advice and is not a court site.
          </p>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-6 sm:mt-12">
        <ButtonLink to={PATHS.upload}><span className="min-w-0">Check a petition you filled out</span></ButtonLink>
        <ButtonLink to={PATHS.fill} variant="tonal"><span className="min-w-0">Fill out your petition</span></ButtonLink>
        <ButtonLink to={PATHS.upload} variant="tonal">Upload</ButtonLink>
      </div>
      <nav aria-label="More" className="mt-8 flex flex-wrap justify-center gap-2">
        {MORE.map((item) => (
          <Link
            key={item.to}
            replace
            to={item.to}
            className="inline-flex min-h-12 max-w-full items-center rounded-pill px-5 text-label font-bold text-primary-strong no-underline hover:bg-surface-hover"
          >
            <span className="min-w-0">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
