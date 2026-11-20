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
    const { BACK_PAST_STEPS_FALLBACK_MS, backPastSteps } = await import("./step-history");
    const then = vi.fn();
    backPastSteps(then);
    backPastSteps(then);
    backPastSteps(then);
    expect(go).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledWith(-3);
    const w = (globalThis as unknown as { window: { setTimeout: ReturnType<typeof vi.fn> } }).window;
    expect(w.setTimeout).toHaveBeenCalledWith(expect.any(Function), BACK_PAST_STEPS_FALLBACK_MS);
    expect(BACK_PAST_STEPS_FALLBACK_MS).toBeGreaterThanOrEqual(2000);
  });

  it("runs the exit straight away, each time, when there are no step entries to undo", async () => {
    const go = stubWindow({ idx: 2 });
    const { backPastSteps } = await import("./step-history");
    const then = vi.fn();
    backPastSteps(then);
    backPastSteps(then);
    expect(go).not.toHaveBeenCalled();
    expect(then).toHaveBeenCalledTimes(2);
  });

  it("can leave twice: the guard resets after the popstate path and after the timeout fallback", async () => {
    const go = stubWindow({ idx: 5, usr: { formStep: 3, formStart: 2 } });
    const w = (globalThis as unknown as { window: { addEventListener: ReturnType<typeof vi.fn>; setTimeout: ReturnType<typeof vi.fn> } }).window;
    const { backPastSteps } = await import("./step-history");
    const then = vi.fn();
    backPastSteps(then);
    backPastSteps(then);
    expect(go).toHaveBeenCalledTimes(1);
    (w.addEventListener.mock.calls[0][1] as () => void)();
    expect(then).toHaveBeenCalledTimes(1);
    backPastSteps(then);
    expect(go).toHaveBeenCalledTimes(2);
    (w.setTimeout.mock.calls[1][0] as () => void)();
    expect(then).toHaveBeenCalledTimes(2);
    backPastSteps(then);
    expect(go).toHaveBeenCalledTimes(3);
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
