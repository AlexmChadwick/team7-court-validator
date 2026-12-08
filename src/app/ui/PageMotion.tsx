import { ViewTransition, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * A screen that animates when it is replaced by another (styles in src/app/app.css). Give it a `key` that changes
 * with the screen: the old one leaves and the new one arrives, each from where it is, which keeps a page that was
 * scrolled from sweeping across the window.
 *
 *  - "steps": slides to the next or previous step.
 *  - "screens": also fades through to somewhere unrelated. Used once, around every screen (AppShell).
 */
const STEPS = { "page-forward": "page-forward", "page-back": "page-back", default: "none" };
const SCREENS = { ...STEPS, "page-fade": "page-fade" };

export function PageMotion({ kind, className, children }: { kind: "steps" | "screens"; className?: string; children: ReactNode }) {
  const classes = kind === "steps" ? STEPS : SCREENS;
  return (
    <ViewTransition enter={classes} exit={classes} update="none" share="none" default="none">
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}>{children}</div>
    </ViewTransition>
  );
}
