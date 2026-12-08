import { describe, expect, it } from "vitest";
import { pageMotionBetween } from "./page-motion";

const at = (pathname: string, formStep?: number) => ({ pathname, state: formStep === undefined ? null : { formStep } });

describe("pageMotionBetween", () => {
  it("slides the fill-out steps by their order, whichever way the person goes", () => {
    expect(pageMotionBetween(at("/fill/court", 0), at("/fill/county-reason", 1))).toBe("forward");
    expect(pageMotionBetween(at("/fill/check", 20), at("/fill/names", 2))).toBe("back");
  });

  it("doesn't move a fill-out screen without a step number, or one that stays put", () => {
    expect(pageMotionBetween(at("/fill", 0), at("/fill/court"))).toBeNull();
    expect(pageMotionBetween(at("/fill/court"), at("/fill/court", 0))).toBeNull();
    expect(pageMotionBetween(at("/fill/check"), at("/fill/check/"))).toBeNull();
  });

  it("slides the intro and the upload screens in their fixed order", () => {
    expect(pageMotionBetween(at("/welcome"), at("/welcome/safety"))).toBe("forward");
    expect(pageMotionBetween(at("/welcome/start"), at("/welcome/safety"))).toBe("back");
    expect(pageMotionBetween(at("/upload"), at("/upload/confirm"))).toBe("forward");
    expect(pageMotionBetween(at("/upload/results"), at("/upload"))).toBe("back");
  });

  it("fades through to somewhere unrelated", () => {
    expect(pageMotionBetween(at("/"), at("/fill", 0))).toBe("fade");
    expect(pageMotionBetween(at("/fill/sign", 19), at("/help"))).toBe("fade");
    expect(pageMotionBetween(at("/welcome/start"), at("/"))).toBe("fade");
    expect(pageMotionBetween(at("/upload/results"), at("/fill/names", 2))).toBe("fade");
  });
});
