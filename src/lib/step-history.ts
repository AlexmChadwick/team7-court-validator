/**
 * One browser history entry per step of the guided form, so Back and the Android back button go to
 * the step before instead of leaving the app. An entry holds only the step number, never answers.
 */

/** The history index of the first entry this tab tagged with a step. Null until a step is pushed. */
let firstIndex: number | null = null;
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

/** Remembers where the run of step entries starts, so Quick exit can step back past all of them. */
export function noteStepPush(): number {
  const state = routerState();
  firstIndex ??= state.usr?.formStart ?? state.idx ?? 0;
  return firstIndex;
}

/** How many entries Quick exit must go back to reach the page the person came from. Zero or negative. */
function stepEntriesToUndo(): number {
  const state = routerState();
  const start = firstIndex ?? state.usr?.formStart;
  if (start === undefined) return 0;
  const here = state.idx ?? start;
  return Math.min(0, start - here);
}

/**
 * Goes back past every step entry, then runs `then` once. Falls back to running it after a short wait
 * if the browser never reports the move.
 */
export function backPastSteps(then: () => void): void {
  if (leaving) return;
  leaving = true;
  const delta = stepEntriesToUndo();
  if (delta === 0) {
    then();
    return;
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener("popstate", finish);
    then();
  };
  window.addEventListener("popstate", finish);
  window.setTimeout(finish, 400);
  window.history.go(delta);
}
