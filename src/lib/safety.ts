export const QUICK_EXIT_URL = "https://www.weather.gov/";

export const IN_APP_NAVIGATE_OPTIONS = { replace: true } as const;

export interface QuickExitActions {
  /** Drops in-memory answers and cached results. */
  forgetState?: () => void;
  /** Points the current history entry at a neutral URL, so no ?sample= or step survives in it. */
  scrubHistory?: () => void;
  clearBody: () => void;
  showLeavingNote: () => void;
  replaceLocation: (url: string) => void;
}

export function executeQuickExit(actions: QuickExitActions): void {
  // Cleanup must never stop the exit itself.
  for (const step of [actions.forgetState, actions.scrubHistory]) {
    try {
      step?.();
    } catch {
      // keep leaving
    }
  }
  actions.clearBody();
  actions.showLeavingNote();
  actions.replaceLocation(QUICK_EXIT_URL);
}

export function isQuickExitEscapeKey(key: string): boolean {
  return key === "Escape";
}

export type QuickExitDialogRoot = {
  querySelector: (selector: string) => Element | null;
};

export function isQuickExitBlockedByDialog(root?: QuickExitDialogRoot | null): boolean {
  if (!root) {
    return false;
  }
  return Boolean(root.querySelector('dialog[open], [role="dialog"]:not([data-notice])'));
}

export function shouldTriggerQuickExitOnKeydown(
  event: { key: string },
  root?: QuickExitDialogRoot | null,
): boolean {
  if (!isQuickExitEscapeKey(event.key)) {
    return false;
  }
  return !isQuickExitBlockedByDialog(root);
}
