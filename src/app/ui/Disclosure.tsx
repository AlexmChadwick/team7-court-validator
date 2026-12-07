import { useId, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { Collapse } from "./Collapse";
import { ChevronIcon } from "./icons";

/** A text button that shows or hides a short explanation, such as "I'm not sure". */
export function Disclosure({
  label,
  children,
  className,
  defaultOpen = false,
  panelClassName,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  /** Replaces the default tinted panel, e.g. for a group of fields. */
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <div className={cn("flex flex-col items-start", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-12 items-center gap-2.5 rounded-pill pl-3.5 pr-[1.125rem] text-label font-bold text-primary-strong hover:bg-surface-hover"
      >
        <ChevronIcon size={20} className={cn("transition-transform duration-medium ease-standard", open && "rotate-90")} />
        {label}
      </button>
      {/* The gap under the button is inside the panel, so it opens and closes with it. */}
      <Collapse open={open} id={panelId} className="pt-2">
        <div className={panelClassName ?? "max-w-[34rem] rounded-card bg-surface-mid px-6 py-5 text-label leading-relaxed"}>{children}</div>
      </Collapse>
    </div>
  );
}
