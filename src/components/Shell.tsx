import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import { ChatWidget } from "./ChatWidget";
import { LogoMark } from "./Logo";
import { NoticeDialog } from "./NoticeDialog";
import { PageErrorBoundary } from "./PageErrorBoundary";
import { Button } from "./ui/button";

export const NAV_LINKS = [
  { to: "/upload", label: "Check a file" },
  { to: "/check", label: "Fill out your petition" },
  { to: "/help", label: "Get help" },
  { to: "/map", label: "Resource map" },
  { to: "/words", label: "Word list" },
  { to: "/about", label: "About" },
];

export function Shell() {
  const { quickExit } = usePetition();
  useQuickExitKeyboard(quickExit);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  // In memory only: the notice shows on every page load and is never stored.
  const [noticeOpen, setNoticeOpen] = useState(true);
  function dismissNotice() {
    setNoticeOpen(false);
    window.requestAnimationFrame(() => document.getElementById("main")?.focus());
  }
  // A new page closes the phone menu.
  useEffect(() => setMenuOpen(false), [location.pathname]);
  const current = NAV_LINKS.find((l) => l.to === location.pathname);
  return (
    <>
    {noticeOpen ? <NoticeDialog onContinue={dismissNotice} /> : null}
    <div className="min-h-screen min-h-dvh bg-paper text-ink" inert={noticeOpen}>
      {/* Moves focus without following the anchor: "#main" would add a history entry that Quick exit cannot replace. */}
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      {/* On a phone, upright or sideways, this bar stays at the top so Quick exit is always in reach. */}
      <header className="exit-bar no-print sticky top-0 z-30 border-b border-ink/10 bg-white sm:static">
        <div className="pad-x mx-auto flex max-w-5xl items-center justify-between gap-4 py-2 sm:py-3">
          <NavLink
            to="/"
            replace
            className="flex min-h-11 min-w-0 items-center gap-2.5 text-lg font-semibold leading-tight text-navy no-underline sm:text-xl"
          >
            <LogoMark className="size-8 shrink-0" />
            <span>Petition Checker</span>
          </NavLink>
          <div className="flex shrink-0 items-center gap-3">
            <p id="exit-hint" className="exit-hint hidden max-w-[13rem] text-right text-xs leading-snug text-[#3d4551] md:block">
              <span className="block">
                Press <kbd className="rounded border border-ink/25 bg-paper px-1 font-sans font-semibold text-ink">Esc</kbd> to leave quickly.
              </span>
              <span className="block">Leaves this page and clears answers in this tab.</span>
            </p>
            <Button variant="exit" onClick={quickExit} aria-describedby="exit-hint">
              Quick exit
            </Button>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="no-print border-b border-ink/10 bg-white">
        <div className="pad-x mx-auto max-w-5xl">
          <button
            type="button"
            className="-mx-2 flex min-h-11 items-center gap-2 rounded px-2 py-2 text-base font-semibold text-navy hover:bg-paper sm:hidden"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MenuIcon open={menuOpen} />
            <span>Menu</span>
            {current ? <span className="font-normal text-[#3d4551]">· {current.label}</span> : null}
          </button>
          <div
            id="main-menu"
            className={cn(
              "flex-col gap-x-1 pb-2 sm:flex sm:flex-row sm:flex-wrap sm:pb-0",
              menuOpen ? "flex" : "hidden",
            )}
          >
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                replace
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-11 items-center border-l-4 px-3 text-base font-semibold sm:border-b-[3px] sm:border-l-0 sm:text-sm",
                    isActive ? "border-pine text-navy" : "border-transparent text-ink hover:text-pine",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
      <main id="main" tabIndex={-1} className="pad-x mx-auto max-w-5xl pb-12 pt-8 focus:outline-none sm:pt-10">
        <PageErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<p role="status" className="min-h-6 text-sm font-semibold text-navy">Loading...</p>}>
            <Outlet context={noticeOpen} />
          </Suspense>
        </PageErrorBoundary>
      </main>
      <footer className="no-print border-t border-ink/10 bg-white">
        <div className="pad-x mx-auto grid max-w-5xl gap-2 pb-6 pt-6 text-sm leading-relaxed text-[#3d4551]">
          <p>This is not legal advice. A judge decides every petition.</p>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-navy">Sources we quote</summary>
            <p>
              PO-0100 (rev. OJA 07/2026), PO-0102 (rev. IOCS 05/25), PO-0104 (rev. 7/19), the
              Indiana Protection Order Deskbook, and Indiana Code § 34-26-5-9(b).
            </p>
          </details>
          <p>Petition Checker · help with Indiana form PO-0100. Not an official court site.</p>
        </div>
      </footer>
      <ChatWidget />
    </div>
    </>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" className="size-6">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}
