import { emptyPetition } from "../domain/petition";
import type { Petition } from "../domain/types";
import { emptyExtras, type FormExtras } from "../form/answers";

/**
 * Answers are kept in sessionStorage so a reload or a slip of the Back button does not lose them. Never in
 * localStorage: sessionStorage belongs to this tab and is gone when the tab closes. Quick exit deletes every
 * key on this origin (clearOwnedStorage in src/lib/safety.ts).
 *
 * A browser can bring a closed tab back with its sessionStorage ("Reopen closed tab"). So saved answers also
 * expire after IDLE_LIMIT_MS without a change. The open page schedules deletion, and a reload discards
 * any copy that expired while the page was closed.
 */

export const ANSWERS_KEY = "po-checker:answers";
/** Fill-out screens the person has been past, so the section list keeps its Done marks after a reload. */
export const STEPS_KEY = "po-checker:steps";
export const INTRO_KEY = "po-checker:intro";
export const IDLE_LIMIT_MS = 20 * 60 * 1000;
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
let cancelExpiry: (() => void) | undefined;

export function suspendSaving(storage = session()): void {
  suspended = true;
  cancelExpiry?.();
  removeAnswers(storage);
}

function removeAnswers(storage: StorageLike | null): void {
  try {
    storage?.removeItem(ANSWERS_KEY);
    storage?.removeItem(STEPS_KEY);
  } catch {
    // Storage is blocked. The in-memory answers can still be cleared.
  }
}

/** Uses the last change time, including when resuming saved answers after a reload. */
export function scheduleAnswerExpiry(savedAt: number, onExpire: () => void, storage = session()): () => void {
  cancelExpiry?.();
  if (suspended) return () => undefined;

  const deadline = savedAt + IDLE_LIMIT_MS;
  const expireIfDue = () => {
    // Browsers slow timers in a hidden tab, so the deadline is checked again when the tab is shown.
    if (Date.now() < deadline) return;
    cancel();
    removeAnswers(storage);
    onExpire();
  };
  const timer = setTimeout(expireIfDue, Math.max(0, deadline - Date.now()));
  const hasDocument = typeof document !== "undefined";
  if (hasDocument) document.addEventListener("visibilitychange", expireIfDue);
  const cancel = () => {
    clearTimeout(timer);
    if (hasDocument) document.removeEventListener("visibilitychange", expireIfDue);
    if (cancelExpiry === cancel) cancelExpiry = undefined;
  };
  cancelExpiry = cancel;
  return cancel;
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
}: { storage?: StorageLike | null; now?: number } = {}): Omit<SavedAnswers, "v"> | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(ANSWERS_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  const drop = () => {
    removeAnswers(storage);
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
    !Number.isFinite(saved.savedAt) ||
    now - saved.savedAt >= IDLE_LIMIT_MS ||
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
  return { petition, extras, savedAt: saved.savedAt };
}

/**
 * Keeps the list of screens the person has been past, such as "names" or "incident/inc-1/what". It holds screen
 * names only, never answers, and only while saved answers exist: it is written after the first answer, deleted
 * with the answers (idle limit, Quick exit), and ignored when there are no saved answers.
 */
export function saveVisitedSteps(keys: readonly string[], storage: StorageLike | null = session()): void {
  if (suspended || !storage) return;
  try {
    if (storage.getItem(ANSWERS_KEY) === null) return;
    storage.setItem(STEPS_KEY, JSON.stringify(keys));
  } catch {
    // Full or blocked storage: the marks stay in memory for this page.
  }
}

export function loadVisitedSteps(storage: StorageLike | null = session()): string[] {
  if (!storage) return [];
  try {
    if (storage.getItem(ANSWERS_KEY) === null) {
      storage.removeItem(STEPS_KEY);
      return [];
    }
    const parsed: unknown = JSON.parse(storage.getItem(STEPS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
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
