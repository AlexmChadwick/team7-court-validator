import { describe, expect, it } from "vitest";
import { NOTICE_SEEN_KEY, readNoticeSeen, writeNoticeSeen } from "./notice-seen";

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe("notice-seen", () => {
  it("is unseen until written, then seen", () => {
    const store = memory();
    expect(readNoticeSeen(store)).toBe(false);
    writeNoticeSeen(store);
    expect(store.getItem(NOTICE_SEEN_KEY)).toBe("1");
    expect(readNoticeSeen(store)).toBe(true);
  });
  it("treats blocked storage as unseen and does not throw", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readNoticeSeen(blocked)).toBe(false);
    expect(() => writeNoticeSeen(blocked)).not.toThrow();
  });
  it("ignores other values", () => {
    expect(readNoticeSeen({ getItem: () => "0" })).toBe(false);
  });
});
