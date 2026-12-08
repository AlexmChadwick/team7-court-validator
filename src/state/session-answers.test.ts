import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyPetition } from "../domain/petition";
import { emptyExtras } from "../form/answers";
import {
  ANSWERS_KEY,
  IDLE_LIMIT_MS,
  INTRO_KEY,
  introSeen,
  loadAnswers,
  markIntroSeen,
  saveAnswers,
  scheduleAnswerExpiry,
  suspendSaving,
} from "./session-answers";

afterEach(() => vi.useRealTimers());

function memory() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function answers(name = "Jordan Ellis") {
  return { petition: { ...emptyPetition(), petitionerName: name }, extras: emptyExtras() };
}

describe("saved answers", () => {
  it("come back after a reload in the same tab", () => {
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage, now: 1000 });
    expect(loadAnswers({ storage, now: 2000 })?.petition.petitionerName).toBe("Jordan Ellis");
  });

  it("are deleted on read at the idle limit", () => {
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage, now: 0 });
    expect(loadAnswers({ storage, now: IDLE_LIMIT_MS })).toBeNull();
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
  });

  it("are deleted when the saved copy is damaged or from another version", () => {
    for (const raw of ["{not json", JSON.stringify({ v: 99, savedAt: 0, petition: {} }), JSON.stringify(null)]) {
      const storage = memory();
      storage.setItem(ANSWERS_KEY, raw);
      expect(loadAnswers({ storage, now: 1 })).toBeNull();
      expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    }
  });

  it("fill in fields added since they were saved", () => {
    const storage = memory();
    storage.setItem(ANSWERS_KEY, JSON.stringify({ v: 1, savedAt: 0, petition: { petitionerName: "A" }, extras: {} }));
    const loaded = loadAnswers({ storage, now: 1 });
    expect(loaded?.petition.incidents.length).toBeGreaterThan(0);
    expect(loaded?.extras).toEqual(emptyExtras());
  });

  it("go on working in memory when storage is blocked", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    const { petition, extras } = answers();
    expect(() => saveAnswers(petition, extras, { storage })).not.toThrow();
    expect(loadAnswers({ storage })).toBeNull();
    expect(introSeen(storage)).toBe(false);
    expect(() => markIntroSeen(storage)).not.toThrow();
  });
});

describe("answer expiry timer", () => {
  it("is 20 minutes, as the intro says", () => {
    expect(IDLE_LIMIT_MS).toBe(20 * 60 * 1000);
  });

  it("clears answers when a hidden tab is shown again after the deadline", () => {
    vi.useFakeTimers();
    // These tests run in node, so stand in a document that can dispatch the tab-shown event.
    const tab = new EventTarget();
    vi.stubGlobal("document", tab);
    const storage = memory();
    const onExpire = vi.fn();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage });
    scheduleAnswerExpiry(Date.now(), onExpire, storage);

    // The browser held the timer back while the tab was hidden, so the clock moved on without it firing.
    vi.setSystemTime(Date.now() + IDLE_LIMIT_MS + 1000);
    expect(onExpire).not.toHaveBeenCalled();
    tab.dispatchEvent(new Event("visibilitychange"));
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    expect(onExpire).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("deletes stored answers and clears memory at the deadline after the last change", () => {
    vi.useFakeTimers();
    const storage = memory();
    const onExpire = vi.fn();
    const first = answers();
    saveAnswers(first.petition, first.extras, { storage });
    scheduleAnswerExpiry(Date.now(), onExpire, storage);

    vi.advanceTimersByTime(IDLE_LIMIT_MS / 2);
    const changed = answers("Jordan Smith");
    saveAnswers(changed.petition, changed.extras, { storage });
    scheduleAnswerExpiry(Date.now(), onExpire, storage);

    vi.advanceTimersByTime(IDLE_LIMIT_MS - 1);
    expect(storage.items.has(ANSWERS_KEY)).toBe(true);
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("uses the original deadline after a reload", () => {
    vi.useFakeTimers();
    const storage = memory();
    const { petition, extras } = answers();
    const savedAt = Date.now();
    saveAnswers(petition, extras, { storage, now: savedAt });
    const onExpire = vi.fn();
    const cancel = scheduleAnswerExpiry(savedAt, onExpire, storage);

    vi.advanceTimersByTime(IDLE_LIMIT_MS / 2);
    cancel();
    const restored = loadAnswers({ storage });
    expect(restored?.savedAt).toBe(savedAt);
    scheduleAnswerExpiry(restored!.savedAt, onExpire, storage);

    vi.advanceTimersByTime(IDLE_LIMIT_MS / 2 - 1);
    expect(onExpire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("still clears memory when session storage is unavailable", () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    scheduleAnswerExpiry(Date.now(), onExpire, null);
    vi.advanceTimersByTime(IDLE_LIMIT_MS);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});

describe("intro flag", () => {
  it("is off until the intro is finished or skipped", () => {
    const storage = memory();
    expect(introSeen(storage)).toBe(false);
    markIntroSeen(storage);
    expect(storage.items.get(INTRO_KEY)).toBe("1");
    expect(introSeen(storage)).toBe(true);
  });
});

// Last: suspending is one-way for the life of the page.
describe("after Quick exit", () => {
  it("deletes the saved answers, cancels expiry and prevents a last render from saving again", () => {
    vi.useFakeTimers();
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage });
    const onExpire = vi.fn();
    scheduleAnswerExpiry(Date.now(), onExpire, storage);

    suspendSaving(storage);
    expect(vi.getTimerCount()).toBe(0);
    saveAnswers(petition, extras, { storage });
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    vi.advanceTimersByTime(IDLE_LIMIT_MS);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
