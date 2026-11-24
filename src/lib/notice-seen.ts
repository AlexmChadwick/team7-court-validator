/** Remembers that the "Before you start" notice was read, so it shows once per browser. Quick exit clears it with all other keys. */
export const NOTICE_SEEN_KEY = "po-checker:notice-seen";

export function readNoticeSeen(storage: Pick<Storage, "getItem"> | undefined = safeLocal()): boolean {
  try {
    return storage?.getItem(NOTICE_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeNoticeSeen(storage: Pick<Storage, "setItem"> | undefined = safeLocal()): void {
  try {
    storage?.setItem(NOTICE_SEEN_KEY, "1");
  } catch {
    // Storage can be blocked. The notice then shows on the next load, which is the safe direction.
  }
}

function safeLocal(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
