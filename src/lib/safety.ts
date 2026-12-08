export const QUICK_EXIT_URL = "https://www.weather.gov/";

export const IN_APP_NAVIGATE_OPTIONS = { replace: true } as const;

export interface QuickExitActions {
  /** Drops in-memory answers and cached results. */
  forgetState?: () => void;
  /** Drops browser storage on this origin. The checker owns every key here. */
  clearStorage?: () => void | Promise<void>;
  /** Points the current history entry at a neutral URL, so no ?sample= or step survives in it. */
  scrubHistory?: () => void;
  clearBody: () => void;
  showLeavingNote: () => void;
  replaceLocation: (url: string) => void;
}

interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}

/** Drops every IndexedDB database. A blocked or failed delete still resolves so exit can continue. */
function deleteAllIndexedDb(indexedDB: Pick<IDBFactory, "databases" | "deleteDatabase">): Promise<void> {
  return Promise.resolve(indexedDB.databases())
    .then((databases) =>
      Promise.all(
        (databases ?? []).map((entry) => {
          const name = entry.name;
          if (!name) return Promise.resolve();
          return new Promise<void>((resolve) => {
            try {
              const request = indexedDB.deleteDatabase(name);
              request.onsuccess = () => resolve();
              request.onerror = () => resolve();
              request.onblocked = () => resolve();
            } catch {
              resolve();
            }
          });
        }),
      ),
    )
    .then(() => undefined)
    .catch(() => undefined);
}

function deleteAllCaches(caches: Pick<CacheStorage, "keys" | "delete">): Promise<void> {
  return Promise.resolve(caches.keys())
    .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
    .then(() => undefined)
    .catch(() => undefined);
}

export const STORE_CLEAR_CAP_MS = 500;

/** Removes every localStorage and sessionStorage key, plus IndexedDB databases and CacheStorage keys.
 *  IndexedDB and cache cleanup is awaited, but only up to STORE_CLEAR_CAP_MS so Quick exit cannot stall. */
export async function clearOwnedStorage(
  local: StorageLike,
  session: StorageLike,
  indexedDB?: Pick<IDBFactory, "databases" | "deleteDatabase">,
  caches?: Pick<CacheStorage, "keys" | "delete">,
): Promise<void> {
  for (const store of [local, session]) {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key) keys.push(key);
    }
    for (const key of keys) store.removeItem(key);
  }
  const extras: Promise<void>[] = [];
  if (indexedDB) extras.push(deleteAllIndexedDb(indexedDB));
  if (caches) extras.push(deleteAllCaches(caches));
  if (extras.length === 0) return;
  await Promise.race([
    Promise.all(extras).then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => {
      setTimeout(resolve, STORE_CLEAR_CAP_MS);
    }),
  ]);
}

export async function executeQuickExit(actions: QuickExitActions): Promise<void> {
  // Blank the page first so IndexedDB or cache work is not visible. Cleanup must never stop the exit.
  try {
    actions.clearBody();
  } catch {
    // keep leaving
  }
  try {
    actions.showLeavingNote();
  } catch {
    // keep leaving
  }
  for (const step of [actions.forgetState, actions.clearStorage, actions.scrubHistory]) {
    try {
      await step?.();
    } catch {
      // keep leaving
    }
  }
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
  event: { key: string; isComposing?: boolean; keyCode?: number; defaultPrevented?: boolean; repeat?: boolean },
  root?: QuickExitDialogRoot | null,
): boolean {
  if (!isQuickExitEscapeKey(event.key)) {
    return false;
  }
  // Esc that ends an IME or dead-key composition, a held key, or a key another handler already used is not a
  // deliberate press. A single plain press leaves, everywhere else on the site.
  if (event.isComposing || event.keyCode === 229 || event.defaultPrevented || event.repeat) {
    return false;
  }
  return !isQuickExitBlockedByDialog(root);
}
