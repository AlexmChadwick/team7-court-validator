import { useNavigate } from "react-router-dom";
import { usePageTitle } from "../../lib/a11y";
import { markIntroSeen } from "../../state/session-answers";
import { EFILING_URL, PATHS } from "../paths";
import { Button, ButtonLink, ExternalButton } from "../ui/Button";
import { Disclosure } from "../ui/Disclosure";
import { DocumentCheckIcon, PencilIcon } from "../ui/icons";
import { ActionBar, ScreenBody, ScreenIntro, SplitLayout } from "../ui/Layouts";
import { StepProgress } from "../ui/StepProgress";
import { ChoiceTile } from "../ui/Tiles";

/**
 * The two-step intro shown on the first visit in a tab.
 */

const STEPS = 2;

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
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="relative h-[27.5rem] w-[21.25rem] -rotate-[4deg]">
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
        <div className="absolute -right-[4.5rem] top-[16.375rem] w-[13.75rem] rotate-[4deg] rounded-[1.125rem] bg-inverse px-[1.125rem] py-4 text-white shadow-[0_16px_32px_rgba(0,0,0,0.18)]">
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
      <ScreenBody>
      <ScreenIntro
        size="display"
        progress={<StepProgress current={1} total={STEPS} />}
        title="Get your protection order petition ready to file"
        lead="Fill out Indiana’s form PO-0100 one question at a time, or check one you already filled out. You’ll see what’s missing or unclear before the judge reads it."
      />
      <div className="mt-[var(--space-s)] flex max-w-[35rem] flex-col gap-[var(--space-xs)] rounded-sheet bg-surface-mid px-7 py-3">
        <h2 className="m-0 text-body font-bold">This doesn’t file your petition, and it isn’t run by the court</h2>
        <p className="m-0 text-label text-surface-on-variant">
          When it’s ready, you turn it in yourself at your county clerk’s office or through Indiana’s e-filing service.
        </p>
        <ExternalButton variant="tonal" size="md" href={EFILING_URL} className="self-start">
          Go to Indiana e-filing
        </ExternalButton>
        <p className="m-0 text-label">Your answers stay in this browser tab for up to 30 minutes, or until you press Quick exit. A copy with personal details removed goes to an automated review, which may keep it.</p>
      </div>
      </ScreenBody>
      <ActionBar compact start={<SkipIntro />} end={<ButtonLink to={PATHS.welcomeStart}>Continue</ButtonLink>} />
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
      <ScreenBody>
      <ScreenIntro
        size="display"
        progress={<StepProgress current={2} total={STEPS} />}
        title="Have you already filled out your petition?"
        lead="It’s the form called Petition for an Order for Protection, PO-0100."
      />
      <Disclosure label="I’m not sure" className="mt-[var(--space-m)]">
        If you wrote your answers on the court’s form, on paper or on a computer, choose <strong>Yes</strong>. A photo of the
        paper form works. If you haven’t started yet, choose <strong>No</strong>.
      </Disclosure>
      {/* On a phone the choices sit here, before Back and Skip. From 1024px they fill the right half instead. */}
      <div className="mt-[var(--space-m)] flex lg:hidden">
        <StartChoices />
      </div>
      </ScreenBody>
      <ActionBar
        start={<SkipIntro />}
        end={
          <ButtonLink to={PATHS.welcome} variant="text">
            Back
          </ButtonLink>
        }
      />
    </SplitLayout>
  );
}
