import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { chatIsHidden } from "../chat/flag";
import { focusForReader } from "../lib/a11y";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { usePetition } from "../state/store";
import { ChatWidget } from "./ChatWidget";
import { LogoMark } from "./Logo";
import { NoticeDialog } from "./NoticeDialog";
import { PageErrorBoundary } from "./PageErrorBoundary";
import { Button } from "./ui/button";

/** Room kept clear of the page top for the small fixed Quick exit button: its 44px height plus a margin. */
const PINNED_EXIT_SPACE = 44;

const frame = "pad-x mx-auto w-full max-w-[88rem]";

export const FOOTER_LINKS = [
  { to: "/upload", label: "Upload a finished petition" },
  { to: "/check", label: "Fill out your petition" },
  { to: "/help", label: "Get help" },
  { to: "/map", label: "Resource map" },
  { to: "/words", label: "Word list" },
  { to: "/about", label: "About" },
  { to: "/about#mcp", label: "For advocates and developers" },
  { to: "/test", label: "For testers" },
];

export function Shell({ hideChat = chatIsHidden() }: { hideChat?: boolean }) {
  const { quickExit } = usePetition();
  useQuickExitKeyboard(quickExit);
  const location = useLocation();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement>(null);
  const pinnedExitRef = useRef<HTMLButtonElement>(null);
  const [headerPinned, setHeaderPinned] = useState(true);
  const [exitOffscreen, setExitOffscreen] = useState(false);
  // At large text the header can take half the screen. Over a quarter of the window it stops sticking (it would
  // hide the page), and scroll-padding follows the real height. A static header scrolls away with Quick exit in
  // it, so a small fixed Quick exit button takes over once the header's own button is off screen.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const headerExit = () => header.querySelector<HTMLElement>("[data-quick-exit]");
    const measure = () => {
      const height = header.getBoundingClientRect().height;
      const pinned = height <= window.innerHeight * 0.25;
      setHeaderPinned(pinned);
      const space = pinned ? Math.ceil(height) : PINNED_EXIT_SPACE;
      document.documentElement.style.setProperty("--header-h", `calc(${space + 8}px + 0.5rem)`);
      watchScroll();
    };
    const watchScroll = () => {
      const button = headerExit();
      const pinned = getComputedStyle(header).position === "sticky";
      setExitOffscreen(!pinned && !!button && button.getBoundingClientRect().bottom < 48);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(header);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", watchScroll, { passive: true });
    let focusFrame = 0;
    let settleTimer = 0;
    let focusTarget: HTMLElement | null = null;
    const keepFocusClear = (target: HTMLElement | null) => {
      if (!target?.isConnected || target !== document.activeElement) return;
      const box = target.getBoundingClientRect();
      const pinned = getComputedStyle(header).position === "sticky";
      const exit = pinnedExitRef.current?.getBoundingClientRect();
      const clearance = pinned ? header.getBoundingClientRect().bottom : exit?.bottom ?? PINNED_EXIT_SPACE + 8;
      if (box.top < clearance && box.bottom > 0 && (pinned || !exit || box.right > exit.left)) {
        target.scrollIntoView({ block: "start", behavior: "instant" });
        return;
      }
      // A focused control the browser left a fraction past the bottom edge moves up, unless that would push its top
      // under the header or the fixed Quick exit button.
      const below = box.bottom - window.innerHeight;
      if (below > 0 && box.top - below - 8 >= clearance) window.scrollBy({ top: below + 8, behavior: "instant" as ScrollBehavior });
    };
    // Focus scrolling can be smooth and outlast the first check, so the focused control is checked again when the
    // page settles, for a short window after focus. Later scrolling by the filer never moves the page back.
    let releaseTimer = 0;
    const onScrollEnd = () => keepFocusClear(focusTarget);
    const onFocus = ({ target }: FocusEvent) => {
      cancelAnimationFrame(focusFrame);
      window.clearTimeout(settleTimer);
      window.clearTimeout(releaseTimer);
      focusTarget = null;
      if (!(target instanceof HTMLElement) || header.contains(target) || target.id === "main" || target === pinnedExitRef.current) return;
      focusTarget = target;
      focusFrame = requestAnimationFrame(() => keepFocusClear(target));
      settleTimer = window.setTimeout(onScrollEnd, 250);
      releaseTimer = window.setTimeout(() => { focusTarget = null; }, 1500);
    };
    document.addEventListener("scrollend", onScrollEnd);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(focusFrame);
      window.clearTimeout(settleTimer);
      window.clearTimeout(releaseTimer);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", watchScroll);
      document.documentElement.style.removeProperty("--header-h");
    };
  }, []);
  // In memory only: the notice shows on every full page load and nothing is written to the device.
  const [noticeOpen, setNoticeOpen] = useState(true);
  const returnFocus = useRef<HTMLElement | null>(null);
  function reopenNotice() {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setNoticeOpen(true);
  }
  function dismissNotice(restore = true) {
    const target = restore ? returnFocus.current : null;
    returnFocus.current = null;
    setNoticeOpen(false);
    // First load, or a link that navigates, focuses main. A footer reopen puts focus back where it was.
    window.requestAnimationFrame(() =>
      focusForReader(target?.isConnected ? target : document.getElementById("main")),
    );
  }
  return (
    <>
    {noticeOpen ? <NoticeDialog onContinue={() => dismissNotice()} onNavigate={() => dismissNotice(false)} /> : null}
    <div className="flex min-h-screen min-h-dvh flex-col bg-paper text-ink" inert={noticeOpen}>
      {/* Moves focus without following the anchor: "#main" would add a history entry that Quick exit cannot replace. */}
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          focusForReader(document.getElementById("main"));
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      {/* Sticky so Quick exit is always in reach, including on a phone held sideways. At large text it would take
          too much of the screen, so it scrolls away and the small fixed Quick exit button below stays on screen. */}
      <header ref={headerRef} className={`exit-bar no-print ${headerPinned ? "sticky top-0" : "relative"} z-30 border-b border-ink/10 bg-white`}>
        <div className={`${frame} flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 sm:gap-x-4 sm:py-3`}>
          <div className="min-w-[4.5rem] flex-1 basis-0 min-[340px]:min-w-[5.5rem]">
          <Link
            to="/"
            replace
            onClick={(event) => {
              // Already at "/": Link is a no-op, so force a navigation the home page can see.
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                event.button !== 0
              ) {
                return;
              }
              if (location.pathname === "/" && location.hash === "") {
                event.preventDefault();
                navigate("/", { replace: true, state: { toStart: Date.now() } });
              }
            }}
            className="inline-flex min-h-11 max-w-full items-center gap-2 text-base font-semibold leading-tight text-navy no-underline sm:gap-2.5 sm:text-xl"
          >
            <LogoMark className="size-7 shrink-0 max-[339px]:hidden sm:size-8" />
            <span className="min-w-0 break-words">Petition Checker</span>
          </Link>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 sm:gap-x-4">
            {/* Replaces the history entry like every in-app link, so Back after Quick exit never reaches the petition.
                The page it came from, and that page's own navigation state (such as guided printable results), ride
                along so /help can offer a way back to the same view. A second tap on /help keeps the first return. */}
            <Link
              id="header-help"
              to="/help"
              replace
              state={
                location.pathname === "/help"
                  ? location.state
                  : {
                      from: `${location.pathname}${location.search}`,
                      returnState: location.pathname === "/results"
                        ? { ...location.state, filter: location.state?.filter ?? "all", returnFocus: "header-help" }
                        : location.state ?? null,
                    }
              }
              className="inline-flex min-h-11 items-center font-semibold text-pine underline"
            >
              Get help
            </Link>
            {/* Esc is Quick exit everywhere, including inside text fields: leaving fast matters more than the typed text. */}
            <Button variant="exit" data-quick-exit onClick={quickExit} aria-keyshortcuts="Escape" title="Quick exit (Esc)">
              Quick exit
            </Button>
          </div>
        </div>
      </header>
      {exitOffscreen ? (
        <Button
          ref={pinnedExitRef}
          variant="exit"
          data-testid="quick-exit-pinned"
          onClick={quickExit}
          aria-keyshortcuts="Escape"
          title="Quick exit (Esc)"
          className="no-print fixed right-2 top-2 z-30 min-h-[44px] px-3 py-1 text-[14px] leading-tight shadow-lg"
        >
          Quick exit
        </Button>
      ) : null}
      <main id="main" tabIndex={-1} className={`${frame} flex-1 ${location.pathname === "/" && !location.hash ? "pb-6 pt-5 sm:pt-8" : "pb-16 pt-8 sm:pt-12"} focus:outline-none`}>
        {location.pathname === "/check" || location.pathname === "/results" ? (
          <p className="no-print mb-4 text-sm text-[#3d3832]" data-testid="exit-note">
            Quick exit and Esc clear your answers on this device.
          </p>
        ) : null}
        <PageErrorBoundary resetKey={`${location.pathname}${location.hash}`}>
          <Suspense fallback={<p role="status" className="min-h-6 text-sm font-semibold text-navy">Loading...</p>}>
            <Outlet context={noticeOpen} />
          </Suspense>
        </PageErrorBoundary>
      </main>
      <footer className="no-print border-t border-ink/10 bg-white">
        <div className={`${frame} grid gap-1 pb-20 pt-3 text-sm leading-snug text-[#3d4551] sm:py-4`}>
          <nav aria-label="On this site" className="flex flex-wrap gap-x-4">
            {FOOTER_LINKS.map((link) => (
              <Link key={link.to} to={link.to} replace className="inline-flex min-h-11 items-center font-semibold text-pine underline">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap items-center gap-x-4">
            <Button variant="quiet" className="px-0 underline" onClick={reopenNotice}>
              Read "Before you start" again
            </Button>
            <details className="basis-full sm:basis-auto open:basis-full">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-navy">Sources we quote</summary>
              <ul className="mb-2 ml-5 grid max-w-3xl list-disc gap-1">
                <li>PO-0100, Petition for an Order for Protection (rev. OJA 07/2026)</li>
                <li>PO-0102, petition instructions (rev. IOCS 05/25)</li>
                <li>PO-0104, confidential form (rev. 7/19)</li>
                <li>Indiana Protection Order Deskbook</li>
                <li>Indiana Code § 34-26-5-9(b)</li>
              </ul>
            </details>
            {/* Last, so the chat button at the bottom corner never covers it on a phone. */}
            <p className="pr-16 sm:pr-0">Not legal advice. A judge decides every petition. Not an official court site.</p>
          </div>
        </div>
      </footer>
      {hideChat ? null : <ChatWidget />}
    </div>
    </>
  );
}
