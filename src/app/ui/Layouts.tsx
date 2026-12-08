import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Two halves: the words on the left, a panel on the right (onboarding, upload). On narrow screens the panel is
 * left out when it is decorative, or when the screen puts its content inline instead (`wideOnly`), so that on a
 * phone the choices come before the Back and Skip buttons.
 */
export function SplitLayout({
  children,
  aside,
  asideTone = "panel",
  decorative = false,
  wideOnly = decorative,
  asideGrow,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideTone?: "panel" | "dark" | "plain";
  decorative?: boolean;
  wideOnly?: boolean;
  /** lg and up: the aside's share of the row, as a flex-grow value against the content's 1. */
  asideGrow?: number;
}) {
  // The split is set in app.css (`[data-split]`), which is specific enough to beat the fixed-frame flex rule.
  const split = asideGrow !== undefined;
  return (
    <div
      data-split={split ? "" : undefined}
      style={split ? ({ "--aside-grow": String(asideGrow) } as CSSProperties) : undefined}
      className="flex min-h-0 flex-1 flex-col gap-6 px-4 pb-[var(--space-m)] pt-2 sm:px-10 lg:flex-row"
    >
      <section className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-[1_1_32rem] px-2 pt-[var(--space-s)] sm:pl-6 sm:pr-10 sm:pt-[var(--space-m)]">{children}</section>
      <div
        aria-hidden={decorative || undefined}
        className={cn(
          "min-w-0 flex-[0_1_auto] overflow-x-hidden overflow-y-auto lg:flex-[1_1_26rem]",
          wideOnly ? "hidden min-h-[22.5rem] lg:flex" : "flex",
          asideTone === "panel" && "rounded-panel bg-primary-panel",
          asideTone === "dark" && "rounded-panel bg-inverse text-white",
        )}
      >
        {aside}
      </div>
    </div>
  );
}

/** The fill-out flow: the section list beside the question, centered as one block on wide screens. */
export function FormLayout({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 justify-center px-4 pb-[var(--space-s)] pt-2 sm:px-10">
      <div className="flex min-h-0 w-full min-w-0 max-w-form flex-col gap-[var(--space-m)] lg:flex-row lg:gap-16">
        {nav}
        <section className="flex min-h-0 min-w-0 max-w-[47.5rem] flex-1 flex-col lg:pt-[var(--space-xs)]">{children}</section>
      </div>
    </div>
  );
}

/** Where the screen is in its flow, its heading, and one or two sentences under it. */
export function ScreenIntro({
  progress,
  title,
  lead,
  size = "headline",
}: {
  progress?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  size?: "display" | "headline";
}) {
  return (
    <>
      {progress ? <div className="mb-[var(--space-m)]">{progress}</div> : null}
      <h1 className={cn("m-0", size === "display" ? "max-w-[17ch] text-display" : "text-headline")}>{title}</h1>
      {lead ? (
        <p className={cn("m-0 max-w-measure text-surface-on-variant", size === "display" ? "mt-[var(--space-m)] text-lead" : "mt-[var(--space-s)] text-body-lg")}>
          {lead}
        </p>
      ) : null}
    </>
  );
}

/**
 * Everything on a screen above its actions. In the fixed frame (src/app/app.css) this is the part that scrolls when
 * the screen is too tall, so the actions under it never cover anything; elsewhere it adds no box of its own.
 */
export function ScreenBody({ children }: { children: ReactNode }) {
  return (
    <div data-screen-body className="contents">
      {children}
    </div>
  );
}

/**
 * A screen's actions, kept at the bottom of the window: going back on the left, going on at the right. When the
 * screen scrolls inside the fixed frame, they stay at the bottom of it (data-action-bar, src/app/app.css).
 */
export function ActionBar({ start, end, className, label, compact = false }: { start?: ReactNode; end?: ReactNode; className?: string; label?: string; compact?: boolean }) {
  const Container = label ? "nav" : "div";
  return (
    <>
      <div className={cn("flex-1", compact ? "min-h-2" : "min-h-[var(--space-m)]")} />
      <Container data-action-bar aria-label={label} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2", compact ? "pt-2" : "pt-[var(--space-s)]", className)}>
        <div className="flex flex-wrap gap-2">{start}</div>
        <div className="flex min-w-0 max-w-full flex-wrap gap-3">{end}</div>
      </Container>
    </>
  );
}

/** One line of a short list with a round icon, as in "what happens to your answers". */
export function IconItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-[1.125rem]">
      {/* Pulled up so the icon centers on the first line without making the item taller. */}
      <span className="-mt-2 flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface-hover text-primary">{icon}</span>
      <div className="text-body">{children}</div>
    </li>
  );
}

/**
 * Reading pages (help, words, about): one centered column, a large title, then sections. These are the only
 * screens meant to scroll; in the fixed frame they scroll inside it, under the header.
 */
export function ReadingLayout({
  title,
  lead,
  top,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  /** Above the title, such as a link back to the screen you came from. */
  top?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 justify-center px-4 pb-[var(--space-l)] pt-[var(--space-m)] sm:px-10">
      <div className="flex w-full max-w-[47.5rem] flex-col">
        {top ? <div className="mb-[var(--space-m)]">{top}</div> : null}
        <h1 className="m-0 text-display">{title}</h1>
        {lead ? <p className="m-0 mt-[var(--space-m)] max-w-measure text-lead text-surface-on-variant">{lead}</p> : null}
        <div className="mt-[var(--space-l)] flex flex-col gap-[var(--space-l)]">{children}</div>
      </div>
    </div>
  );
}

/** A titled part of a reading page. */
export function ReadingSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-32 flex-col gap-4">
      <h2 className="m-0 text-title">{title}</h2>
      <div className="flex flex-col gap-4 text-body">{children}</div>
    </section>
  );
}
