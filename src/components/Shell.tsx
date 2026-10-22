import { NavLink, Outlet } from "react-router-dom";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import { Button } from "./ui/button";

const LINKS = [
  { to: "/check", label: "Practice check" },
  { to: "/help", label: "Get help" },
  { to: "/words", label: "Word list" },
  { to: "/about", label: "About" },
];

export function Shell() {
  const { quickExit } = usePetition();
  useQuickExitKeyboard(quickExit);
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="no-print sticky top-0 z-40 border-b border-ink/10 bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6f221f]">
              Class prototype · Not a court website · Not legal advice
            </p>
            <NavLink to="/" className="font-serif text-xl font-semibold text-ink no-underline">
              Court Document Validator
            </NavLink>
          </div>
          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <Button variant="exit" onClick={quickExit} aria-describedby="exit-hint">
              Quick exit
            </Button>
            <p className="text-center text-xs font-medium text-[#3d3832] sm:text-right">
              Press Esc to leave quickly.
            </p>
          </div>
        </div>
        <p id="exit-hint" className="sr-only">
          Leaves this page immediately and clears the practice answers in this tab. Press Escape to
          leave quickly.
        </p>
        <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap gap-2 px-4 pb-3">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              replace
              className={({ isActive }) =>
                cn(
                  "rounded-full px-3 py-2 text-sm font-semibold min-h-11 inline-flex items-center",
                  isActive ? "bg-pine text-white" : "bg-white text-ink border border-ink/10",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
      <footer className="no-print mx-auto max-w-5xl px-4 pb-10 text-sm text-[#3d3832]">
        <p>
          Team 7 · Northeastern AI for Impact · Practice tool for Indiana form PO-0100. Nothing you
          type is saved or sent. Quick exit replaces this page.
        </p>
      </footer>
    </div>
  );
}
