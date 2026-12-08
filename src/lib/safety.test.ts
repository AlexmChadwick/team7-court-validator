import { describe, expect, it, vi } from "vitest";
import {
  IN_APP_NAVIGATE_OPTIONS,
  QUICK_EXIT_URL,
  STORE_CLEAR_CAP_MS,
  clearOwnedStorage,
  executeQuickExit,
  isQuickExitBlockedByDialog,
  shouldTriggerQuickExitOnKeydown,
} from "./safety";

describe("quick exit", () => {
  it("replaces the location with the weather service URL", async () => {
    const replaceLocation = vi.fn();
    await executeQuickExit({
      clearBody: vi.fn(),
      showLeavingNote: vi.fn(),
      replaceLocation,
    });
    expect(replaceLocation).toHaveBeenCalledOnce();
    expect(replaceLocation).toHaveBeenCalledWith(QUICK_EXIT_URL);
  });

  it("triggers on Escape when no dialog is open", () => {
    const root = {
      querySelector: () => null,
    };
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape" }, root)).toBe(true);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Enter" }, root)).toBe(false);
  });

  it("ignores Escape during composition, when held, or when another handler used it", () => {
    const root = { querySelector: () => null };
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape", isComposing: true }, root)).toBe(false);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape", keyCode: 229 }, root)).toBe(false);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape", defaultPrevented: true }, root)).toBe(false);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape", repeat: true }, root)).toBe(false);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape", keyCode: 27, isComposing: false }, root)).toBe(true);
  });

  it("does not trigger on Escape when a dialog is open", () => {
    const dialog = {} as Element;
    const root = {
      querySelector: (selector: string) =>
        selector === 'dialog[open], [role="dialog"]:not([data-notice])' ? dialog : null,
    };
    expect(isQuickExitBlockedByDialog(root)).toBe(true);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape" }, root)).toBe(false);
  });

  it("treats an ARIA dialog as open while it is mounted", () => {
    const dialog = {} as Element;
    const querySelector = vi.fn((selector: string) =>
      selector.includes('[role="dialog"]') ? dialog : null,
    );
    const root = { querySelector };

    expect(isQuickExitBlockedByDialog(root)).toBe(true);
    expect(shouldTriggerQuickExitOnKeydown({ key: "Escape" }, root)).toBe(false);
    expect(querySelector).toHaveBeenCalledWith('dialog[open], [role="dialog"]:not([data-notice])');
  });
});

describe("quick exit clears state before it leaves", () => {
  it("forgets state, clears storage, and blanks the history entry before replacing the location", async () => {
    const order: string[] = [];
    await executeQuickExit({
      forgetState: () => { order.push("forget"); },
      clearStorage: () => { order.push("storage"); },
      scrubHistory: () => { order.push("scrub"); },
      clearBody: () => { order.push("body"); },
      showLeavingNote: () => { order.push("note"); },
      replaceLocation: () => { order.push("leave"); },
    });
    expect(order).toEqual(["body", "note", "forget", "storage", "scrub", "leave"]);
  });

  it("clears every key the page stored in localStorage and sessionStorage", () => {
    function memory() {
      const keys: string[] = [];
      return {
        get length() {
          return keys.length;
        },
        key: (index: number) => keys[index] ?? null,
        removeItem: (key: string) => {
          const at = keys.indexOf(key);
          if (at >= 0) keys.splice(at, 1);
        },
        set: (key: string) => keys.push(key),
      };
    }
    const local = memory();
    const session = memory();
    local.set("po-checker:draft");
    session.set("po-checker:step");
    clearOwnedStorage(local, session);
    expect(local.length).toBe(0);
    expect(session.length).toBe(0);
  });

  it("still leaves when a cleanup step throws", async () => {
    const replaceLocation = vi.fn();
    await executeQuickExit({
      forgetState: () => {
        throw new Error("boom");
      },
      scrubHistory: () => {
        throw new Error("boom");
      },
      clearBody: vi.fn(),
      showLeavingNote: vi.fn(),
      replaceLocation,
    });
    expect(replaceLocation).toHaveBeenCalledWith(QUICK_EXIT_URL);
  });

  it("deletes IndexedDB databases and CacheStorage keys", async () => {
    const deleted: string[] = [];
    const cacheKeys = ["probe-cache"];
    await clearOwnedStorage(
      { length: 0, key: () => null, removeItem: () => undefined },
      { length: 0, key: () => null, removeItem: () => undefined },
      {
        databases: async () => [{ name: "probe-db", version: 1 }],
        deleteDatabase: (name) => {
          const request = {} as IDBOpenDBRequest;
          queueMicrotask(() => {
            deleted.push(name);
            request.onsuccess?.(new Event("success") as IDBVersionChangeEvent);
          });
          return request;
        },
      },
      {
        keys: async () => cacheKeys,
        delete: async (key) => {
          const at = cacheKeys.indexOf(key);
          if (at >= 0) cacheKeys.splice(at, 1);
          return true;
        },
      },
    );
    expect(deleted).toEqual(["probe-db"]);
    expect(cacheKeys).toEqual([]);
  });

  it("caps a hung IndexedDB or cache cleanup so exit is not blocked", async () => {
    const started = Date.now();
    await clearOwnedStorage(
      { length: 0, key: () => null, removeItem: () => undefined },
      { length: 0, key: () => null, removeItem: () => undefined },
      {
        databases: () => new Promise(() => undefined),
        deleteDatabase: () => ({}) as IDBOpenDBRequest,
      },
      {
        keys: () => new Promise(() => undefined),
        delete: async () => false,
      },
    );
    expect(Date.now() - started).toBeLessThan(STORE_CLEAR_CAP_MS + 250);
  });

  it("shows the leaving note first, then awaits storage cleanup before it replaces the location", async () => {
    const order: string[] = [];
    let release: () => void = () => undefined;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const done = executeQuickExit({
      clearStorage: async () => {
        order.push("storage-start");
        await blocked;
        order.push("storage-done");
      },
      clearBody: () => { order.push("body"); },
      showLeavingNote: () => { order.push("note"); },
      replaceLocation: () => { order.push("leave"); },
    });
    await Promise.resolve();
    expect(order).toEqual(["body", "note", "storage-start"]);
    release();
    await done;
    expect(order).toEqual(["body", "note", "storage-start", "storage-done", "leave"]);
  });
});

describe("in-app navigation", () => {
  it("uses history replace so back does not walk through each app page", () => {
    expect(IN_APP_NAVIGATE_OPTIONS.replace).toBe(true);
  });
});
