import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import { ChatWidget } from "./ChatWidget";
import { PageErrorBoundary } from "./PageErrorBoundary";
import { Button } from "./ui/button";

const LINKS = [
  { to: "/upload", label: "Check a file" },
  { to: "/check", label: "Practice check" },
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
  // A new page closes the phone menu.
  useEffect(() => setMenuOpen(false), [location.pathname]);
  const current = LINKS.find((l) => l.to === location.pathname);
  return (
    <div className="min-h-screen min-h-dvh bg-paper text-ink">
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
      <p className="no-print pad-x bg-navy py-2 text-center text-sm text-white">
        Practice tool by Northeastern AI for Impact, Team 7. Not an official court site.
      </p>
      {/* On a phone, upright or sideways, this bar stays at the top so Quick exit is always in reach. */}
      <header className="exit-bar no-print sticky top-0 z-30 border-b border-ink/20 bg-white sm:static sm:border-b-0">
        <div className="pad-x mx-auto flex max-w-5xl items-center justify-between gap-3 py-2 sm:py-3">
          <NavLink
            to="/"
            replace
            className="flex min-h-11 min-w-0 items-center text-lg font-semibold leading-tight text-navy no-underline sm:text-xl"
          >
            Court Document Validator
          </NavLink>
          <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
            <Button variant="exit" onClick={quickExit} aria-describedby="exit-hint">
              Quick exit
            </Button>
            <p id="exit-hint" className="exit-hint hidden text-right text-xs text-[#3d4551] sm:block">
              Press Esc to leave quickly. Leaves this page and clears answers in this tab.
            </p>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="no-print border-b border-ink/20 bg-white">
        <div className="pad-x mx-auto max-w-5xl">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between py-2 text-left text-base font-semibold text-navy sm:hidden"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span>Menu{current ? `: ${current.label}` : ""}</span>
            <span aria-hidden="true">{menuOpen ? "Close" : "Open"}</span>
          </button>
          <div
            id="main-menu"
            className={cn(
              "flex-col gap-x-1 pb-2 sm:flex sm:flex-row sm:flex-wrap sm:pb-0",
              menuOpen ? "flex" : "hidden",
            )}
          >
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                replace
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-11 items-center border-b-4 px-3 text-base font-semibold sm:text-sm",
                    isActive ? "border-pine text-navy" : "border-transparent text-ink",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
      <main id="main" tabIndex={-1} className="pad-x mx-auto max-w-5xl py-6 focus:outline-none">
        <PageErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<p role="status" className="min-h-6 text-sm font-semibold text-navy">Loading...</p>}>
            <Outlet />
          </Suspense>
        </PageErrorBoundary>
      </main>
      <footer className="no-print border-t border-ink/20 bg-white">
        {/* Extra room at the bottom on a phone so the chat button never sits on the last line. */}
        <div className="pad-x mx-auto grid max-w-5xl gap-2 pb-24 pt-6 text-sm leading-relaxed text-[#3d4551] sm:pb-6">
          <p>
            This is not legal advice and not an official court website. A judge decides every
            petition.
          </p>
          <p>
            Sources quoted in the check: PO-0100 (rev. OJA 07/2026), PO-0102 (rev. IOCS 05/25),
            PO-0104 (rev. 7/19), the Indiana Protection Order Deskbook, and Indiana Code §
            34-26-5-9(b).
          </p>
          <p>Team 7 · Northeastern AI for Impact · Practice tool for Indiana form PO-0100.</p>
        </div>
      </footer>
      <ChatWidget />
    </div>
  );
}
