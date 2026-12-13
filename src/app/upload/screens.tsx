import { checkTitle } from "../../domain/wording";
import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { TRUTH_NOTE } from "../../domain/catalog";
import { focusForReader } from "../../lib/a11y";
import { FORM_SECTIONS, needsCheck } from "../../import/confirm";
import type { ReadField } from "../../import/fields";
import { HANDWRITING_READER_ON } from "../../import/handwritingFlag";
import {
  HANDWRITING_ACCEPT,
  HANDWRITING_CANCEL,
  HANDWRITING_DECLINE,
  HANDWRITING_PROMPT_BODY,
  HANDWRITING_PROMPT_TITLE,
} from "../../import/handwriting";
import { ANSWER_SECTION, checksForUpload, type PlacedCheck } from "../../form/placement";
import { usePageTitle } from "../../lib/a11y";
import { usePetition } from "../../state/store";
import { AiCheck } from "../fill/ai-check";
import { sectionLabel } from "../fill/flow";
import { PATHS } from "../paths";
import { Button, ButtonLink } from "../ui/Button";
import { cn } from "../ui/cn";
import { Disclosure } from "../ui/Disclosure";
import { ChoiceGroup, TextArea, TextField } from "../ui/Field";
import { AlertIcon, DoneIcon, DocumentCheckIcon, ShieldIcon, UploadIcon } from "../ui/icons";
import { ActionBar, IconItem, ScreenIntro, SplitLayout } from "../ui/Layouts";
import { CheckTile } from "../ui/Tiles";
import { UPLOAD_PATHS, useUpload, useUploadIfAny } from "./UploadFlow";

const ACCEPT = "application/pdf,.pdf,image/png,image/jpeg,.jpg,.jpeg";

function Spinner() {
  return (
    <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" focusable="false" className="motion-safe:animate-spin">
      <circle cx="24" cy="24" r="19" fill="none" stroke="#C3E9F5" strokeWidth="5" />
      <path d="M24 5a19 19 0 0 1 19 19" fill="none" stroke="#23667A" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Where a file goes: drop it, choose it, or take a photo. While a file is read, it shows how far along it is. */
function DropZone({ phone = false }: { phone?: boolean }) {
  const { busy, status, error, readFile, handwriting, acceptHandwriting, declineHandwriting, cancelHandwriting } = useUpload();
  const chooseRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const hintId = useId();
  const progress = /(\d+) of (\d+)/.exec(status);

  const onDrag = (event: DragEvent<HTMLDivElement>, kind: "enter" | "over" | "leave") => {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    if (busy) return;
    if (kind === "over") event.dataTransfer.dropEffect = "copy";
    if (kind === "enter") depth.current += 1;
    if (kind === "leave") depth.current = Math.max(0, depth.current - 1);
    setDragging(depth.current > 0);
  };

  let body: ReactNode;
  if (handwriting) {
    body = (
      <>
        <p className="m-0 text-title text-primary-on-container">{HANDWRITING_PROMPT_TITLE}</p>
        <p className="m-0 max-w-[30rem] text-body text-primary-strong">{HANDWRITING_PROMPT_BODY}</p>
        {busy ? (
          <>
            <Spinner />
            <p role="status" className="m-0 text-body">{status}</p>
            <Button variant="tonal" onClick={cancelHandwriting}>
              {HANDWRITING_CANCEL}
            </Button>
          </>
        ) : (
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => void acceptHandwriting()}>{HANDWRITING_ACCEPT}</Button>
            <Button variant="tonal" onClick={() => void declineHandwriting()}>
              {HANDWRITING_DECLINE}
            </Button>
          </div>
        )}
      </>
    );
  } else if (busy) {
    body = (
      <>
        <Spinner />
        <p className="m-0 text-title text-primary-on-container">Reading your petition</p>
        {progress ? (
          <progress className="h-2 w-full max-w-xs accent-primary" value={Number(progress[1])} max={Number(progress[2])} aria-label="Reading progress" />
        ) : null}
        <p role="status" aria-live="polite" className="m-0 text-body text-primary-strong">
          {status}
        </p>
      </>
    );
  } else {
    body = (
      <>
        <UploadIcon size={72} className="text-primary" />
        <p className="m-0 text-title text-primary-on-container">{phone ? "Choose your file" : dragging ? "Drop it to read it" : "Drop your file here"}</p>
        <p id={hintId} className="m-0 text-body text-primary-strong">
          PDF, JPG or PNG, up to 15 MB
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          <Button onClick={() => chooseRef.current?.click()} aria-describedby={hintId}>
            {error ? "Choose another file" : "Choose a file"}
          </Button>
          <Button variant="tonal" onClick={() => photoRef.current?.click()}>
            Take a photo
          </Button>
        </div>
      </>
    );
  }

  return (
    <div
      data-testid="drop-zone"
      data-state={busy ? "reading" : error ? "error" : dragging ? "dragging" : "idle"}
      onDragEnter={(event) => onDrag(event, "enter")}
      onDragOver={(event) => onDrag(event, "over")}
      onDragLeave={(event) => onDrag(event, "leave")}
      onDrop={(event) => {
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        if (!busy) void readFile(event.dataTransfer.files[0]);
      }}
      className="flex flex-1 rounded-panel bg-primary-panel p-4 sm:p-6"
    >
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-5 rounded-sheet border-[3px] border-dashed p-8 text-center transition-colors sm:p-10",
          dragging ? "border-primary bg-primary-container" : "border-[#6FA7B8]",
        )}
      >
        {body}
        {error && !busy ? (
          <p role="alert" className="m-0 flex max-w-md items-start gap-3 rounded-card bg-danger-container px-5 py-4 text-left text-label text-danger-on-container">
            <AlertIcon size={22} className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : null}
        <input
          ref={chooseRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            void readFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={photoRef}
          type="file"
          accept="image/png,image/jpeg"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            void readFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

export function ChooseFileScreen() {
  usePageTitle("Check a petition you filled out");
  return (
    <SplitLayout asideTone="plain" wideOnly aside={<DropZone />}>
      <ScreenIntro
        size="display"
        title="Upload the petition you filled out"
        lead="A PDF works best. You can also take a clear photo of a page, flat and in good light."
      />
      <ul className="m-0 mt-8 flex max-w-[34rem] list-none flex-col gap-5 p-0">
        <IconItem icon={<DocumentCheckIcon size={22} />}>
          We read your form in this browser. If we can’t read an answer clearly, we’ll show it to you and ask.
        </IconItem>
        <IconItem icon={<ShieldIcon size={22} />}>
          {HANDWRITING_READER_ON
            ? "If your form is handwritten, you can choose to have AI read the pictures of its pages, with any names and addresses on them. Otherwise only what you wrote about what happened is checked by AI, after names, addresses and phone numbers are taken out."
            : "Only what you wrote about what happened is checked by AI, after names, addresses and phone numbers are taken out."}
        </IconItem>
      </ul>
      <p className="m-0 mt-6 text-small text-surface-on-variant">
        Want to try it first?{" "}
        <a href="/samples/sample-petition-casey.pdf" download data-testid="sample-download" className="font-bold">
          Download a sample petition with made-up details
        </a>
      </p>
      {/* On a phone the drop zone sits here, before Back. From 1024px it fills the right half instead. */}
      <div className="mt-8 flex min-h-[22rem] lg:hidden">
        <DropZone phone />
      </div>
      <ActionBar
        start={
          <ButtonLink to={PATHS.home} variant="text">
            Back
          </ButtonLink>
        }
        end={
          <ButtonLink to={PATHS.fill} variant="text">
            Fill it out here instead
          </ButtonLink>
        }
      />
    </SplitLayout>
  );
}

/** The answers the person would recognize, in their words. Others use the reader's own label. */
const FIELD_WORDS: Record<string, string> = {
  PetitionerName: "your name",
  RespondentName: "their name",
  RespondentAge: "their age",
  County: "the county",
  CourtName: "the court’s name",
  Knowledge: "how you know the facts",
  PublicAddressComfort: "whether the mailing address is one you’re comfortable sharing",
  CorrectLegalName: "whether their name is their correct legal name",
};

export function wordsFor(field: Pick<ReadField, "name" | "label">): string {
  const incident = /^Inc(\d)(Date|Time|Place|What|People|Presence|Affidavit)$/.exec(field.name);
  if (incident) {
    const part = { Date: "the date", Time: "the time", Place: "the place", What: "what happened", People: "who was there", Presence: "whether you saw it", Affidavit: "the sworn statement box" }[
      incident[2] as "Date"
    ];
    const joiner = incident[2] === "What" ? "in" : "for";
    return `${part} ${joiner} incident ${incident[1]}`;
  }
  return FIELD_WORDS[field.name] ?? field.label;
}

type FieldKind = { kind: "box" } | { kind: "choice"; options: [string, string][] } | { kind: "long" } | { kind: "text" };

const YES_NO_UNSURE: [string, string][] = [
  ["yes", "Yes"],
  ["no", "No"],
  ["unsure", "Not sure"],
];

export function kindOf(name: string): FieldKind {
  if (/^(Ground|Act|Relief|Venue)/.test(name) || /^Rel(?!ationshipDetail)/.test(name) || /^Inc\dAffidavit$/.test(name)) return { kind: "box" };
  if (["CorrectLegalName", "IndefiniteReady", "Po0104"].includes(name)) return { kind: "box" };
  if (["PublicAddressComfort", "OtherCase", "SameSchool"].includes(name)) return { kind: "choice", options: YES_NO_UNSURE };
  if (name === "Knowledge")
    return {
      kind: "choice",
      options: [
        ["personal", "I know them myself"],
        ["information-belief", "I was told, and I believe them"],
        ["both", "Some of each"],
      ],
    };
  if (/^Inc\dPresence$/.test(name))
    return {
      kind: "choice",
      options: [
        ["i-was-there", "I was there"],
        ["someone-else", "Someone else saw it or told me"],
        ["unsure", "Not sure"],
      ],
    };
  if (/What$|Note$|^Detail/.test(name)) return { kind: "long" };
  return { kind: "text" };
}

/** One read answer as the right kind of control. */
function FieldInput({ field, label, question = false }: { field: ReadField; label: string; question?: boolean }) {
  const { setValue } = useUpload();
  const kind = kindOf(field.name);
  const value = field.value === "(blank)" ? "" : field.value;
  if (kind.kind === "box" || kind.kind === "choice") {
    const options = kind.kind === "box" ? ([["yes", "Checked"], ["no", "Not checked"]] as [string, string][]) : kind.options;
    return (
      <ChoiceGroup legend={label} question={question} columns="row">
        {options.map(([id, text]) => (
          <CheckTile
            key={id}
            type="radio"
            name={`read-${field.name}`}
            label={text}
            checked={value.toLowerCase() === id || (kind.kind === "box" && id === "no" && value !== "" && value.toLowerCase() !== "yes")}
            onChange={() => setValue(field.name, id)}
          />
        ))}
      </ChoiceGroup>
    );
  }
  if (kind.kind === "long") {
    return <TextArea label={label} question={question} value={value} onChange={(event) => setValue(field.name, event.target.value)} />;
  }
  return <TextField label={label} question={question} value={value} onChange={(event) => setValue(field.name, event.target.value)} />;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The page the answer is on, with the answer outlined. From 1024px it takes the place the drop zone had on the screen
 * before: the right side, from below the header to the bottom of the window. It stays there while the question
 * scrolls, with the whole page and its caption inside it. The sums: --header-h is the header's height plus 1rem, and
 * the row adds 0.5rem above and 2rem below, so the panel's top and height match the drop zone's exactly.
 */
function PagePicture({ pages, field }: { pages: string[]; field?: ReadField }) {
  const box = field?.box && field.source !== "missing" ? field.box : undefined;
  const index = Math.min(Math.max(box?.page ?? 0, 0), Math.max(pages.length - 1, 0));
  const src = pages[index];
  return (
    <figure className="m-0 flex min-h-[26rem] min-w-0 flex-col items-center justify-center gap-5 rounded-panel bg-surface-high p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-h,6.5rem)-0.5rem)] lg:h-[calc(100dvh-var(--header-h,6.5rem)-1.5rem)] lg:min-h-[22.5rem] lg:overflow-hidden">
      {src ? (
        // The width follows the page's shape (--page-ratio, width over height) so the page and its caption fit the
        // panel's height on a wide screen. Letter paper until the picture loads.
        <div className="relative w-full max-w-[27.5rem] overflow-hidden rounded-xl bg-white shadow-[0_20px_40px_rgba(14,63,76,0.16)] [--page-ratio:0.7727] lg:max-w-[min(27.5rem,calc((100dvh-var(--header-h,6.5rem)-10rem)*var(--page-ratio)))]">
          <img
            src={src}
            alt={`Page ${index + 1} of your petition${box ? ", with this answer outlined" : ""}`}
            className="block h-auto w-full"
            onLoad={(event) => {
              // Set with the DOM style API: the site's CSP blocks inline style attributes.
              const image = event.currentTarget;
              if (image.naturalWidth > 0 && image.naturalHeight > 0)
                image.parentElement?.style.setProperty("--page-ratio", String(image.naturalWidth / image.naturalHeight));
            }}
          />
          {box ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-md border-[3px] border-primary bg-primary-container/40"
              ref={(node) => {
                // Placed with the DOM style API: the site's CSP blocks inline style attributes.
                if (!node) return;
                node.style.left = `${box.x * 100}%`;
                node.style.top = `${box.y * 100}%`;
                node.style.width = `${box.w * 100}%`;
                node.style.height = `${box.h * 100}%`;
              }}
            />
          ) : null}
        </div>
      ) : null}
      <figcaption className="text-small text-surface-on-variant">
        {pages.length > 0 ? `Page ${index + 1} of ${pages.length}` : "No picture of the page"}
        {field && !box ? ". We couldn’t find where this is on the page." : ""}
      </figcaption>
    </figure>
  );
}

/**
 * The question, then the page picture. On a phone the picture comes first on screen, above the question. From 1024px
 * the picture fills the right column, matching SplitLayout's aside, so it lands where the drop zone was.
 */
function ConfirmLayout({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col gap-6 px-4 pb-6 pt-2 sm:px-10 sm:pb-8 lg:flex-row">
      {children}
      <div className="order-first flex min-w-0 flex-col lg:order-none lg:flex-[1_1_26rem]">
        {picture}
      </div>
    </div>
  );
}

export function ConfirmScreen() {
  usePageTitle("Check what we read");
  const { read, readings, flagged, position, setPosition, confirm, checkPetition, chooseAnother, go } = useUpload();
  const original = read?.result.report.readings ?? [];
  const done = position >= flagged.length;
  const name = flagged[Math.min(position, flagged.length - 1)];
  const field = readings.find((item) => item.name === name);
  const before = original.find((item) => item.name === name);
  const read_ = read!;
  const readCount = read_.result.report.readCount;
  const empty = before ? before.value.trim() === "" || before.value === "(blank)" : false;
  const edited = field && before ? field.value !== before.value : false;
  const words = field ? wordsFor(field) : "";
  // A file that doesn't look like PO-0100 gets one question first, before any answer is checked.
  const [goOn, setGoOn] = useState(read_.result.report.recognized);
  const panel = useRef<HTMLElement>(null);
  const shown = useRef<string | null>(null);
  // Each new question, the done state and the first "not your petition" question move focus to their heading, so a
  // screen reader reads the new question instead of staying on the button that was pressed.
  const step = !goOn ? "unrecognized" : done ? "done" : `item-${position}`;
  useEffect(() => {
    if (shown.current === null) {
      shown.current = step;
      return;
    }
    if (shown.current === step) return;
    shown.current = step;
    const heading = panel.current?.querySelector<HTMLElement>("h1");
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    focusForReader(heading);
  }, [step]);

  if (!goOn) {
    return (
      <ConfirmLayout picture={<PagePicture pages={read_.pages} />}>
        <section ref={panel} className="flex min-w-0 flex-1 flex-col lg:flex-[1_1_32rem] px-2 pt-4 sm:px-6 sm:pt-6">
          <AlertIcon size={56} className="mb-7" />
          <ScreenIntro
            title="This may not be your petition"
            lead="We couldn’t find form PO-0100 in this file, or the copy is too hard to read. Check that you chose the right file."
          />
          <ActionBar
            start={
              <Button variant="text" onClick={() => setGoOn(true)}>
                Check it anyway
              </Button>
            }
            end={<Button onClick={chooseAnother}>Choose another file</Button>}
          />
        </section>
      </ConfirmLayout>
    );
  }

  return (
    <ConfirmLayout picture={<PagePicture pages={read_.pages} field={done ? undefined : field} />}>
      <section ref={panel} className="flex min-w-0 flex-1 flex-col lg:flex-[1_1_32rem] px-2 pt-4 sm:px-6 sm:pt-6">
        {done ? (
          <>
            <DoneIcon size={64} />
            <h1 className="m-0 mt-7 text-headline">{flagged.length > 0 ? "That’s everything we weren’t sure about" : "We read your petition clearly"}</h1>
            <p className="m-0 mt-4 max-w-measure text-body-lg text-surface-on-variant">
              {`We read ${readCount} ${readCount === 1 ? "answer" : "answers"}. Next, we’ll check your petition against the court’s instructions.`}
            </p>
            {read_.notice ? <p className="m-0 mt-4 max-w-measure rounded-card bg-surface-mid px-5 py-4 text-label">{read_.notice}</p> : null}
            {read_.result.report.recognized ? null : (
              <p role="status" className="m-0 mt-4 max-w-measure rounded-card bg-danger-container px-5 py-4 text-label text-danger-on-container">
                This may not be form PO-0100, or the copy is hard to read. Check that you chose your petition.
              </p>
            )}
            <ActionBar
              start={
                <>
                  <Button variant="text" onClick={() => go(UPLOAD_PATHS.all)}>
                    Look over all the answers
                  </Button>
                  <Button variant="text" onClick={chooseAnother}>
                    Choose another file
                  </Button>
                </>
              }
              end={<Button onClick={checkPetition}>Check my petition</Button>}
            />
          </>
        ) : field ? (
          <>
            <div className="mb-7 flex items-center gap-4">
              <div className="flex gap-1.5" aria-hidden="true">
                {flagged.map((item, index) => (
                  <span key={item} className={cn("h-1.5 w-10 rounded-pill", index <= position ? "bg-primary" : "bg-line-soft")} />
                ))}
              </div>
              <p className="m-0 text-small text-surface-on-variant">
                {position + 1} of {flagged.length} to check
              </p>
            </div>
            <ScreenIntro
              title={
                kindOf(field.name).kind === "box"
                  ? "Is this box checked on your form?"
                  : empty
                    ? `We couldn’t find ${words}`
                    : `Did we read ${words} right?`
              }
              lead={
                kindOf(field.name).kind !== "text" && kindOf(field.name).kind !== "long"
                  ? empty
                    ? "We couldn’t tell from the file. Choose what your form says."
                    : "It was hard to read. Choose what your form says."
                  : empty
                    ? "Type it the way it’s written on your form. If it’s blank there, leave it blank."
                    : "It was hard to read. Compare it with your form."
              }
            />
            <div className="mt-8 max-w-[33rem]">
              <FieldInput field={field} label={capitalize(kindOf(field.name).kind === "box" ? field.label : words)} />
            </div>
            <ActionBar
              start={
                <Button variant="text" onClick={() => (position > 0 ? setPosition(position - 1) : chooseAnother())}>
                  {position > 0 ? "Back" : "Choose another file"}
                </Button>
              }
              end={
                <>
                  <Button variant="text" onClick={() => setPosition(position + 1)}>
                    Skip for now
                  </Button>
                  <Button
                    onClick={() => {
                      confirm(field.name);
                      setPosition(position + 1);
                    }}
                  >
                    {edited || empty ? "Save and continue" : "Yes, that’s right"}
                  </Button>
                </>
              }
            />
          </>
        ) : null}
      </section>
    </ConfirmLayout>
  );
}

export function AllAnswersScreen() {
  usePageTitle("All the answers we read");
  const { readings, read, checkPetition, go, confirmed } = useUpload();
  const original = read?.result.report.readings ?? [];
  // An answer the person already confirmed is no longer hard to read.
  const unsure = (field: ReadField) => !confirmed.has(field.name) && needsCheck(original.find((item) => item.name === field.name) ?? field);
  const byName = new Map(readings.map((field) => [field.name, field]));
  return (
    <div className="flex flex-1 justify-center px-4 pb-16 pt-4 sm:px-10 sm:pt-8">
      <div className="flex w-full max-w-[47.5rem] flex-col">
        <h1 className="m-0 text-headline">All the answers we read</h1>
        <p className="m-0 mt-4 max-w-measure text-body-lg text-surface-on-variant">
          Compare them with your form and fix anything we got wrong. What you change here is only used for the check.
        </p>
        <div className="mt-10 flex flex-col gap-4">
          {FORM_SECTIONS.map((section) => {
            const fields = section.names.map((name) => byName.get(name)).filter((field): field is ReadField => Boolean(field));
            if (fields.length === 0) return null;
            const hard = fields.filter(unsure).length;
            return (
              <Disclosure
                key={section.id}
                label={hard > 0 ? `${section.title}, ${hard} hard to read` : section.title}
                defaultOpen={hard > 0}
                panelClassName="flex w-full flex-col gap-6 px-1 pb-6 pt-2"
              >
                {fields.map((field) => {
                  const flagged = unsure(field);
                  return (
                    <div key={field.name} className={cn(flagged && "rounded-card bg-surface-mid p-4")}>
                      {flagged ? <p className="m-0 mb-2 text-caption font-bold text-primary-strong">Hard to read or missing</p> : null}
                      <FieldInput field={field} label={capitalize(wordsFor(field))} />
                    </div>
                  );
                })}
              </Disclosure>
            );
          })}
        </div>
        <ActionBar
          start={
            <Button variant="text" onClick={() => go(UPLOAD_PATHS.confirm)}>
              Back
            </Button>
          }
          end={<Button onClick={checkPetition}>Check my petition</Button>}
        />
      </div>
    </div>
  );
}

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** What to change, without the reminder about the truth that every check carries; it is said once instead. */
function howToFix(text: string): string {
  return text.replace(TRUTH_NOTE, "").trim();
}

function ResultItem({ check, where }: { check: PlacedCheck; where: string }) {
  const card = check.display === "card";
  return (
    <li className={cn("flex items-start gap-4 rounded-card px-6 py-5", card ? "bg-danger-container text-danger-on-container" : "bg-surface-mid")}>
      <AlertIcon tone={card ? "problem" : "attention"} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1.5">
        {where ? <p className={cn("m-0 text-caption", card ? "text-danger-meta" : "text-surface-on-variant")}>{where}</p> : null}
        <p className="m-0 text-body font-bold">{checkTitle(check.flag, "upload")}</p>
        <p className="m-0 text-label">{check.flag.plainLanguage}</p>
        <p className={cn("m-0 text-label", card ? "text-danger-meta" : "text-surface-on-variant")}>
          <strong>To fix it:</strong> {howToFix(check.flag.whatYouCanAdd)}
        </p>
      </div>
    </li>
  );
}

/** "a", "a or b", "a, b or c". */
function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}`;
}

export function UploadResultsScreen() {
  usePageTitle("Your petition’s checks");
  const { petition, extras } = usePetition();
  const navigate = useNavigate();
  const upload = useUploadIfAny();
  const checks = useMemo(() => checksForUpload(petition), [petition]);
  const toFix = checks.filter((check) => check.display !== "review").sort((a, b) => (a.display === b.display ? 0 : a.display === "card" ? -1 : 1));
  // A file that isn't PO-0100, or a petition whose main answers are all blank, never shows "Nothing to fix".
  const notRecognized = upload?.read ? !upload.read.result.report.recognized : false;
  const blankCore = [
    petition.petitionerName.trim() ? "" : "your name",
    petition.respondentName.trim() ? "" : "the other person’s name",
    petition.county.trim() ? "" : "the county",
    petition.incidents.every((incident) => !incident.description.trim()) ? "what happened" : "",
  ].filter(Boolean);
  const unreadable = toFix.length === 0 && (notRecognized || blankCore.length > 0);
  const notes = checks.filter((check) => check.display === "review");
  const count = (n: number) => `${NUMBER_WORDS[n] ?? n} ${n === 1 ? "thing" : "things"}`;
  const whereOf = (check: PlacedCheck) => {
    if (!check.answer) return "";
    // The upload flow has no "Check and print" section; the signature is part of the person's own form.
    const section = check.answer === "signName" ? "Signature" : sectionLabel(ANSWER_SECTION[check.answer]);
    const number = check.incidentId ? petition.incidents.findIndex((incident) => incident.id === check.incidentId) + 1 : 0;
    return number > 0 ? `${section}, incident ${number}` : section;
  };

  return (
    <div className="flex flex-1 justify-center px-4 pb-16 pt-4 sm:px-10 sm:pt-8">
      <div className="flex w-full max-w-[47.5rem] flex-col">
        <h1 className="m-0 text-headline">
          {unreadable
            ? "We couldn’t read enough of your petition to check it"
            : toFix.length === 0
              ? "Nothing to fix in your petition"
              : `${count(toFix.length)} to look at in your petition`}
        </h1>
        <p className="m-0 mt-4 max-w-measure text-body-lg text-surface-on-variant">
          {unreadable
            ? `${notRecognized ? "This file may not be form PO-0100, or the copy is too hard to read. " : ""}${
                blankCore.length > 0 ? `We couldn’t find ${listWords(blankCore)}. ` : ""
              }Check these on your form, or fill out your petition here.`
            : toFix.length === 0
              ? "That doesn’t promise the judge will grant it. Read it through once more before you file."
              : "Change these on your form before you file it. Or fix them here and download a new copy."}
        </p>
        <div className="mt-8 flex flex-col gap-7">
          {toFix.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {toFix.map((check) => (
                <ResultItem key={check.flag.id} check={check} where={whereOf(check)} />
              ))}
            </ul>
          ) : unreadable ? null : (
            <p className="m-0 flex items-center gap-3 text-body text-primary-on-container">
              <DoneIcon /> Every answer we checked is filled out.
            </p>
          )}
          <p className="m-0 text-small text-surface-on-variant">{TRUTH_NOTE}</p>
          <AiCheck petition={petition} extras={extras} flags={checks.map((check) => check.flag)} />
          {notes.length > 0 ? (
            <Disclosure label={`${count(notes.length)} to know before you file`}>
              <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {notes.map(({ flag }) => (
                  <li key={flag.id} className="flex flex-col gap-1">
                    <p className="m-0 font-bold">{checkTitle(flag, "upload")}</p>
                    <p className="m-0">{flag.plainLanguage}</p>
                  </li>
                ))}
              </ul>
            </Disclosure>
          ) : null}
        </div>
        <ActionBar
          start={
            <>
              <ButtonLink to={UPLOAD_PATHS.choose} variant="text">
                Check another file
              </ButtonLink>
              <ButtonLink to="/results" variant="text">
                Print or share with an advocate
              </ButtonLink>
            </>
          }
          end={
            toFix.length > 0 ? (
              <Button variant="tonal" onClick={() => navigate("/fill/check", { replace: true })}>
                Fix them here
              </Button>
            ) : null
          }
        />
      </div>
    </div>
  );
}
