import { Suspense, useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { focusForReader } from "../lib/a11y";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { usePetition } from "../state/store";
import { AppFrame } from "./ui/AppFrame";

/**
 * The frame for every redesigned screen: header with Quick exit, Esc as Quick exit (unless a dialog is open,
 * which the first Esc closes), and focus moved to the new screen's heading after each move between screens.
 */
export function AppShell() {
  const { quickExit } = usePetition();
  useQuickExitKeyboard(quickExit);
  const location = useLocation();
  const shownPath = useRef(location.pathname);

  useEffect(() => {
    // Only after moving to another screen. On a page load the browser starts at the top, where a reader should
    // start. Comparing paths, not counting runs, also holds when React runs the effect twice in development.
    if (shownPath.current === location.pathname) return;
    shownPath.current = location.pathname;
    window.scrollTo({ top: 0 });
    const main = document.getElementById("main");
    const heading = main?.querySelector<HTMLElement>("h1");
    if (heading && !heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    focusForReader(heading ?? main);
  }, [location.pathname]);

  return (
    <AppFrame onQuickExit={quickExit}>
      <PageErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<p role="status" className="m-0 px-10 py-8 text-body text-surface-on-variant">Loading…</p>}>
          <Outlet />
        </Suspense>
      </PageErrorBoundary>
    </AppFrame>
  );
}
