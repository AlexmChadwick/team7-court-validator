import { describe, expect, it } from "vitest";
import { emptyPetition } from "../domain/petition";
import { emptyExtras } from "../form/answers";
import { ANSWERS_KEY, IDLE_LIMIT_MS, INTRO_KEY, introSeen, loadAnswers, markIntroSeen, saveAnswers } from "./session-answers";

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

  it("are deleted, not returned, once they sit unchanged past the idle limit", () => {
    const storage = memory();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage, now: 0 });
    expect(loadAnswers({ storage, now: IDLE_LIMIT_MS + 1 })).toBeNull();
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
  it("nothing is written, so a last render cannot put answers back", async () => {
    const { suspendSaving } = await import("./session-answers");
    const storage = memory();
    suspendSaving();
    const { petition, extras } = answers();
    saveAnswers(petition, extras, { storage });
    expect(storage.items.size).toBe(0);
  });
});
