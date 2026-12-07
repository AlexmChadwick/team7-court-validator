/**
 * One browser history entry per step of the guided form, so Back and the Android back button go to
 * the step before instead of leaving the app. An entry holds only the step number, never answers.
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

/** How many entries Quick exit must go back to reach the page the person came from. Zero or negative. */
function stepEntriesToUndo(): number {
  const state = routerState();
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
 * Goes back past every step entry, then runs `then` once. Falls back to running it after a wait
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
