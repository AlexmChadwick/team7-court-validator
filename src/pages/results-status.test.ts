import { describe, expect, it } from "vitest";
import { shownCount, shownCountText } from "./results-status";

describe("shownCountText", () => {
  it("uses a singular item for one entry", () => {
    expect(shownCountText(1)).toBe("Showing 1 item.");
  });

  it("uses the plural for zero and for many", () => {
    expect(shownCountText(0)).toBe("Showing 0 items.");
    expect(shownCountText(4)).toBe("Showing 4 items.");
  });
});

describe("shownCount", () => {
  const severities = ["likely-denial", "worth-checking", "worth-checking", "info"] as const;

  it("counts every rule flag and AI suggestion under All", () => {
    expect(shownCount([...severities], 2, "all")).toBe(6);
  });

  it("adds AI suggestions only under Worth checking", () => {
    expect(shownCount([...severities], 2, "worth-checking")).toBe(4);
    expect(shownCount([...severities], 2, "likely-denial")).toBe(1);
    expect(shownCount([...severities], 2, "info")).toBe(1);
  });
});
