/**
 * One browser history entry per step of the guided form, so Back and the Android back button go to
 * the step before instead of leaving the app. An entry holds only the step number, never answers.
 * Plus one extra entry pushed when the site opens (markEntry), so Quick exit can leave from the entry the site was
 * opened on. Limits: docs/KNOWN-LIMITATIONS.md.
 */

let leaving = false;

interface RouterState {
  idx?: number;
  usr?: { formStep?: unknown; formStart?: number } | null;
}

function routerState(): RouterState {
  return (window.history.state ?? {}) as RouterState;
}

export function stepOfEntry(state: unknown): number | null {
  const value = ((state ?? {}) as RouterState).usr?.formStep;
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/**
 * The history index where the run of step entries containing this entry starts. Read from the entry
 * itself, never cached, so a later form visit or a non-form page can not inherit an old start.
 */
export function noteStepPush(): number {
  const state = routerState();
  return state.usr?.formStart ?? state.idx ?? 0;
}

/** Marks the entry the site was opened on ("landing") and the copy pushed above it ("entry"). */
export const ENTRY_MARK = "poCheckerEntry";

/**
 * The lowest history index this page can go back to without loading again: the landing entry when the site was
 * opened, or the entry it was reloaded on. Null until markEntry runs.
 */
let firstIndex: number | null = null;

/**
 * Runs once when the site opens, on any route, before the router starts. The entry it opened on becomes the
 * landing: the app pushes one copy of it (same URL, same state, plus a mark) and works from there, so Quick exit can
 * go back to the landing and replace it with the exit site, and Back from the exit site then goes to the page the
 * person came from. The router's state format (idx, key, usr) is kept: the landing gets index 0 and the copy 1, as
 * the router would number them. A reload, or coming Back into the site, already has an index and pushes nothing.
 */
export function markEntry(): void {
  if (firstIndex !== null) return;
  const history = window.history;
  const state = history.state as (RouterState & Record<string, unknown>) | null;
  if (state && (typeof state.idx === "number" || state[ENTRY_MARK])) {
    firstIndex = typeof state.idx === "number" ? state.idx : 0;
    return;
  }
  try {
    history.replaceState({ ...state, idx: 0, [ENTRY_MARK]: "landing" }, "");
    history.pushState({ ...state, idx: 1, [ENTRY_MARK]: "entry" }, "", window.location.href);
    firstIndex = 0;
  } catch {
    // A browser that refuses (Safari limits how often a page may change history): leave as before.
    firstIndex = null;
  }
}

/** How many entries Quick exit must go back to reach the page the person came from. Zero or negative. */
function stepEntriesToUndo(): number {
  const state = routerState();
  // Back to the landing entry, past every screen and step this page pushed since it opened.
  if (firstIndex !== null && typeof state.idx === "number") return Math.min(0, firstIndex - state.idx);
  if (stepOfEntry(state) === null) return 0;
  const start = state.usr?.formStart ?? state.idx;
  if (start === undefined || state.idx === undefined) return 0;
  return Math.min(0, start - state.idx);
}

/** True while Quick exit walks back through the form's history entries, so nothing animates on the way out. */
export function isLeaving(): boolean {
  return leaving;
}

/** If popstate never arrives, leave after this wait so Quick exit cannot get stuck. */
export const BACK_PAST_STEPS_FALLBACK_MS = 2000;

/**
 * Goes back past every step entry, to the landing entry when markEntry ran, then runs `then` once (which
 * replaces that entry with the exit site). Falls back to running it after a wait
 * if the browser never reports the move. The wait is long enough that a slow WebKit popstate is
 * not treated as a missing event, which would leave form entries in history.
 */
export function backPastSteps(then: () => void): void {
  if (leaving) return;
  leaving = true;
  const delta = stepEntriesToUndo();
  if (delta === 0) {
    leaving = false;
    then();
    return;
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener("popstate", finish);
    leaving = false;
    then();
  };
  window.addEventListener("popstate", finish);
  window.setTimeout(finish, BACK_PAST_STEPS_FALLBACK_MS);
  window.history.go(delta);
}
