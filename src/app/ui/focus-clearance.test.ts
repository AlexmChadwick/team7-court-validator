import { afterEach, describe, expect, it, vi } from "vitest";
import { LIFETIME_MS, watchFocusClearance } from "./focus-clearance";

function setup(hasScrollEnd: boolean) {
  const document = new EventTarget();
  const window = Object.assign(new EventTarget(), { scrollY: 0 });
  if (hasScrollEnd) Object.assign(document, { onscrollend: null });
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", window);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));

  const check = vi.fn();
  const stop = watchFocusClearance(check);
  return {
    check,
    stop,
    focus(target: EventTarget) {
      const event = new Event("focusin");
      Object.defineProperty(event, "target", { value: target });
      document.dispatchEvent(event);
    },
    scrollEnd() {
      document.dispatchEvent(new Event("scrollend"));
    },
    input(type: string, key?: string) {
      window.dispatchEvent(Object.assign(new Event(type), { key }));
    },
    frame(y = window.scrollY) {
      window.scrollY = y;
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback(0));
    },
    pending: () => frames.size,
    /** Holds the page still until the watcher lets go. */
    settle() {
      for (let index = 0; index < 40 && frames.size > 0; index++) {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(0));
      }
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("focus clearance", () => {
  it("checks on the next frame and once when the focus scroll ends, then leaves later scrolling alone", () => {
    const tracker = setup(true);
    const first = new EventTarget();
    const second = new EventTarget();
    tracker.focus(first);
    expect(tracker.check).not.toHaveBeenCalled();
    tracker.frame(40);
    tracker.scrollEnd();
    tracker.scrollEnd();
    tracker.settle();
    expect(tracker.pending()).toBe(0);
    // A scrollbar drag or a script scroll later must not pull the page back to the focused control.
    tracker.scrollEnd();
    tracker.scrollEnd();
    tracker.focus(second);
    tracker.frame();
    const firstCalls = tracker.check.mock.calls.filter(([target]) => target === first).length;
    expect(firstCalls).toBeGreaterThanOrEqual(3);
    expect(tracker.check.mock.calls.at(-1)).toEqual([second]);
    tracker.stop();
  });

  it("stops watching when the page never moved after focus", () => {
    const tracker = setup(true);
    tracker.focus(new EventTarget());
    for (let index = 0; index < 9; index++) tracker.frame(0);
    tracker.settle();
    expect(tracker.pending()).toBe(0);
    tracker.scrollEnd();
    expect(tracker.check).toHaveBeenCalledTimes(2);
    tracker.stop();
  });

  it.each([["wheel"], ["touchmove"], ["pointerdown"], ["keydown", "PageDown"]])("releases the target on %s", (type, key?: string) => {
    const tracker = setup(false);
    tracker.focus(new EventTarget());
    tracker.frame();
    tracker.input("keydown", "Tab");
    expect(tracker.pending()).toBe(1);
    tracker.input(type, key);
    tracker.scrollEnd();
    expect(tracker.check).toHaveBeenCalledTimes(1);
    expect(tracker.pending()).toBe(0);
    tracker.stop();
  });

  it("checks again after four still frames in browsers without scrollend", () => {
    const tracker = setup(false);
    tracker.focus(new EventTarget());
    tracker.frame(5);
    tracker.frame(10);
    for (let index = 0; index < 3; index++) tracker.frame();
    expect(tracker.check).toHaveBeenCalledTimes(1);
    tracker.frame();
    expect(tracker.check).toHaveBeenCalledTimes(2);
    tracker.settle();
    expect(tracker.pending()).toBe(0);
    tracker.stop();
  });

  it("lets go 1.5s after focus even if something keeps scrolling the page", () => {
    vi.useFakeTimers();
    try {
      const tracker = setup(true);
      tracker.focus(new EventTarget());
      tracker.frame(1);
      // A script scrolls every frame, with instant scrolling, so each scroll ends at once and the page never holds still.
      for (let index = 2; index <= 20; index++) {
        tracker.frame(index);
        tracker.scrollEnd();
      }
      vi.advanceTimersByTime(LIFETIME_MS);
      const before = tracker.check.mock.calls.length;
      tracker.scrollEnd();
      tracker.frame(30);
      expect(tracker.check.mock.calls.length).toBe(before);
      expect(tracker.pending()).toBe(0);
      tracker.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("caps the fallback at 90 frames even if scrolling continues", () => {
    const tracker = setup(false);
    tracker.focus(new EventTarget());
    for (let index = 1; index <= 90; index++) tracker.frame(index);
    expect(tracker.check).toHaveBeenCalledTimes(2);
    tracker.settle();
    expect(tracker.pending()).toBe(0);
    tracker.stop();
  });
});
