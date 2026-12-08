import { useEffect, useRef, useState } from "react";
import { cn } from "./cn";
import { Collapse } from "./Collapse";
import { AlertIcon, ChevronIcon, CloseIcon, CurrentIcon, DoneIcon, ListIcon, TodoIcon } from "./icons";

/**
 * Where the person is in the petition, and a way to any step.
 *
 * Sections are listed in order. The section the person is in opens to show its steps; the others stay folded with
 * a short status ("Done", "1 to fix", "6 steps") and open when clicked, so a step in another section is two clicks
 * away. Steps that come in sets, such as the three parts of each incident, fold under their set's name.
 *
 * From 1024px up this is a sidebar. Narrower, a bar names the section, shows one segment per step in it, and opens
 * the same list in a bottom sheet.
 */

export type StepStatus = "done" | "fix" | "current" | "todo";

export interface NavStep {
  key: string;
  label: string;
  status: StepStatus;
  onSelect: () => void;
}

/** Steps that belong together, such as the parts of one incident. */
export interface NavGroup {
  key: string;
  label: string;
  /** "current" when one of its steps is the current one. */
  status: StepStatus;
  /** Shown when folded, such as "1 of 3 done". */
  note: string;
  parts: NavStep[];
}

export type NavEntry = NavStep | NavGroup;

export interface NavSection {
  id: string;
  label: string;
  status: StepStatus;
  /** Shown beside its name, such as "Step 3 of 6", "Done" or "1 to fix". */
  meta: string;
  entries: NavEntry[];
}

function isGroup(entry: NavEntry): entry is NavGroup {
  return "parts" in entry;
}

/** Every step of a section in order, sets opened out. */
export function stepsOf(section: NavSection): NavStep[] {
  return section.entries.flatMap((entry) => (isGroup(entry) ? entry.parts : [entry]));
}

/** Status in words, for screen readers. The current step says so through aria-current instead. */
const STATUS_WORDS: Record<StepStatus, string> = { done: "(done)", fix: "(needs a look)", current: "", todo: "(not started)" };

function StatusIcon({ status, size }: { status: StepStatus; size: number }) {
  if (status === "done") return <DoneIcon size={size} className="shrink-0" />;
  if (status === "fix") return <AlertIcon tone="soft" size={size} className="shrink-0" />;
  if (status === "current") return <CurrentIcon size={size} className="shrink-0" />;
  return <TodoIcon size={size} className="shrink-0" />;
}

const ROW = "flex w-full items-center gap-3 rounded-pill border-0 text-left transition-colors duration-short ease-standard";

function StepButton({ step, depth, onPicked }: { step: NavStep; depth: 0 | 1; onPicked?: () => void }) {
  const current = step.status === "current";
  return (
    <button
      type="button"
      aria-current={current ? "step" : undefined}
      onClick={() => {
        onPicked?.();
        step.onSelect();
      }}
      className={cn(
        ROW,
        depth ? "min-h-10 px-3.5 py-1.5 text-small" : "min-h-11 px-3.5 py-1.5 text-label",
        current
          ? "bg-primary-container font-bold text-primary-on-container"
          : cn("bg-transparent hover:bg-surface-hover", step.status === "todo" ? "text-surface-on-variant" : "text-surface-on"),
      )}
    >
      <StatusIcon status={step.status} size={depth ? 16 : 18} />
      <span>{step.label}</span>
      {STATUS_WORDS[step.status] ? <span className="sr-only">{STATUS_WORDS[step.status]}</span> : null}
    </button>
  );
}

function GroupEntry({ group, onPicked }: { group: NavGroup; onPicked?: () => void }) {
  const holdsCurrent = group.status === "current";
  const [open, setOpen] = useState(holdsCurrent);
  useEffect(() => {
    if (holdsCurrent) setOpen(true);
  }, [holdsCurrent]);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(ROW, "min-h-11 bg-transparent px-3.5 py-1.5 text-label text-surface-on hover:bg-surface-hover", holdsCurrent && "font-bold")}
      >
        <StatusIcon status={group.status} size={18} />
        <span className="flex-1">{group.label}</span>
        {!holdsCurrent && group.note ? <span className="whitespace-nowrap text-[0.8125rem] font-normal text-surface-on-variant">{group.note}</span> : null}
        <ChevronIcon size={18} className={cn("shrink-0 text-surface-on-variant transition-transform duration-medium ease-standard", open && "rotate-90")} />
      </button>
      <Collapse open={open}>
        <ol className="m-0 mb-1.5 ml-[1.375rem] mt-0.5 flex list-none flex-col gap-0.5 border-0 border-l-2 border-solid border-[#D5DEE1] p-0 pl-2.5">
          {group.parts.map((part) => (
            <li key={part.key}>
              <StepButton step={part} depth={1} onPicked={onPicked} />
            </li>
          ))}
        </ol>
      </Collapse>
    </>
  );
}

function SectionList({ sections, onPicked }: { sections: NavSection[]; onPicked?: () => void }) {
  const currentId = sections.find((section) => section.status === "current")?.id ?? "";
  const [openId, setOpenId] = useState(currentId);
  // Moving to another section opens it and folds the one left behind.
  useEffect(() => setOpenId(currentId), [currentId]);
  return (
    <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
      {sections.map((section) => {
        const open = openId === section.id;
        const current = section.status === "current";
        return (
          <li key={section.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? "" : section.id)}
              className={cn(ROW, "min-h-[3.25rem] bg-transparent px-4 text-label text-surface-on hover:bg-surface-hover", current && "font-bold")}
            >
              <StatusIcon status={section.status} size={22} />
              <span className="flex-1">{section.label}</span>
              <span className={cn("whitespace-nowrap text-[0.875rem]", section.status === "fix" ? "font-bold text-danger-strong" : "font-normal text-surface-on-variant")}>
                {section.meta}
              </span>
              <ChevronIcon size={18} className={cn("shrink-0 text-surface-on-variant transition-transform duration-medium ease-standard", open && "rotate-90")} />
            </button>
            <Collapse open={open}>
              <ol className="m-0 mb-2.5 ml-[1.625rem] mt-0.5 flex list-none flex-col gap-0.5 border-0 border-l-2 border-solid border-[#D5DEE1] p-0 pl-3">
                {section.entries.map((entry) => (
                  <li key={entry.key}>
                    {isGroup(entry) ? <GroupEntry group={entry} onPicked={onPicked} /> : <StepButton step={entry} depth={0} onPicked={onPicked} />}
                  </li>
                ))}
              </ol>
            </Collapse>
          </li>
        );
      })}
    </ol>
  );
}

/** How each step's segment is filled. A step that is reached fills from the left, so moving on reads as progress. */
const SEGMENT_FILL: Record<StepStatus, string> = {
  done: "scale-x-100 bg-primary",
  current: "scale-x-100 bg-primary",
  fix: "scale-x-100 bg-danger",
  todo: "scale-x-0 bg-primary",
};

function Segment({ status }: { status: StepStatus }) {
  return (
    <span
      className={cn(
        "relative h-1.5 flex-1 rounded-pill bg-line-soft outline-2 outline-offset-2 [outline-style:solid] transition-[outline-color] duration-long ease-standard",
        status === "current" ? "outline-primary" : "outline-transparent",
      )}
    >
      <span
        className={cn(
          "absolute inset-0 origin-left rounded-pill transition-[transform,background-color] duration-long ease-standard",
          SEGMENT_FILL[status],
        )}
      />
    </span>
  );
}

export function SectionNav({ sections, className }: { sections: NavSection[]; className?: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const index = Math.max(0, sections.findIndex((section) => section.status === "current"));
  const current = sections[index];
  const close = () => sheet.current?.close();
  // Picking a step moves to another screen, which has its own motion; the sheet just gets out of the way.
  const closeAtOnce = () => {
    sheet.current?.setAttribute("data-instant", "");
    close();
  };
  const open = () => {
    sheet.current?.removeAttribute("data-instant");
    sheet.current?.showModal();
  };

  return (
    <>
      {/* contain:size: the list never makes the screen taller. It takes the height the question beside it needs (all
          of the window in the fixed frame) and scrolls inside that when a section is opened out. */}
      <div className="hidden w-[20rem] shrink-0 lg:flex lg:min-h-0 lg:flex-col lg:[contain:size]">
        <nav
          aria-label="Your petition"
          className={cn("fill-nav min-h-0 overflow-y-auto rounded-sheet bg-surface-low px-2.5 py-[clamp(0.75rem,2.2vh,1.25rem)]", className)}
        >
          <p className="m-0 mb-2.5 ml-[1.125rem] text-caption text-surface-on-variant">Your petition</p>
          <SectionList sections={sections} />
        </nav>
      </div>

      <div className="lg:hidden">
        <button
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          className="fill-bar flex w-full flex-col gap-2.5 rounded-sheet bg-surface-low px-5 pb-3.5 pt-3 text-left hover:bg-surface-mid"
        >
          <span className="flex w-full items-center gap-3">
            <ListIcon size={22} className="shrink-0 text-primary" />
            <span className="flex flex-1 flex-col">
              <span className="text-caption text-surface-on-variant">
                Section {index + 1} of {sections.length}
              </span>
              <span className="text-label font-bold">{current?.label}</span>
            </span>
            <span className="text-small font-bold text-primary-strong">All steps</span>
          </span>
          {current ? (
            <span aria-hidden="true" className="flex w-full gap-1.5">
              {stepsOf(current).map((step) => (
                <Segment key={step.key} status={step.status} />
              ))}
            </span>
          ) : null}
        </button>
        <dialog
          ref={sheet}
          aria-label="Your petition"
          className="sheet"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="flex flex-col gap-2 px-2 pb-8 pt-3.5">
            <div className="flex items-center justify-between pl-[1.125rem] pr-1.5">
              <p className="m-0 text-body font-bold">Your petition</p>
              <button type="button" onClick={close} className="inline-flex size-12 items-center justify-center rounded-pill hover:bg-surface-hover">
                <CloseIcon size={22} />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <SectionList sections={sections} onPicked={closeAtOnce} />
          </div>
        </dialog>
      </div>
    </>
  );
}
