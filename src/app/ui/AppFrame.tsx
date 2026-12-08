import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "./cn";
import { watchFocusClearance } from "./focus-clearance";
import { SourceList } from "./SourceList";
import { LogoMark } from "./icons";

/** Room kept clear at the top for the small fixed Quick exit button: its height plus a margin. */
const PINNED_EXIT_SPACE = 44;

/**
 * Carried over from the old Shell. The header sticks so Quick exit is always in reach. With very large text it
 * can take half the window, so past a quarter of the window it scrolls away instead, and a small fixed Quick
 * exit button takes over once the header's own button is off screen. scroll-padding follows the real height so
 * a focused field is never hidden under the header.
 */
function useHeaderFit(
  headerRef: RefObject<HTMLElement | null>,
  fixedExitRef: RefObject<HTMLButtonElement | null>,
) {
  const [pinned, setPinned] = useState(true);
  const [exitOffscreen, setExitOffscreen] = useState(false);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let isPinned = true;
    const watchScroll = () => {
      const button = header.querySelector<HTMLElement>("[data-quick-exit]");
      setExitOffscreen(!isPinned && !!button && button.getBoundingClientRect().bottom < 48);
    };
    const measure = () => {
      const height = header.getBoundingClientRect().height;
      isPinned = height <= window.innerHeight * 0.25;
      setPinned(isPinned);
      const space = isPinned ? Math.ceil(height) : PINNED_EXIT_SPACE;
      document.documentElement.style.setProperty("--header-h", `calc(${space + 8}px + 0.5rem)`);
      watchScroll();
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(header);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", watchScroll, { passive: true });
    const stopCheckingFocus = watchFocusClearance((target) => {
      if (!(target instanceof HTMLElement) || !target.isConnected || target !== document.activeElement) return;
      if (header.contains(target) || target.id === "main" || target.matches('a[href="#main"]') || target === fixedExitRef.current) return;
      const box = target.getBoundingClientRect();
      const main = document.getElementById("main");
      if (main && main.contains(target) && main.closest("[data-fit]")) {
        keepInFrame(main, target, box);
        return;
      }
      const pinned = getComputedStyle(header).position === "sticky";
      const exit = fixedExitRef.current?.getBoundingClientRect();
      const overlaid = exit && box.right > exit.left && box.left < exit.right;
      const clearance = pinned ? header.getBoundingClientRect().bottom : overlaid ? exit.bottom : 0;
      if (box.top < clearance) {
        window.scrollBy({ top: box.top - clearance - 8, behavior: "instant" });
        return;
      }
      // Leave room for the top of the control when nudging its bottom into view.
      const below = box.bottom - window.innerHeight;
      if (below > 0 && box.top - below - 8 >= clearance) window.scrollBy({ top: below + 8, behavior: "instant" });
    });
    return () => {
      stopCheckingFocus();
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", watchScroll);
      document.documentElement.style.removeProperty("--header-h");
    };
  }, [headerRef, fixedExitRef]);
  // Switching between pinned and scrolling moves the header's button without a scroll, for example when the text
  // is made larger while the page is scrolled down. Check again once the switch is on the page.
  useLayoutEffect(() => {
    const button = headerRef.current?.querySelector<HTMLElement>("[data-quick-exit]");
    setExitOffscreen(!pinned && !!button && button.getBoundingClientRect().bottom < 48);
  }, [pinned, headerRef]);
  return { pinned, exitOffscreen };
}

/**
 * In the fixed frame the header sits above the scrolling area instead of over it, and the actions sit under it, so
 * nothing covers a control. Scrolls the area that holds the control just enough to show it.
 */
function keepInFrame(main: HTMLElement, target: HTMLElement, box: DOMRect) {
  const scroller = target.closest<HTMLElement>("[data-screen-body]") ?? main;
  const area = scroller.getBoundingClientRect();
  if (box.top < area.top) scroller.scrollBy({ top: box.top - area.top - 8, behavior: "instant" });
  else if (box.bottom > area.bottom) scroller.scrollBy({ top: box.bottom - area.bottom + 8, behavior: "instant" });
}

/** The way out. The only dark button in the app, on every screen, in the same place. */
export function QuickExitButton({
  onExit,
  className,
  buttonRef,
}: {
  onExit: () => void;
  className?: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={buttonRef}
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

export function AppHeader({
  onQuickExit,
  helpTo = "/help",
  headerRef,
  pinned = true,
}: {
  onQuickExit: () => void;
  helpTo?: string;
  headerRef?: RefObject<HTMLElement | null>;
  pinned?: boolean;
}) {
  const location = useLocation();
  return (
    <header ref={headerRef} className={cn(pinned ? "sticky top-0" : "relative", "app-header z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface px-4 py-2 sm:px-10 sm:py-[clamp(0.5rem,1.6vh,1.25rem)]")}>
      <Link replace to="/" className="flex items-center gap-3 text-[1.25rem] font-bold text-surface-on no-underline hover:text-surface-on">
        <LogoMark />
        {/* On a phone the mark alone, to leave room for Get help and Quick exit. */}
        <span className="sr-only sm:not-sr-only">Petition Checker</span>
      </Link>
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
        {/* Carries the screen it came from, so the help page can offer a way back to it. */}
        <Link
          replace
          id="header-help"
          to={helpTo}
          state={
            location.pathname === helpTo
              ? location.state
              : {
                  from: `${location.pathname}${location.search}`,
                  returnState: location.pathname === "/results"
                    ? { ...location.state, returnFocus: "header-help" }
                    : location.state ?? null,
                }
          }
          className="inline-flex min-h-12 items-center rounded-pill px-4 text-label font-bold text-primary-strong no-underline hover:bg-surface-hover sm:px-5"
        >
          Get help
        </Link>
        <QuickExitButton onExit={onQuickExit} />
      </div>
    </header>
  );
}

/** The pages from before the redesign scroll as a page (src/app/LegacyPage.tsx). */
const PAGE_SCROLLS = new Set(["results", "map", "test"]);

/**
 * The page around every screen: skip link, header, and a main area that fills the rest of the window, so a
 * screen's actions can sit at the bottom without the page scrolling. While the header is pinned the frame is exactly
 * the window and only the main area can scroll (data-fit, src/app/app.css). With a header too tall to pin, the page
 * scrolls as a whole, as before.
 */
export function AppFrame({ children, onQuickExit, helpTo }: { children: ReactNode; onQuickExit: () => void; helpTo?: string }) {
  const headerRef = useRef<HTMLElement>(null);
  const fixedExitRef = useRef<HTMLButtonElement>(null);
  const { pinned, exitOffscreen } = useHeaderFit(headerRef, fixedExitRef);
  const fit = pinned && !PAGE_SCROLLS.has(useLocation().pathname.split("/")[1]);
  return (
    <div data-ui="v2" data-fit={fit ? "" : undefined} className="flex min-h-dvh flex-col font-ui">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-30 focus:rounded-pill focus:bg-primary focus:px-5 focus:py-3 focus:text-primary-on"
      >
        Skip to the question
      </a>
      <AppHeader onQuickExit={onQuickExit} helpTo={helpTo} headerRef={headerRef} pinned={pinned} />
      {exitOffscreen ? (
        <QuickExitButton onExit={onQuickExit} buttonRef={fixedExitRef} className="app-quick-exit fixed right-2 top-2 z-30 min-h-11 shadow-lg" />
      ) : null}
      {/* In the fixed frame main is the scrolling area, so keyboard users must be able to focus it to scroll it
          (axe scrollable-region-focusable, QA run on the fit work). */}
      <main id="main" tabIndex={fit ? 0 : -1} className="flex flex-1 flex-col outline-none">
        {children}
      </main>
      <footer className="no-print border-t border-surface-hover px-4 text-caption text-surface-on-variant sm:px-10">
        <details>
          <summary className="min-h-[44px] cursor-pointer py-2.5 font-bold">Sources we quote</summary>
          <SourceList />
        </details>
      </footer>
    </div>
  );
}
