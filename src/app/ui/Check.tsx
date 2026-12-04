import { useId, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { AlertIcon, ChevronIcon, DoneIcon } from "./icons";

/**
 * How a check looks depends on how much it matters, not on which rule raised it:
 *  - CheckCard: something a judge may deny the petition for. A red card under the field.
 *  - CheckNote: worth a second look. One quiet line under the field.
 *  - CheckOk: the answer reads clearly. Shown only where a CheckCard could appear, so the change is visible.
 * General notes never sit next to a field; they become help text or go to the Check and print screen.
 */

export interface CheckSource {
  /** Why the rule exists, in plain words. */
  explanation: ReactNode;
  /** The court's own words, quoted exactly. */
  quote?: string;
  /** Where the quote comes from, e.g. "Instructions for Petitions for Orders of Protection (PO-0102), page 7". */
  source?: string;
}

export function CheckCard({ title, children, why }: { title: string; children?: ReactNode; why?: CheckSource }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="flex flex-col gap-3 rounded-card bg-danger-container px-6 py-5 text-danger-on-container">
      <div className="flex items-start gap-3.5">
        <AlertIcon className="mt-px shrink-0" />
        <div className="flex flex-col gap-1.5">
          <p className="m-0 text-body font-bold">{title}</p>
          {children ? <div className="text-label leading-normal">{children}</div> : null}
        </div>
      </div>
      {why ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
            className="ml-6 inline-flex min-h-11 items-center gap-2 self-start rounded-pill px-3 text-small font-bold text-danger-strong hover:bg-danger-quote"
          >
            <ChevronIcon size={18} className={cn("transition-transform duration-150", open && "rotate-90")} />
            Why this matters
          </button>
          {/* Rendered only when open: Tailwind's display classes would override the hidden attribute. */}
          {open ? (
            <div id={panelId} className="motion-fade ml-[2.375rem] flex flex-col gap-2.5 text-small leading-relaxed">
              <div>{why.explanation}</div>
              {why.quote ? (
                <blockquote className="m-0 rounded-xl bg-danger-quote px-4 py-3">“{why.quote}”</blockquote>
              ) : null}
              {why.source ? <p className="m-0 text-caption text-danger-meta">{why.source}</p> : null}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export function CheckNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-2.5 text-label leading-normal text-primary-on-container">
      <AlertIcon tone="attention" size={22} className="mt-px shrink-0" />
      <span>
        <strong>{title}</strong>
        {children ? <> {children}</> : null}
      </span>
    </p>
  );
}

export function CheckOk({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 flex items-center gap-3 rounded-card bg-surface-hover px-[1.125rem] py-3.5 text-label text-primary-on-container">
      <DoneIcon className="shrink-0" />
      {children}
    </p>
  );
}
