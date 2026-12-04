import { Suspense, useRef, useState } from "react";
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
    <div className="min-h-screen min-h-dvh bg-paper text-ink" inert={noticeOpen}>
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
      {/* Stays at the top so Quick exit is always in reach, including on a phone held sideways. */}
      <header className="exit-bar no-print sticky top-0 z-30 border-b border-ink/10 bg-white">
        <div className={`${frame} flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 sm:gap-x-4 sm:py-3`}>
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
            className="flex min-h-11 min-w-[4.5rem] min-[340px]:min-w-[5.5rem] flex-1 basis-0 items-center gap-2 text-base font-semibold leading-tight text-navy no-underline sm:gap-2.5 sm:text-xl"
          >
            <LogoMark className="size-7 shrink-0 max-[339px]:hidden sm:size-8" />
            <span className="min-w-0 break-words">Petition Checker</span>
          </Link>
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 sm:gap-x-4">
            {/* Replaces the history entry like every in-app link, so Back after Quick exit never reaches the petition.
                The page it came from rides along so /help can offer a way back. */}
            <Link
              to="/help"
              replace
              state={{ from: `${location.pathname}${location.search}` }}
              className="inline-flex min-h-11 items-center font-semibold text-pine underline"
            >
              Get help
            </Link>
            {/* Esc is Quick exit everywhere, including inside text fields: leaving fast matters more than the typed text. */}
            <Button variant="exit" onClick={quickExit} aria-keyshortcuts="Escape" title="Quick exit (Esc)">
              Quick exit
            </Button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={`${frame} ${location.pathname === "/" && !location.hash ? "pb-6 pt-5 sm:pt-8" : "pb-16 pt-8 sm:pt-12"} focus:outline-none`}>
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
            <details>
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-navy">Sources we quote</summary>
              <p>
                PO-0100 (rev. OJA 07/2026), PO-0102 (rev. IOCS 05/25), PO-0104 (rev. 7/19), the
                Indiana Protection Order Deskbook, and Indiana Code § 34-26-5-9(b).
              </p>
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
