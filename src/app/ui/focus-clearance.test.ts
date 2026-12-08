import { afterEach, describe, expect, it, vi } from "vitest";
import { watchFocusClearance } from "./focus-clearance";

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
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("focus clearance", () => {
  it("checks on the next frame and on each scrollend until focus changes", () => {
    const tracker = setup(true);
    const first = new EventTarget();
    const second = new EventTarget();
    tracker.focus(first);
    expect(tracker.check).not.toHaveBeenCalled();
    tracker.frame();
    expect(tracker.pending()).toBe(0);
    tracker.scrollEnd();
    tracker.scrollEnd();
    tracker.focus(second);
    tracker.frame();
    expect(tracker.check.mock.calls).toEqual([[first], [first], [first], [second]]);
    tracker.stop();
  });

  it.each([["wheel"], ["touchmove"], ["keydown", "PageDown"]])("releases the target on %s", (type, key?: string) => {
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
    expect(tracker.pending()).toBe(0);
    tracker.stop();
  });

  it("caps the fallback at 90 frames even if scrolling continues", () => {
    const tracker = setup(false);
    tracker.focus(new EventTarget());
    for (let index = 1; index <= 90; index++) tracker.frame(index);
    expect(tracker.check).toHaveBeenCalledTimes(2);
    expect(tracker.pending()).toBe(0);
    tracker.stop();
  });
});
