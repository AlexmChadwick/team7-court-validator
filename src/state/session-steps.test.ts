import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyPetition } from "../domain/petition";
import { emptyExtras } from "../form/answers";
import { ANSWERS_KEY, IDLE_LIMIT_MS, STEPS_KEY, loadVisitedSteps, saveAnswers, saveVisitedSteps, scheduleAnswerExpiry } from "./session-answers";

// In its own file: session-answers.test.ts suspends saving for the rest of its module (Quick exit tests).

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

function answers() {
  return { petition: { ...emptyPetition(), petitionerName: "Jordan Ellis" }, extras: emptyExtras() };
}

describe("visited fill-out steps", () => {
  it("come back after a reload while answers are saved", () => {
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage, now: Date.now() });
    saveVisitedSteps(["court", "names"], storage);
    expect(loadVisitedSteps(storage)).toEqual(["court", "names"]);
  });

  it("are not written before the first answer is saved", () => {
    const storage = memory();
    saveVisitedSteps(["court"], storage);
    expect(storage.items.has(STEPS_KEY)).toBe(false);
  });

  it("are dropped, not returned, when the answers are gone", () => {
    const storage = memory();
    storage.setItem(STEPS_KEY, JSON.stringify(["court"]));
    expect(loadVisitedSteps(storage)).toEqual([]);
    expect(storage.items.has(STEPS_KEY)).toBe(false);
  });

  it("are deleted with the answers at the idle limit", () => {
    vi.useFakeTimers();
    const storage = memory();
    const { petition, extras } = answers();
    const savedAt = Date.now();
    saveAnswers(petition, extras, { storage, now: savedAt });
    saveVisitedSteps(["court"], storage);
    scheduleAnswerExpiry(savedAt, () => undefined, storage);
    vi.advanceTimersByTime(IDLE_LIMIT_MS);
    expect(storage.items.has(ANSWERS_KEY)).toBe(false);
    expect(storage.items.has(STEPS_KEY)).toBe(false);
  });

  it("ignore anything but a list of names", () => {
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage, now: Date.now() });
    storage.setItem(STEPS_KEY, JSON.stringify(["court", 3, null]));
    expect(loadVisitedSteps(storage)).toEqual(["court"]);
    storage.setItem(STEPS_KEY, "not json");
    expect(loadVisitedSteps(storage)).toEqual([]);
  });
});
