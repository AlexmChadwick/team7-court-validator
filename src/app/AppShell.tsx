import { Suspense, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { focusForReader } from "../lib/a11y";
import { useQuickExitKeyboard } from "../lib/use-quick-exit-keyboard";
import { usePetition } from "../state/store";
import { AppFrame } from "./ui/AppFrame";
import { PageMotion } from "./ui/PageMotion";

/**
 * The frame for every redesigned screen: header with Quick exit, Esc as Quick exit (unless a dialog is open,
 * which the first Esc closes), and focus moved to the new screen's heading after each move between screens.
 */
export function AppShell() {
  const { quickExit } = usePetition();
  useQuickExitKeyboard(quickExit);
  const location = useLocation();
  const shownPath = useRef(location.pathname);

  // A layout effect, so the new screen is at the top and focused before the browser captures it for the move
  // between screens (MotionRouter); a plain effect would run after the animation.
  useLayoutEffect(() => {
    // Only after moving to another screen. On a page load the browser starts at the top, where a reader should
    // start. Comparing paths, not counting runs, also holds when React runs the effect twice in development.
    if (shownPath.current === location.pathname) return;
    shownPath.current = location.pathname;
    // Instant: index.css asks for smooth scrolling, which is for links within a page, not for a new screen.
    window.scrollTo({ top: 0, behavior: "instant" });
    const main = document.getElementById("main");
    // In the fixed frame (AppFrame) the screen scrolls inside main instead of the page.
    if (main) main.scrollTop = 0;
    const returnFocus = location.state?.returnFocus;
    if (location.pathname === "/results" && (returnFocus === "header-help" || returnFocus === "results-advocate")) return;
    const heading = main?.querySelector<HTMLElement>("h1");
    if (heading && !heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    focusForReader(heading ?? main);
  }, [location.pathname, location.state]);

  return (
    <AppFrame onQuickExit={quickExit}>
      <PageErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<p role="status" className="m-0 px-10 py-8 text-body text-surface-on-variant">Loading…</p>}>
          {/* The fill-out and upload flows keep one boundary for all their screens and slide their steps
              inside it (FillShell, UploadFlow), so moving between their steps doesn't remount them. */}
          <PageMotion kind="screens" key={screenKey(location.pathname)}>
            <Outlet />
          </PageMotion>
        </Suspense>
      </PageErrorBoundary>
    </AppFrame>
  );
}

function screenKey(pathname: string): string {
  const area = pathname.split("/")[1];
  return area === "fill" || area === "upload" ? area : pathname;
}
