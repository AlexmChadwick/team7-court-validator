import { useRef } from "react";
import { Link } from "react-router-dom";
import { cn } from "./cn";
import { AlertIcon, CloseIcon, CurrentIcon, DoneIcon, ListIcon, TodoIcon } from "./icons";

export type SectionStatus = "done" | "fix" | "current" | "todo";

export interface SectionItem {
  id: string;
  label: string;
  to: string;
  status: SectionStatus;
  /** Under the current section's name, e.g. "Incident 1 of 2". */
  detail?: string;
  /** How many answers in this section need a look. Shown when status is "fix". */
  fixCount?: number;
}

function fixText(count = 1) {
  return `${count} to fix`;
}

function SectionList({
  items,
  onPick,
  onNavigate,
}: {
  items: SectionItem[];
  onPick?: () => void;
  onNavigate?: (item: SectionItem) => void;
}) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((item) => {
        const current = item.status === "current";
        return (
          <li key={item.id}>
            <Link
              replace
              to={item.to}
              onClick={(event) => {
                onPick?.();
                if (!onNavigate) return;
                event.preventDefault();
                onNavigate(item);
              }}
              aria-current={current ? "step" : undefined}
              className={cn(
                "relative flex min-h-[3.25rem] items-center gap-3.5 rounded-[1.625rem] px-4 text-label no-underline",
                current
                  ? "min-h-16 bg-primary-container py-1.5 text-primary-on-container hover:text-primary-on-container"
                  : "text-surface-on hover:bg-surface-hover hover:text-surface-on",
                item.status === "todo" && "text-surface-on-variant",
              )}
            >
              {item.status === "done" ? <DoneIcon className="shrink-0" /> : null}
              {item.status === "fix" ? <AlertIcon tone="soft" size={22} className="shrink-0" /> : null}
              {item.status === "current" ? <CurrentIcon className="shrink-0" /> : null}
              {item.status === "todo" ? <TodoIcon className="shrink-0" /> : null}
              <span className="flex flex-1 flex-col gap-0.5">
                <span className={current ? "font-bold" : undefined}>{item.label}</span>
                {current && item.detail ? <span className="text-caption text-primary-strong">{item.detail}</span> : null}
              </span>
              {item.status === "fix" ? (
                <span className="text-[0.875rem] font-bold text-danger-strong">{fixText(item.fixCount)}</span>
              ) : null}
              {item.status === "done" ? <span className="sr-only">(done)</span> : null}
              {item.status === "todo" ? <span className="sr-only">(not started)</span> : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The petition's sections. A sidebar from 1024px up; below that, a slim bar naming the current section that
 * opens the same list in a bottom sheet.
 */
export function SectionNav({
  items,
  className,
  onNavigate,
}: {
  items: SectionItem[];
  className?: string;
  /** Moves to a section in place of following the link, e.g. to add the history entry the flow keeps. */
  onNavigate?: (item: SectionItem) => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const index = Math.max(0, items.findIndex((item) => item.status === "current"));
  const current = items[index];
  const close = () => sheet.current?.close();

  return (
    <>
      <nav
        aria-label="Your petition"
        className={cn("hidden w-[19rem] shrink-0 self-start rounded-sheet bg-surface-low px-3 py-6 lg:block", className)}
      >
        <p className="m-0 mb-3 ml-4 text-caption text-surface-on-variant">Your petition</p>
        <SectionList items={items} onNavigate={onNavigate} />
      </nav>

      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => sheet.current?.showModal()}
          aria-haspopup="dialog"
          className="flex min-h-14 w-full items-center gap-3 rounded-sheet bg-surface-low px-5 text-left hover:bg-surface-mid"
        >
          <ListIcon size={22} className="shrink-0 text-primary" />
          <span className="flex flex-1 flex-col">
            <span className="text-caption text-surface-on-variant">
              Section {index + 1} of {items.length}
            </span>
            <span className="text-label font-bold">{current?.label}</span>
          </span>
          <span className="text-small font-bold text-primary-strong">All sections</span>
        </button>
        <dialog
          ref={sheet}
          aria-label="Your petition"
          className="sheet"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="flex flex-col gap-2 px-4 pb-8 pt-4">
            <div className="flex items-center justify-between pl-4">
              <p className="m-0 text-body font-bold">Your petition</p>
              <button
                type="button"
                onClick={close}
                className="inline-flex size-12 items-center justify-center rounded-pill hover:bg-surface-hover"
              >
                <CloseIcon size={22} />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <SectionList items={items} onPick={close} onNavigate={onNavigate} />
          </div>
        </dialog>
      </div>
    </>
  );
}
