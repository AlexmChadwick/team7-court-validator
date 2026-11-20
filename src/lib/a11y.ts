import { useEffect, useRef } from "react";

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

export function useFocusHeading(key: string, focusOnMount = false) {
  const ref = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const mount = first.current;
    if (mount) first.current = false;
    if (mount && !focusOnMount) return;
    focusForReader(ref.current);
    window.scrollTo({ top: 0 });
  }, [key, focusOnMount]);
  return ref;
}
