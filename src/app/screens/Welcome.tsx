import { Link, useNavigate } from "react-router-dom";
import { usePageTitle } from "../../lib/a11y";
import { markIntroSeen } from "../../state/session-answers";
import { EFILING_URL, PATHS } from "../paths";
import { Button, ButtonLink, ExternalButton } from "../ui/Button";
import { Disclosure } from "../ui/Disclosure";
import { ArrowIcon, ClockIcon, DocumentCheckIcon, PencilIcon, PersonIcon, ShieldIcon, TabIcon } from "../ui/icons";
import { ActionBar, IconItem, ScreenIntro, SplitLayout } from "../ui/Layouts";
import { StepProgress } from "../ui/StepProgress";
import { ChoiceTile } from "../ui/Tiles";

/**
 * The intro, shown on the first visit in a tab. Three steps: what this is, leaving fast and what happens to
 * your answers, and where to start. Every step can be skipped to Home.
 */

const STEPS = 3;

function SkipIntro() {
  const navigate = useNavigate();
  return (
    <Button
      variant="text"
      className="px-5"
      onClick={() => {
        markIntroSeen();
        navigate(PATHS.home, { replace: true });
      }}
    >
      Skip intro
    </Button>
  );
}

/** A petition page with one answer flagged: what the app does, in one picture. */
function PetitionPicture() {
  return (
    // The note sticks out past the form's right edge; the margin centers the two together, so the panel never cuts it off.
    <div className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="relative mr-10 h-[27.5rem] w-[21.25rem] -rotate-[4deg]">
        <div className="absolute inset-0 flex flex-col gap-4 rounded-card bg-white px-8 py-9 shadow-[0_24px_48px_rgba(14,63,76,0.14)]">
          <div className="text-caption font-bold text-surface-on-variant">PO-0100</div>
          <div className="h-3 w-[78%] rounded-pill bg-surface-on" />
          <div className="h-2.5 w-[92%] rounded-pill bg-[#D5DEE1]" />
          <div className="h-2.5 w-[64%] rounded-pill bg-[#D5DEE1]" />
          <div className="mt-2 flex items-center gap-3">
            <span className="flex size-[1.375rem] items-center justify-center rounded-md bg-primary">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                <path d="M3 7.5l2.5 2.5L11 4.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="h-2.5 w-[60%] rounded-pill bg-[#D5DEE1]" />
          </div>
          <div className="flex items-center gap-3">
            <span className="size-[1.375rem] rounded-md border-2 border-line-soft" />
            <span className="h-2.5 w-[52%] rounded-pill bg-[#D5DEE1]" />
          </div>
          <div className="mt-3 flex flex-col gap-2.5 rounded-xl bg-danger-container p-3.5">
            <span className="h-2.5 w-[88%] rounded-pill bg-[#E8A9A3]" />
            <span className="h-2.5 w-[44%] rounded-pill bg-[#E8A9A3]" />
          </div>
          <div className="h-2.5 w-[82%] rounded-pill bg-[#D5DEE1]" />
          <div className="h-2.5 w-[70%] rounded-pill bg-[#D5DEE1]" />
        </div>
        <div className="absolute -right-10 top-[16.375rem] w-[13.75rem] rotate-[4deg] rounded-[1.125rem] bg-inverse px-[1.125rem] py-4 text-white shadow-[0_16px_32px_rgba(0,0,0,0.18)]">
          <div className="text-caption font-bold">Add what was said</div>
          <div className="mt-1.5 text-[0.875rem] leading-snug text-inverse-on-variant">“Threatened me” on its own is too vague for the court.</div>
        </div>
      </div>
    </div>
  );
}

export function WelcomeWhat() {
  usePageTitle("Welcome");
  return (
    <SplitLayout decorative aside={<PetitionPicture />}>
      <ScreenIntro
        size="display"
        progress={<StepProgress current={1} total={STEPS} />}
        title="Get your protection order petition ready to file"
        lead="Fill out Indiana’s form PO-0100 one question at a time, or check one you already filled out. You’ll see what’s missing or unclear before the judge reads it."
      />
      <div className="mt-8 flex max-w-[35rem] flex-col gap-3.5 rounded-sheet bg-surface-mid px-7 py-6">
        <h2 className="m-0 text-body font-bold">This doesn’t file your petition, and it isn’t run by the court</h2>
        <p className="m-0 text-label text-surface-on-variant">
          When it’s ready, you turn it in yourself at your county clerk’s office or through Indiana’s e-filing service.
        </p>
        <ExternalButton variant="tonal" size="md" href={EFILING_URL} className="self-start">
          Go to Indiana e-filing
        </ExternalButton>
      </div>
      <ActionBar start={<SkipIntro />} end={<ButtonLink to={PATHS.welcomeSafety}>Continue</ButtonLink>} />
    </SplitLayout>
  );
}

/** The Esc key, drawn large, and where it goes. */
function EscPicture() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 p-10">
      <div className="flex h-60 w-64 items-start rounded-[2.75rem] bg-inverse-hover px-11 py-10 shadow-[inset_0_-14px_0_#11171A,0_32px_60px_rgba(0,0,0,0.45)]">
        <span className="text-[4.75rem] font-extrabold leading-none tracking-tight">Esc</span>
      </div>
      <div className="flex items-center gap-3.5 text-body text-inverse-on-variant">
        <ArrowIcon size={28} className="text-inverse-accent" />
        weather.gov
      </div>
    </div>
  );
}

export function WelcomeSafety() {
  usePageTitle("Leaving fast");
  return (
    <SplitLayout decorative asideTone="dark" aside={<EscPicture />}>
      <ScreenIntro
        size="display"
        progress={<StepProgress current={2} total={STEPS} />}
        title="Press Esc to leave right away"
        lead="You’ll go straight to a weather website, and your answers are cleared. If a window is open, the first Esc closes it and the next one leaves."
      />
      <ul className="m-0 mt-8 flex max-w-[35rem] list-none flex-col gap-5 p-0">
        <IconItem icon={<TabIcon size={22} />}>
          Your answers stay in this browser tab. They’re deleted when you close it or leave them for 20 minutes.
        </IconItem>
        {/* DEMO PROTOTYPE: this privacy line says the AI service keeps nothing, which is the team's policy. The
          review service as deployed signs in with a subscription login, so Anthropic's standard data retention
          applies (see README.md and review-service/README.md). Before real use, either move the service to an API
          key under a zero-data-retention agreement or change this wording. The same claim is in About.tsx. */}
        <IconItem icon={<ShieldIcon size={22} />}>
          What you write about what happened is checked by AI. We take out names, addresses and phone numbers first, and the AI
          service doesn’t keep it.
        </IconItem>
        <IconItem icon={<ClockIcon size={22} />}>
          Your browser history will still show this site. If someone checks your device, use one you trust or a private window.
        </IconItem>
        <IconItem icon={<PersonIcon size={22} />}>
          You can talk with an advocate at any point. It’s free, and what you tell them stays private.{" "}
          <Link replace to={PATHS.help} className="font-bold">
            Find an advocate
          </Link>
        </IconItem>
      </ul>
      <ActionBar
        start={<SkipIntro />}
        end={
          <>
            <ButtonLink to={PATHS.welcome} variant="text">
              Back
            </ButtonLink>
            <ButtonLink to={PATHS.welcomeStart}>Continue</ButtonLink>
          </>
        }
      />
    </SplitLayout>
  );
}

function StartChoices() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ChoiceTile
        to={PATHS.upload}
        onClick={() => markIntroSeen()}
        size="compact"
        className="flex-[1_1_13.75rem]"
        icon={<DocumentCheckIcon size={56} />}
        title="Yes, check my petition"
        description="Upload a PDF, or take a photo of the paper form."
      />
      <ChoiceTile
        to={PATHS.fill}
        onClick={() => markIntroSeen()}
        size="compact"
        className="flex-[1_1_13.75rem]"
        icon={<PencilIcon size={56} />}
        title="No, help me fill it out"
        description="Answer one question at a time. Then print it and sign it."
      />
    </div>
  );
}

export function WelcomeStart() {
  usePageTitle("Where to start");
  return (
    <SplitLayout asideTone="plain" wideOnly aside={<StartChoices />}>
      <ScreenIntro
        size="display"
        progress={<StepProgress current={3} total={STEPS} />}
        title="Have you already filled out your petition?"
        lead="It’s the form called Petition for an Order for Protection, PO-0100."
      />
      <Disclosure label="I’m not sure" className="mt-7">
        If you wrote your answers on the court’s form, on paper or on a computer, choose <strong>Yes</strong>. A photo of the
        paper form works. If you haven’t started yet, choose <strong>No</strong>.
      </Disclosure>
      {/* On a phone the choices sit here, before Back and Skip. From 1024px they fill the right half instead. */}
      <div className="mt-8 flex lg:hidden">
        <StartChoices />
      </div>
      <ActionBar
        start={<SkipIntro />}
        end={
          <ButtonLink to={PATHS.welcomeSafety} variant="text">
            Back
          </ButtonLink>
        }
      />
    </SplitLayout>
  );
}
