import { useEffect, useRef } from "react";
import { useNavigationType } from "react-router-dom";

export function usePageTitle(title: string, active = true): void {
  useEffect(() => {
    if (!active) return;
    document.title = `${title} · Petition Checker`;
  }, [title, active]);
}

// Whether the last thing the person did was a key press. A browser may draw the focus ring on a
// heading that a script focuses as the page loads, even though no one pressed a key.
let lastInputWasKeyboard = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", () => (lastInputWasKeyboard = true), true);
  document.addEventListener("pointerdown", () => (lastInputWasKeyboard = false), true);
}

/**
 * Moves focus so a screen reader starts at this element. The ring shows only when the move
 * followed a key press; index.css hides it for elements marked data-focus-quiet.
 */
export function focusForReader(element: HTMLElement | null): void {
  if (!element) return;
  if (lastInputWasKeyboard) element.removeAttribute("data-focus-quiet");
  else element.setAttribute("data-focus-quiet", "");
  element.addEventListener("blur", () => element.removeAttribute("data-focus-quiet"), { once: true });
  element.focus();
}

export function useFocusHeading(key: string, focusOnMount = false, active = true) {
  const ref = useRef<HTMLHeadingElement>(null);
  const navigationType = useNavigationType();
  const navigationOnMount = useRef(navigationType);
  const first = useRef(true);
  useEffect(() => {
    if (!active) return;
    const mount = first.current;
    if (mount) first.current = false;
    // A link or in-app redirect can mount a new route even when its heading key never changes.
    if (mount && !focusOnMount && navigationOnMount.current === "POP") return;
    const apply = () => {
      focusForReader(ref.current);
      window.scrollTo({ top: 0 });
    };
    apply();
    // Closing the first-load notice focuses main on the next frame, and WebKit can drop a
    // scripted heading focus during a heavy route paint. Re-apply once those have run.
    if (!focusOnMount) return;
    const retry = window.requestAnimationFrame(() => {
      const el = ref.current;
      if (el && document.activeElement !== el) apply();
    });
    return () => window.cancelAnimationFrame(retry);
  }, [key, focusOnMount, active]);
  return ref;
}
