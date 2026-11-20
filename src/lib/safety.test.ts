import { describe, expect, it, vi } from "vitest";
import {
  IN_APP_NAVIGATE_OPTIONS,
  QUICK_EXIT_URL,
  clearOwnedStorage,
  executeQuickExit,
  isQuickExitBlockedByDialog,
  shouldTriggerQuickExitOnKeydown,
} from "./safety";

describe("quick exit", () => {
  it("replaces the location with the weather service URL", () => {
    const replaceLocation = vi.fn();
    executeQuickExit({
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
  it("forgets state, clears storage, and blanks the history entry before replacing the location", () => {
    const order: string[] = [];
    executeQuickExit({
      forgetState: () => order.push("forget"),
      clearStorage: () => order.push("storage"),
      scrubHistory: () => order.push("scrub"),
      clearBody: () => order.push("body"),
      showLeavingNote: () => order.push("note"),
      replaceLocation: () => order.push("leave"),
    });
    expect(order).toEqual(["forget", "storage", "scrub", "body", "note", "leave"]);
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

  it("still leaves when a cleanup step throws", () => {
    const replaceLocation = vi.fn();
    executeQuickExit({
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
});

describe("in-app navigation", () => {
  it("uses history replace so back does not walk through each app page", () => {
    expect(IN_APP_NAVIGATE_OPTIONS.replace).toBe(true);
  });
});
