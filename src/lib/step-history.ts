/**
 * One browser history entry per step of the guided form, so Back and the Android back button go to
 * the step before instead of leaving the app. An entry holds only the step number, never answers.
 */

export interface StepState {
  formStep: number;
}

/** The history index of the first entry this tab tagged with a step. Null until a step is pushed. */
let firstIndex: number | null = null;

interface RouterState {
  idx?: number;
  usr?: { formStep?: unknown } | null;
}

function routerState(): RouterState {
  return (window.history.state ?? {}) as RouterState;
}

export function stepOfEntry(state: unknown): number | null {
  const value = ((state ?? {}) as RouterState).usr?.formStep;
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/** Remembers where the run of step entries starts, so Quick exit can step back past all of them. */
export function noteStepPush(): void {
  firstIndex ??= routerState().idx ?? 0;
}

/** How many entries Quick exit must go back to reach the page the person came from. Zero or negative. */
export function stepEntriesToUndo(): number {
  if (firstIndex === null) return 0;
  const here = routerState().idx ?? firstIndex;
  return Math.min(0, firstIndex - here);
}

/**
 * Goes back past every step entry, then runs `then` once. Falls back to running it after a short wait
 * if the browser never reports the move.
 */
export function backPastSteps(then: () => void): void {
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
