import { useEffect } from "react";
import { type QuickExitDialogRoot, shouldTriggerQuickExitOnKeydown } from "./safety";

export function useQuickExitKeyboard(onQuickExit: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!shouldTriggerQuickExitOnKeydown(event, document as QuickExitDialogRoot)) {
        return;
      }
      event.preventDefault();
      onQuickExit();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onQuickExit]);
}
