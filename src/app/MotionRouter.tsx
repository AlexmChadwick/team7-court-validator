import { addTransitionType, startTransition, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from "react-router-dom";
import { isLeaving } from "../lib/step-history";
import { pageMotionBetween } from "./page-motion";

/**
 * BrowserRouter, plus a tag on each move between screens that says how it should look: "page-forward",
 * "page-back" or "page-fade" (src/app/page-motion.ts). The <PageMotion> boundaries pick their animation by that tag,
 * and React runs it as a view transition once the new screen is ready. A move with no tag doesn't animate.
 *
 * A move that animates is a React transition; one that doesn't is a plain update (see below). The only screen
 * that loads lazily, the map, shows its own loading message either way.
 *
 * BrowserRouter can't do this itself: it starts its own transition, so nothing can tag it. The history object is
 * React Router's own (exported as UNSAFE_, so check it when upgrading React Router): the same one BrowserRouter
 * uses, so history entries keep the shape Quick exit reads (src/lib/step-history.ts).
 */
export function MotionRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }));
  const [state, setState] = useState({ action: history.action, location: history.location });
  const shown = useRef(state.location);
  const moves = useRef(0);

  useLayoutEffect(
    () =>
      history.listen(({ action, location }) => {
        // Moving again before the last move has finished: finish it now. Otherwise React waits for it, and a few
        // quick presses of Back would play one after another while the screen falls behind.
        (document as Document & { activeViewTransition?: ViewTransition | null }).activeViewTransition?.skipTransition();
        const move = ++moves.current;
        const motion = pageMotionBetween(shown.current, location);
        shown.current = location;
        if (motion === null || !mayAnimate(action)) {
          // Not a transition: React would start a view transition for any screen that comes or goes in one, even
          // with nothing to animate, and hold clicks for a frame. Quick exit and reduced motion get a plain swap.
          setState({ action, location });
          return;
        }
        const show = () =>
          startTransition(() => {
            addTransitionType(`page-${motion}`);
            setState({ action, location });
          });
        // React renders a transition started during popstate (Back, Forward) at once, without a view transition.
        // Starting it just after the event lets Back slide like the Back button on the screen does.
        // A move that comes in meanwhile wins.
        if (action === "POP") window.setTimeout(() => move === moves.current && show(), 0);
        else show();
      }),
    [history],
  );

  return (
    <Router location={state.location} navigationType={state.action} navigator={history}>
      {children}
    </Router>
  );
}

function mayAnimate(action: string): boolean {
  if (typeof document.startViewTransition !== "function") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  // Quick exit walking back through the form's steps: the person is leaving, and nothing may slow that down.
  if (isLeaving()) return false;
  // Back and Forward move, unless the browser animates them itself. Anything else moves only if the person just
  // did something: a redirect while the page loads, or one a timer started, doesn't.
  if (action === "POP") {
    // A phone's swipe back already shows its own animation; a second one would play on top of it.
    return !(window.event instanceof PopStateEvent && window.event.hasUAVisualTransition);
  }
  return navigator.userActivation?.isActive ?? true;
}
