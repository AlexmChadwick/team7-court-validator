import { afterEach, describe, expect, it, vi } from "vitest";

function stubWindow(state: unknown) {
  const go = vi.fn();
  vi.stubGlobal("window", {
    history: { state, go },
    location: { href: "https://po.example/fill/names?x=1" },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    setTimeout: vi.fn(),
  });
  return go;
}

interface StubHistory {
  state: unknown;
  replaceState: ReturnType<typeof vi.fn>;
  pushState: ReturnType<typeof vi.fn>;
}

/** replaceState and pushState that change history.state, as a browser's do. */
function addHistoryWrites(history: StubHistory): StubHistory {
  const write = (state: unknown) => {
    history.state = state;
  };
  history.replaceState = vi.fn().mockImplementation(write);
  history.pushState = vi.fn().mockImplementation(write);
  return history;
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

  it("opening the site pushes one copy of its entry, and Quick exit goes back to the entry below it", async () => {
    const go = stubWindow({ from: "elsewhere" });
    const w = (globalThis as unknown as { window: { history: StubHistory } }).window;
    const history = addHistoryWrites(w.history);
    const { ENTRY_MARK, backPastSteps, markEntry } = await import("./step-history");
    markEntry();
    markEntry();
    expect(history.replaceState).toHaveBeenCalledTimes(1);
    expect(history.replaceState).toHaveBeenCalledWith({ from: "elsewhere", idx: 0, [ENTRY_MARK]: "landing" }, "");
    expect(history.pushState).toHaveBeenCalledTimes(1);
    expect(history.pushState).toHaveBeenCalledWith({ from: "elsewhere", idx: 1, [ENTRY_MARK]: "entry" }, "", "https://po.example/fill/names?x=1");
    // Two screens later, with no form steps on the current entry.
    w.history.state = { idx: 3, key: "k3", usr: null };
    const then = vi.fn();
    backPastSteps(then);
    expect(go).toHaveBeenCalledWith(-3);
  });

  it("a reload keeps its entries: nothing is pushed, and Quick exit goes back only as far as the reload", async () => {
    const go = stubWindow({ idx: 4, key: "k4", usr: { formStep: 2, formStart: 1 } });
    const w = (globalThis as unknown as { window: { history: StubHistory } }).window;
    const history = addHistoryWrites(w.history);
    const { backPastSteps, markEntry } = await import("./step-history");
    markEntry();
    expect(history.pushState).not.toHaveBeenCalled();
    expect(history.replaceState).not.toHaveBeenCalled();
    w.history.state = { idx: 6, key: "k6", usr: { formStep: 4, formStart: 4 } };
    backPastSteps(vi.fn());
    // Entries below the reload belong to the page before it, which the browser would load again.
    expect(go).toHaveBeenCalledWith(-2);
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
