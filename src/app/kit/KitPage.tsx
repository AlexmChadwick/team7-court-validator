import { useState, type ReactNode } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { usePetition } from "../../state/store";
import { useQuickExitKeyboard } from "../../lib/use-quick-exit-keyboard";
import { AppFrame } from "../ui/AppFrame";
import { Button, ButtonLink, ExternalButton } from "../ui/Button";
import { CheckCard, CheckNote, CheckOk } from "../ui/Check";
import { Disclosure } from "../ui/Disclosure";
import { TextArea, TextField } from "../ui/Field";
import { ClockIcon, DocumentCheckIcon, PencilIcon, PersonIcon, ShieldIcon, TabIcon } from "../ui/icons";
import { ActionBar, FormLayout, IconItem, ScreenIntro, SplitLayout } from "../ui/Layouts";
import { SectionNav, type NavSection } from "../ui/SectionNav";
import { StepProgress } from "../ui/StepProgress";
import { CheckTile, ChoiceTile } from "../ui/Tiles";

/**
 * Development-only page that shows every piece of the redesign, so they can be checked together: at
 * /kit (the pieces), /kit/form (a fill-out screen) and /kit/split (an intro screen).
 * Answers here are sample text, kept in component state only.
 */

const step = (key: string, label: string, status: NavSection["status"]) => ({ key, label, status, onSelect: () => undefined });

const SECTIONS: NavSection[] = [
  { id: "court", label: "Court and names", status: "done", meta: "Done", entries: [step("court", "Court", "done"), step("names", "Who it’s about", "done")] },
  { id: "why", label: "Why you’re asking", status: "done", meta: "Done", entries: [step("reasons", "Reasons", "done")] },
  { id: "how", label: "How you know them", status: "fix", meta: "1 to fix", entries: [step("relationship", "Relationship", "fix")] },
  {
    id: "what",
    label: "What happened",
    status: "current",
    meta: "Step 3 of 5",
    entries: [
      step("overview", "All incidents", "done"),
      {
        key: "inc-1",
        label: "Incident 1",
        status: "current",
        note: "",
        parts: [step("when", "When and where", "done"), step("what", "What they did or said", "current"), step("who", "Who was there", "todo")],
      },
      step("knowledge", "How you know", "todo"),
    ],
  },
  { id: "ask", label: "What you’re asking for", status: "todo", meta: "3 steps", entries: [step("safety", "Safety orders", "todo")] },
  { id: "print", label: "Check and print", status: "todo", meta: "3 steps", entries: [step("sign", "How you’ll sign", "todo")] },
];

const VAGUE_WHY = {
  explanation: "The court’s instructions say petitions are often denied when they don’t clearly describe what happened.",
  quote: "The allegations are vague. They lack a clear and understandable description of the time, place, or acts of the incident.",
  source: "Instructions for Petitions for Orders of Protection (PO-0102), page 7",
};

function useKitExit() {
  const { quickExit: exit } = usePetition();
  useQuickExitKeyboard(exit);
  return exit;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 border-t border-line-soft py-10">
      <h2 className="m-0 text-title">{title}</h2>
      {children}
    </section>
  );
}

function Pieces() {
  const [them, setThem] = useState("Riley");
  const [age, setAge] = useState("about 34");
  const [story, setStory] = useState("He was mean and scary. He threatened me.");
  const [gates, setGates] = useState<Record<string, boolean>>({ home: true });
  const [evict, setEvict] = useState(true);
  const [radio, setRadio] = useState("yes");

  const oneName = them.trim().split(/\s+/).filter(Boolean).length === 1;
  const ageBad = age.trim() !== "" && !/^\d{1,3}$/.test(age.trim());
  const vague = story.trim().split(/\s+/).filter(Boolean).length < 18;

  return (
    <div className="mx-auto w-full max-w-[60rem] px-4 pb-24 sm:px-10">
      <ScreenIntro
        progress={<StepProgress current={2} total={3} />}
        title="Every piece of the redesign"
        lead="Tab through the page to see the focus ring. Narrow the window to see the phone layout. Press Esc with nothing open to try Quick exit."
      />
      <p className="mt-4 flex flex-wrap gap-2">
        <ButtonLink to="/kit/form" variant="tonal" size="md">
          Sample fill-out screen
        </ButtonLink>
        <ButtonLink to="/kit/split" variant="tonal" size="md">
          Sample intro screen
        </ButtonLink>
      </p>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Continue</Button>
          <Button variant="tonal">Take photos</Button>
          <Button variant="text">Back</Button>
          <Button variant="danger" size="md">
            Fix this
          </Button>
          <ExternalButton variant="tonal" size="md" href="https://www.in.gov/courts/help/efiling/protection-orders/">
            Go to Indiana e-filing
          </ExternalButton>
          <Button disabled>Not yet</Button>
        </div>
      </Block>

      <Block title="Choice tiles">
        <div className="flex flex-wrap gap-4">
          <ChoiceTile
            to="/kit/form"
            className="flex-[1_1_22rem]"
            icon={<PencilIcon size={64} />}
            title="Fill out your petition"
            description="Answer one question at a time. You’ll see what to fix as you go, then print it and sign it."
            action="Start"
          />
          <ChoiceTile
            to="/kit/split"
            size="compact"
            className="flex-[1_1_22rem]"
            icon={<DocumentCheckIcon size={56} />}
            title="Yes, check my petition"
            description="Upload a PDF, or take a photo of the paper form."
          />
        </div>
      </Block>

      <Block title="Fields and their checks">
        <div className="flex max-w-[47.5rem] flex-col gap-7">
          <TextField label="Your full name" defaultValue="Jordan Ellis" autoComplete="off" />
          <TextField
            label="Their full name"
            help="Use the name on their ID if you know it."
            value={them}
            onChange={(event) => setThem(event.target.value)}
            tone={oneName ? "attention" : undefined}
            check={
              oneName ? (
                <CheckNote title="Add their last name if you know it.">The sheriff uses it to find them and give them the order.</CheckNote>
              ) : undefined
            }
          />
          <TextField
            label="Their age"
            width="short"
            inputMode="numeric"
            value={age}
            onChange={(event) => setAge(event.target.value)}
            tone={ageBad ? "attention" : undefined}
            check={ageBad ? <CheckNote title="Write it as a number, like 34.">Your best guess is fine.</CheckNote> : undefined}
          />
          <TextArea
            label="What did they do or say?"
            help="Tell it in your own words, the way you’d tell a friend. Include how it affected you."
            value={story}
            onChange={(event) => setStory(event.target.value)}
            tone={vague ? "problem" : "ok"}
            check={
              vague ? (
                <CheckCard title="A judge may find this too vague" why={VAGUE_WHY}>
                  Write down exactly what they did or said. For example: the words of a threat, how they contacted you, or what they did to you.
                </CheckCard>
              ) : (
                <CheckOk>This says clearly what happened.</CheckOk>
              )
            }
          />
        </div>
      </Block>

      <Block title="Check tiles">
        <fieldset className="m-0 grid max-w-[47.5rem] grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3 border-0 p-0">
          <legend className="mb-3 text-body font-bold">Do any of these apply to you?</legend>
          {[
            ["home", "We live together, or used to"],
            ["children", "We have children together"],
            ["weapons", "They have guns or other weapons"],
          ].map(([id, label]) => (
            <CheckTile key={id} label={label} checked={Boolean(gates[id])} onChange={(on) => setGates({ ...gates, [id]: on })} />
          ))}
        </fieldset>
        <div className="flex max-w-[47.5rem] flex-col gap-2.5">
          <CheckTile label="Make them move out" checked={evict} onChange={setEvict}>
            <TextField label="Address of the home" className="[&_input]:h-14" />
          </CheckTile>
          <CheckTile label="Let me keep living there" checked={false} onChange={() => undefined} />
        </div>
        <fieldset className="m-0 flex max-w-[47.5rem] flex-wrap gap-3 border-0 p-0">
          <legend className="mb-3 text-body font-bold">Did you check “I live in this county”?</legend>
          <CheckTile type="radio" name="kit-radio" label="Checked" checked={radio === "yes"} onChange={() => setRadio("yes")} />
          <CheckTile type="radio" name="kit-radio" label="Not checked" checked={radio === "no"} onChange={() => setRadio("no")} />
        </fieldset>
      </Block>

      <Block title="Disclosure">
        <Disclosure label="I’m not sure">
          If you wrote your answers on the court’s form, on paper or on a computer, choose <strong>Yes</strong>. If you haven’t started yet,
          choose <strong>No</strong>.
        </Disclosure>
      </Block>

      <Block title="Sections">
        <p className="m-0 max-w-measure text-body text-surface-on-variant">
          A sidebar from 1024 px up. Narrower, a bar that opens the list in a sheet. With the sheet open, the first Esc closes it.
        </p>
        <SectionNav sections={SECTIONS} className="lg:w-[20rem]" />
      </Block>
    </div>
  );
}

function FormSample() {
  const [story, setStory] = useState("He was mean and scary. He threatened me.");
  const vague = story.trim().split(/\s+/).filter(Boolean).length < 18;
  return (
    <FormLayout nav={<SectionNav sections={SECTIONS} />}>
      <p className="m-0 mb-5 text-small text-surface-on-variant">Incident 1, part 2 of 3</p>
      <TextArea
        question
        label="What did they do or say?"
        help="Tell it in your own words, the way you’d tell a friend. Include how it affected you. You don’t need legal words."
        value={story}
        onChange={(event) => setStory(event.target.value)}
        tone={vague ? "problem" : "ok"}
        check={
          vague ? (
            <CheckCard title="A judge may find this too vague" why={VAGUE_WHY}>
              Write down exactly what they did or said. For example: the words of a threat, how they contacted you, or what they did to you.
            </CheckCard>
          ) : (
            <CheckOk>This says clearly what happened.</CheckOk>
          )
        }
      />
      <p className="m-0 mt-4 text-small text-surface-on-variant">
        Only write what really happened; you’ll sign this under oath. Before AI checks it, we take out names, addresses and phone numbers.
      </p>
      <ActionBar
        start={
          <ButtonLink to="/kit" variant="text">
            Back
          </ButtonLink>
        }
        end={<Button>Continue</Button>}
      />
    </FormLayout>
  );
}

function SplitSample() {
  return (
    <SplitLayout
      asideTone="dark"
      decorative
      aside={
        <div className="flex flex-1 flex-col items-center justify-center gap-10 p-10">
          <div className="flex h-60 w-64 items-start rounded-[2.75rem] bg-inverse-hover px-11 py-10 shadow-[inset_0_-14px_0_#11171A]">
            <span className="text-[4.75rem] font-extrabold leading-none tracking-tight">Esc</span>
          </div>
          <p className="m-0 max-w-[22em] text-center text-label text-inverse-on-variant">
            If a window is open, the first Esc closes it. Press Esc again to leave.
          </p>
        </div>
      }
    >
      <ScreenIntro
        size="display"
        progress={<StepProgress current={2} total={3} />}
        title="Press Esc to leave right away"
        lead="You’ll go straight to Google, and your answers are cleared from this tab. The Quick exit button is in the top corner of every screen too."
      />
      <ul className="m-0 mt-8 flex max-w-[35rem] list-none flex-col gap-5 p-0">
        <IconItem icon={<TabIcon size={22} />}>Your answers stay in this browser tab for up to 30 minutes, or until you press Quick exit. A copy with personal details removed goes to an automated review, which may keep it.</IconItem>
        <IconItem icon={<ShieldIcon size={22} />}>
          What you write about what happened is checked by AI. We take out names, addresses and phone numbers first, and the AI service
          may keep a copy.
        </IconItem>
        <IconItem icon={<ClockIcon size={22} />}>
          Your browser history will still show this site. If someone checks your device, use one you trust or a private window.
        </IconItem>
        <IconItem icon={<PersonIcon size={22} />}>
          You can talk with an advocate at any point. It’s free, and what you tell them stays private. <Link replace to="/help" className="font-bold">Find an advocate</Link>
        </IconItem>
      </ul>
      <ActionBar
        start={
          <ButtonLink to="/kit" variant="text">
            Skip intro
          </ButtonLink>
        }
        end={
          <>
            <ButtonLink to="/kit" variant="text">
              Back
            </ButtonLink>
            <ButtonLink to="/kit/form">Continue</ButtonLink>
          </>
        }
      />
    </SplitLayout>
  );
}

export default function KitPage() {
  const exit = useKitExit();
  return (
    <AppFrame onQuickExit={exit} helpTo="/help">
      <Routes>
        <Route index element={<Pieces />} />
        <Route path="form" element={<FormSample />} />
        <Route path="split" element={<SplitSample />} />
      </Routes>
    </AppFrame>
  );
}
