import { emptyPetition } from "../domain/petition";
import type { Petition } from "../domain/types";
import { emptyExtras, type FormExtras } from "../form/answers";

/**
 * Answers are kept in sessionStorage so a reload or a slip of the Back button does not lose them. Never in
 * localStorage: sessionStorage belongs to this tab and is gone when the tab closes. Quick exit deletes every
 * key on this origin (clearOwnedStorage in src/lib/safety.ts).
 *
 * A browser can bring a closed tab back with its sessionStorage ("Reopen closed tab"). So saved answers also
 * expire after IDLE_LIMIT_MS without a change, and an expired copy is deleted the moment it is read.
 */

export const ANSWERS_KEY = "po-checker:answers";
export const INTRO_KEY = "po-checker:intro";
export const IDLE_LIMIT_MS = 30 * 60 * 1000;
const VERSION = 1;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface SavedAnswers {
  v: number;
  savedAt: number;
  petition: Petition;
  extras: FormExtras;
}

/** Some browsers throw on any sessionStorage access in private modes; then nothing is saved. */
function session(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Set by Quick exit so a last render cannot write answers back after storage is cleared. */
let suspended = false;

export function suspendSaving(): void {
  suspended = true;
}

export function saveAnswers(
  petition: Petition,
  extras: FormExtras,
  { storage = session(), now = Date.now() }: { storage?: StorageLike | null; now?: number } = {},
): void {
  if (suspended || !storage) return;
  const saved: SavedAnswers = { v: VERSION, savedAt: now, petition, extras };
  try {
    storage.setItem(ANSWERS_KEY, JSON.stringify(saved));
  } catch {
    // Full or blocked storage: keep going with answers in memory only.
  }
}

export function loadAnswers({
  storage = session(),
  now = Date.now(),
}: { storage?: StorageLike | null; now?: number } = {}): { petition: Petition; extras: FormExtras } | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(ANSWERS_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  const drop = () => {
    try {
      storage.removeItem(ANSWERS_KEY);
    } catch {
      // nothing more to do
    }
    return null;
  };
  let saved: Partial<SavedAnswers>;
  try {
    saved = JSON.parse(raw) as Partial<SavedAnswers>;
  } catch {
    return drop();
  }
  if (
    !saved ||
    saved.v !== VERSION ||
    typeof saved.savedAt !== "number" ||
    now - saved.savedAt > IDLE_LIMIT_MS ||
    now < saved.savedAt ||
    typeof saved.petition !== "object" ||
    saved.petition === null
  ) {
    return drop();
  }
  // Start from blank answers so a field added since the copy was saved still has a value.
  const petition = { ...emptyPetition(), ...saved.petition };
  if (!Array.isArray(petition.incidents) || petition.incidents.length === 0) petition.incidents = emptyPetition().incidents;
  const extras = { ...emptyExtras(), ...(typeof saved.extras === "object" && saved.extras ? saved.extras : {}) };
  return { petition, extras };
}

/** Whether the intro was finished or skipped in this tab. */
export function introSeen(storage: StorageLike | null = session()): boolean {
  try {
    return storage?.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen(storage: StorageLike | null = session()): void {
  try {
    storage?.setItem(INTRO_KEY, "1");
  } catch {
    // Without storage the intro shows again on the next load. That is safe.
  }
}
