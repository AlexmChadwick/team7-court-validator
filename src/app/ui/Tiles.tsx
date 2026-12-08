import { useId, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "./cn";
import { Collapse } from "./Collapse";
import { ArrowIcon } from "./icons";

/**
 * A large tile that takes you somewhere: the two ways in on Home and at the end of the intro.
 * The whole tile is the link. `action` shows a pill that looks like the button it is part of;
 * without it an arrow says the same thing.
 */
export function ChoiceTile({
  icon,
  title,
  description,
  action,
  size = "large",
  className,
  ...link
}: LinkProps & {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  action?: string;
  size?: "large" | "compact";
}) {
  return (
    <Link
      replace
      className={cn(
        "group flex flex-col justify-between rounded-panel bg-primary-container text-primary-on-container no-underline transition-colors duration-150 hover:bg-primary-container-hover hover:text-primary-on-container",
        size === "large" ? "min-h-[22.5rem] gap-10 p-8 sm:p-12" : "gap-[var(--space-m)] p-[clamp(1.5rem,3.5vh,2.5rem)]",
        className,
      )}
      {...link}
    >
      <span className="text-primary">{icon}</span>
      <span className="flex items-end justify-between gap-6">
        <span className="flex flex-col gap-2.5">
          <span className={size === "large" ? "text-title-lg" : "text-title"}>{title}</span>
          <span className={cn("max-w-[26em] text-primary-strong", size === "large" ? "text-body-lg sm:text-[1.25rem]" : "text-body")}>
            {description}
          </span>
          {action ? (
            <span className="mt-3 inline-flex min-h-14 items-center self-start rounded-pill bg-primary px-8 text-body font-bold text-primary-on group-hover:bg-primary-hover">
              {action}
            </span>
          ) : null}
        </span>
        {action ? null : <ArrowIcon size={40} className="shrink-0" />}
      </span>
    </Link>
  );
}

/**
 * A checkbox or radio as a full-width tile. When checked it can open more questions (`children`) right under
 * its label, so a follow-up stays next to the choice that asked for it.
 */
export function CheckTile({
  type = "checkbox",
  name,
  checked,
  onChange,
  label,
  description,
  children,
  className,
  compact = false,
}: {
  /** Shorter tiles, for a long list of short choices. */
  compact?: boolean;
  type?: "checkbox" | "radio";
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  /** Follow-up fields, shown only while the tile is checked. */
  children?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div
      className={cn(
        "rounded-card border-2 transition-colors duration-150",
        checked ? "border-primary bg-primary-container text-primary-on-container" : "border-transparent bg-surface-mid text-surface-on",
        className,
      )}
    >
      <label htmlFor={id} className={cn("flex cursor-pointer items-center gap-4 px-[1.375rem]", compact ? "min-h-[clamp(3rem,6.5vh,3.5rem)] py-2" : "min-h-[clamp(3.25rem,8vh,4.25rem)] py-2.5")}>
        <input
          id={id}
          type={type}
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={description ? descId : undefined}
          className="size-6 shrink-0 accent-primary"
        />
        <span className="flex flex-col gap-0.5">
          <span className={cn(compact ? "text-label" : "text-body", checked && "font-bold")}>{label}</span>
          {description ? (
            <span id={descId} className="text-small text-surface-on-variant">
              {description}
            </span>
          ) : null}
        </span>
      </label>
      {children ? (
        <Collapse open={checked} className="flex flex-col gap-4 px-[1.375rem] pb-5 pl-[3.75rem]">
          {children}
        </Collapse>
      ) : null}
    </div>
  );
}
