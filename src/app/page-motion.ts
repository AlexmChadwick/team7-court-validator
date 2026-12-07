import { SEQUENCES } from "./paths";

/**
 * How the screen moves when the person goes from one screen to another (Material's transition patterns):
 *  - "forward" and "back": the next or previous step of a sequence slides in from that side.
 *  - "fade": somewhere unrelated, such as Home to Help, fades through.
 * null: no motion, such as a change that stays on the same screen.
 */
export type PageMotion = "forward" | "back" | "fade";

interface Place {
  pathname: string;
  state?: unknown;
}

function areaOf(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

/** The step number a fill-out screen's history entry carries (see FillShell). */
function stepOf(state: unknown): number | null {
  const step = (state as { formStep?: unknown } | null | undefined)?.formStep;
  return typeof step === "number" ? step : null;
}

function trim(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
}

export function pageMotionBetween(from: Place, to: Place): PageMotion | null {
  const a = trim(from.pathname);
  const b = trim(to.pathname);
  if (a === b) return null;
  if (areaOf(a) !== areaOf(b)) return "fade";
  if (areaOf(a) === "fill") {
    const i = stepOf(from.state);
    const j = stepOf(to.state);
    if (i === null || j === null || i === j) return null;
    return j > i ? "forward" : "back";
  }
  // The fill-out flow's order depends on the answers, so it is read from the step numbers above instead.
  for (const sequence of SEQUENCES) {
    const i = sequence.indexOf(a);
    const j = sequence.indexOf(b);
    if (i >= 0 && j >= 0) return j > i ? "forward" : "back";
  }
  return "fade";
}
