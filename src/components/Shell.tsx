import { NavLink, Outlet } from "react-router-dom";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { cn } from "../lib/cn";
import { usePetition } from "../state/store";
import { ChatWidget } from "./ChatWidget";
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
  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="no-print border-b border-ink/20 bg-white">
        <p className="bg-navy px-4 py-2 text-center text-sm text-white">
          Practice tool by Northeastern AI for Impact, Team 7. Not an official court site.
        </p>
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <NavLink to="/" className="text-xl font-semibold text-navy no-underline">
            Court Document Validator
          </NavLink>
          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <Button variant="exit" onClick={quickExit} aria-describedby="exit-hint">
              Quick exit
            </Button>
            <p id="exit-hint" className="text-center text-xs text-[#3d4551] sm:text-right">
              Press Esc to leave quickly. Leaves this page and clears answers in this tab.
            </p>
          </div>
        </div>
        <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap gap-x-1 px-4">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              replace
              className={({ isActive }) =>
                cn(
                  "inline-flex min-h-11 items-center border-b-4 px-3 text-sm font-semibold",
                  isActive ? "border-pine text-navy" : "border-transparent text-ink",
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
      <footer className="no-print border-t border-ink/20 bg-white">
        <div className="mx-auto grid max-w-5xl gap-2 px-4 py-6 text-sm leading-relaxed text-[#3d4551]">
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
