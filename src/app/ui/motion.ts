import { useLayoutEffect, useState } from "react";

/**
 * A duration from the motion settings in src/app/app.css, in milliseconds. 0 when the person asks for reduced
 * motion, since the settings are 0 then.
 */
export function motionMs(token: "--dur-short" | "--dur-medium" | "--dur-long"): number {
  if (typeof window === "undefined") return 0;
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const ms = Number.parseFloat(value);
  if (!Number.isFinite(ms)) return 0;
  return value.endsWith("ms") ? ms : ms * 1000;
}

/**
 * Where something that opens and closes is in its motion:
 *  - "open": open and still. Also how it starts if it is open on the first render, so nothing moves on page load.
 *  - "entering": opening.
 *  - "closing": still on the page while it closes, but out of reach (see Collapse).
 *  - "gone": closed, and not on the page at all.
 */
export type Phase = "open" | "entering" | "closing" | "gone";

/**
 * Keeps something on the page while it closes, so it can close smoothly instead of disappearing. With `appear`,
 * something that is open when it is first put on the page opens too, for things added after the page loaded.
 */
export function usePresence(
  open: boolean,
  token: Parameters<typeof motionMs>[0] = "--dur-medium",
  { appear = false }: { appear?: boolean } = {},
): Phase {
  const [phase, setPhase] = useState<Phase>(open ? (appear ? "entering" : "open") : "gone");
  const [wasOpen, setWasOpen] = useState(open);
  // Changed during render, not in an effect, so aria-expanded and the panel never disagree for a frame.
  if (open !== wasOpen) {
    setWasOpen(open);
    setPhase(open ? "entering" : "closing");
  }
  useLayoutEffect(() => {
    if (phase !== "entering" && phase !== "closing") return;
    const settled = phase === "entering" ? "open" : "gone";
    const ms = motionMs(token);
    if (ms === 0) {
      setPhase(settled);
      return;
    }
    const timer = window.setTimeout(() => setPhase(settled), ms);
    return () => window.clearTimeout(timer);
  }, [phase, token]);
  return phase;
}
