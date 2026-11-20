import { afterEach, describe, expect, it, vi } from "vitest";

function stubWindow(state: unknown) {
  const go = vi.fn();
  vi.stubGlobal("window", {
    history: { state, go },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    setTimeout: vi.fn(),
  });
  return go;
}

describe("backPastSteps", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("goes back past the step entries once, however many times Quick exit is pressed", async () => {
    const go = stubWindow({ idx: 5, usr: { formStep: 3, formStart: 2 } });
    const { backPastSteps } = await import("./step-history");
    const then = vi.fn();
    backPastSteps(then);
    backPastSteps(then);
    backPastSteps(then);
    expect(go).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledWith(-3);
  });

  it("runs the exit once, straight away, when there are no step entries to undo", async () => {
    const go = stubWindow({ idx: 2 });
    const { backPastSteps } = await import("./step-history");
    const then = vi.fn();
    backPastSteps(then);
    backPastSteps(then);
    expect(go).not.toHaveBeenCalled();
    expect(then).toHaveBeenCalledTimes(1);
  });

  it("does not go back when the current entry is not a form step, even after a form visit", async () => {
    const go = stubWindow({ idx: 2, usr: { formStep: 3, formStart: 2 } });
    const { backPastSteps, noteStepPush } = await import("./step-history");
    noteStepPush();
    const w = (globalThis as unknown as { window: { history: { state: unknown } } }).window;
    w.history.state = { idx: 6, usr: null };
    const then = vi.fn();
    backPastSteps(then);
    expect(go).not.toHaveBeenCalled();
    expect(then).toHaveBeenCalledTimes(1);
  });
});
