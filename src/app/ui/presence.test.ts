import { describe, expect, it } from "vitest";
import { mergePresence, type Shown } from "./Presence";

const on = (...keys: string[]): Shown[] => keys.map((key) => ({ key, node: `old ${key}`, leaving: false, appear: false }));
const items = (...keys: string[]) => keys.map((key) => ({ key, node: `new ${key}` }));
const summary = (shown: Shown[]) => shown.map((entry) => `${entry.key}${entry.leaving ? "-" : entry.appear ? "+" : ""}`);

describe("mergePresence", () => {
  it("keeps a check that was taken out where it was, with what it last said", () => {
    const merged = mergePresence(on("a", "b", "c"), items("a", "c"));
    expect(summary(merged)).toEqual(["a", "b-", "c"]);
    expect(merged[1]!.node).toBe("old b");
    expect(merged[0]!.node).toBe("new a");
  });

  it("puts a new check in its place in the new order", () => {
    expect(summary(mergePresence(on("a", "c"), items("a", "b", "c")))).toEqual(["a", "b+", "c"]);
    expect(summary(mergePresence(on("b"), items("a", "b")))).toEqual(["a+", "b"]);
  });

  it("swaps one check for another: the old one shrinks while the new one grows", () => {
    expect(summary(mergePresence(on("check"), items("clear")))).toEqual(["check-", "clear+"]);
  });

  it("brings back a check that comes back while it is still shrinking, instead of adding a second one", () => {
    const leaving = mergePresence(on("a", "b"), items("a"));
    expect(summary(mergePresence(leaving, items("a", "b")))).toEqual(["a", "b"]);
  });

  it("follows a new order without losing or doubling anything", () => {
    expect(summary(mergePresence(on("a", "b", "c"), items("c", "a", "b")))).toEqual(["c", "a", "b"]);
  });
});
