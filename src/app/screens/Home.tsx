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
    // On wide screens, one centered block as wide as the fill-out flow. Space the window has left over goes below
    // the links, since the cards have little to say.
    <div className="flex flex-1 justify-center px-4 pb-8 pt-4 sm:px-16 sm:pb-10 sm:pt-6">
      <div className="flex w-full min-w-0 max-w-form flex-col">
        <h1 className="m-0 mt-4 text-display sm:mt-8">What do you want to do?</h1>
        {/* Side by side when there is room for two 25rem cards, else one above the other. At least 22.5rem tall, in rem
            so it grows with the text, and taller when a card needs it, so cards never spill over the links below. */}
        <div className="mt-8 grid auto-rows-[minmax(22.5rem,auto)] grid-cols-[repeat(auto-fit,minmax(min(25rem,100%),1fr))] gap-6 sm:mt-12">
          <ChoiceTile
            to={PATHS.fill}
              icon={<PencilIcon size={72} />}
            title="Fill out your petition"
            description="Answer one question at a time. You’ll see what to fix as you go, then print it and sign it."
            action="Start"
          />
          <ChoiceTile
            to={PATHS.upload}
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
    </div>
  );
}
