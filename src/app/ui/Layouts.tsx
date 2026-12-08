import type { ReactNode } from "react";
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
}: {
  children: ReactNode;
  aside: ReactNode;
  asideTone?: "panel" | "dark" | "plain";
  decorative?: boolean;
  wideOnly?: boolean;
}) {
  return (
    <div className="flex flex-1 flex-wrap gap-6 px-4 pb-6 pt-2 sm:px-10 sm:pb-8">
      <section className="flex min-w-0 flex-[1_1_32rem] flex-col px-2 pt-4 sm:pl-6 sm:pr-10 sm:pt-6">{children}</section>
      <div
        aria-hidden={decorative || undefined}
        className={cn(
          "min-w-0 flex-[1_1_26rem] overflow-hidden",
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
    <div className="flex flex-1 justify-center px-4 pb-6 pt-2 sm:px-10 lg:pb-4">
      <div className="flex w-full min-w-0 max-w-form flex-col gap-6 lg:flex-row lg:gap-16">
        {nav}
        <section className="flex min-w-0 max-w-[47.5rem] flex-1 flex-col lg:pt-3">{children}</section>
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
      {progress ? <div className={size === "display" ? "mb-6 sm:mb-8" : "mb-5 sm:mb-7"}>{progress}</div> : null}
      <h1 className={cn("m-0", size === "display" ? "max-w-[17ch] text-display" : "text-headline")}>{title}</h1>
      {lead ? (
        <p className={cn("m-0 max-w-measure text-surface-on-variant", size === "display" ? "mt-6 text-lead" : "mt-4 text-body-lg")}>
          {lead}
        </p>
      ) : null}
    </>
  );
}

/** A screen's actions, kept at the bottom of the window: going back on the left, going on at the right. */
export function ActionBar({ start, end, className, label, compact = false }: { start?: ReactNode; end?: ReactNode; className?: string; label?: string; compact?: boolean }) {
  const Container = label ? "nav" : "div";
  return (
    <>
      <div className={cn("flex-1", compact ? "min-h-2" : "min-h-6")} />
      <Container aria-label={label} className={cn("flex flex-wrap items-center justify-between gap-4", compact ? "pt-2" : "pt-4", className)}>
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
 * screens meant to scroll.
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
    <div className="flex flex-1 justify-center px-4 pb-20 pt-4 sm:px-10 sm:pt-8">
      <div className="flex w-full max-w-[47.5rem] flex-col">
        {top ? <div className="mb-6">{top}</div> : null}
        <h1 className="m-0 text-display">{title}</h1>
        {lead ? <p className="m-0 mt-6 max-w-measure text-lead text-surface-on-variant">{lead}</p> : null}
        <div className="mt-12 flex flex-col gap-14">{children}</div>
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
