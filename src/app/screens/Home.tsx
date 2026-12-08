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
    <div data-scroll-root tabIndex={-1} className="mx-auto flex w-full max-w-[86rem] flex-1 flex-col px-4 pb-[var(--space-m)] pt-[var(--space-m)] sm:px-10">
      <div className="grid grid-cols-1 items-center gap-[var(--space-m)] md:grid-cols-2 md:gap-0">
        <div className="flex min-w-0 flex-col items-center gap-[var(--space-s)] text-center md:pr-8">
          {/* As tall as a short window allows, so the choices below stay on screen. */}
          <img
            src="/images/po0100-blank-page1.png"
            alt="First page of the blank PO-0100 petition form"
            width={816}
            height={1056}
            className="h-[clamp(7rem,24vh,18.125rem)] w-auto max-w-full border border-line-soft"
          />
          <h1 className="m-0 max-w-full text-headline">What do you want to do?</h1>
        </div>
        <div className="min-w-0 md:border-l md:border-line-soft md:py-[var(--space-m)] md:pl-8">
          <p data-testid="home-summary" className="m-0 max-w-measure text-body text-surface-on-variant">
            If you’re in Indiana, use this tool to check or fill out form PO-0100 before you turn it in.
            Your answers stay in this browser tab until you press Quick exit or Esc, or until 20 minutes pass without a change. A copy of what you wrote about what happened, with names, addresses and other details we can find taken out, goes to an automated review, which may keep it. If we can't be sure the details are out, nothing is sent.
          </p>
          <p className="m-0 mt-[var(--space-s)] text-body text-surface-on-variant">
            It does not give legal advice and is not a court site.
          </p>
        </div>
      </div>
      {/* data-action-bar marks the two ways in. This whole screen scrolls (data-scroll-root, app.css) when the window is too small for it, so nothing is cut off. */}
      <div data-action-bar className="mt-[var(--space-l)] flex flex-wrap justify-center gap-3 pt-2 sm:gap-6">
        <ButtonLink to={PATHS.upload}>Check a petition you filled out</ButtonLink>
        <ButtonLink to={PATHS.fill} variant="tonal">Fill out your petition</ButtonLink>
      </div>
      <nav aria-label="More" className="mt-[var(--space-s)] flex flex-wrap justify-center gap-2">
        {MORE.map((item) => (
          <Link
            key={item.to}
            replace
            to={item.to}
            className="inline-flex min-h-12 max-w-full items-center rounded-pill px-5 text-label font-bold text-primary-strong no-underline hover:bg-surface-hover"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
