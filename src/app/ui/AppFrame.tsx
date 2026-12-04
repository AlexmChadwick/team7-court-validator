import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "./cn";
import { LogoMark } from "./icons";

/** The way out. The only dark button in the app, on every screen, in the same place. */
export function QuickExitButton({ onExit, className }: { onExit: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-quick-exit
      data-on-dark
      onClick={onExit}
      aria-keyshortcuts="Escape"
      title="Quick exit (Esc)"
      className={cn(
        "inline-flex min-h-12 items-center gap-3 rounded-pill bg-inverse pl-[1.375rem] pr-[1.375rem] text-label font-bold text-white hover:bg-inverse-hover sm:pr-2",
        className,
      )}
    >
      Quick exit
      {/* Phones have no Esc key, so the hint shows only where there is room for a keyboard. */}
      <kbd className="hidden min-h-8 items-center rounded-pill bg-inverse-chip px-2.5 font-ui text-[0.875rem] font-medium sm:inline-flex">
        Esc
      </kbd>
    </button>
  );
}

export function AppHeader({ onQuickExit, helpTo = "/help" }: { onQuickExit: () => void; helpTo?: string }) {
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface px-4 py-3 sm:px-10 sm:py-5">
      <Link replace to="/" className="flex items-center gap-3 text-[1.25rem] font-bold text-surface-on no-underline hover:text-surface-on">
        <LogoMark />
        {/* On a phone the mark alone, to leave room for Get help and Quick exit. */}
        <span className="sr-only sm:not-sr-only">Petition Checker</span>
      </Link>
      <div className="flex items-center gap-2">
        <Link
          replace
          to={helpTo}
          className="inline-flex min-h-12 items-center rounded-pill px-4 text-label font-bold text-primary-strong no-underline hover:bg-surface-hover sm:px-5"
        >
          Get help
        </Link>
        <QuickExitButton onExit={onQuickExit} />
      </div>
    </header>
  );
}

/**
 * The page around every screen: skip link, header, and a main area that fills the rest of the window, so a
 * screen's actions can sit at the bottom without the page scrolling.
 */
export function AppFrame({ children, onQuickExit, helpTo }: { children: ReactNode; onQuickExit: () => void; helpTo?: string }) {
  return (
    <div data-ui="v2" className="flex min-h-dvh flex-col font-ui">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-30 focus:rounded-pill focus:bg-primary focus:px-5 focus:py-3 focus:text-primary-on"
      >
        Skip to the question
      </a>
      <AppHeader onQuickExit={onQuickExit} helpTo={helpTo} />
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </main>
    </div>
  );
}
