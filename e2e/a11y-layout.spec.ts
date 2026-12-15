import AxeBuilder from "@axe-core/playwright";
import { expect, openPastIntro, test } from "./test";

/** Every redesigned screen a person can reach without a file. */
const SCREENS = [
  "/welcome",
  "/welcome/safety",
  "/welcome/start",
  "/",
  "/fill/court",
  "/fill/county-reason",
  "/fill/names",
  "/fill/address",
  "/fill/other-cases",
  "/fill/reasons",
  "/fill/acts",
  "/fill/relationship",
  "/fill/incidents",
  "/fill/incident/inc-1/when",
  "/fill/incident/inc-1/what",
  "/fill/incident/inc-1/who",
  "/fill/safety",
  "/fill/family",
  "/fill/topics",
  "/fill/sign",
  "/fill/check",
  "/fill/download",
  "/upload",
  "/help",
  "/words",
  "/about",
];

/** Screens meant to fit a laptop screen without scrolling. Lists, reading pages and Check and print may scroll. */
const FULL_SCREEN = [
  "/welcome",
  "/welcome/safety",
  "/welcome/start",
  "/",
  "/fill/court",
  "/fill/county-reason",
  "/fill/names",
  "/fill/address",
  "/fill/other-cases",
  "/fill/reasons",
  "/fill/incidents",
  "/fill/incident/inc-1/when",
  "/fill/incident/inc-1/what",
  "/fill/incident/inc-1/who",
  "/fill/safety",
  "/fill/family",
  "/fill/topics",
  "/fill/sign",
  "/upload",
];

async function open(page: import("@playwright/test").Page, path: string) {
  if (path.startsWith("/welcome")) await page.goto(path);
  else await openPastIntro(page, path);
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test.describe("accessibility", () => {
  for (const path of SCREENS) {
    test(`${path} has no serious or critical axe violations`, async ({ page }) => {
      await open(page, path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const serious = results.violations
        .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
        .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
      expect(serious).toEqual([]);
    });
  }

  test("each new screen moves focus to its heading, without a ring after a click", async ({ page }) => {
    await openPastIntro(page, "/fill/court");
    await page.getByRole("button", { name: /^Next/ }).click();
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeFocused();
    expect(await heading.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("none");
  });

  test("after a page load, the first Tab reaches the skip link", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to the question" })).toBeFocused();
  });
});

test.describe("layout", () => {
  for (const [width, height] of [
    [320, 740],
    [360, 740],
    [390, 844],
    [768, 1024],
    [844, 390],
  ]) {
    test(`nothing scrolls sideways at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const wide: string[] = [];
      for (const path of SCREENS) {
        await open(page, path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 0) wide.push(`${path} (+${overflow}px)`);
      }
      expect(wide).toEqual([]);
    });
  }

  test("one-topic screens fit a 1440x900 window without scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const tall: string[] = [];
    for (const path of FULL_SCREEN) {
      await open(page, path);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (height > 900) tall.push(`${path} (${height}px)`);
    }
    expect(tall).toEqual([]);
  });

  test("with reduced motion, panels open without animating", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPastIntro(page, "/welcome/start");
    await page.getByRole("button", { name: "I’m not sure" }).click();
    const panel = page.getByText("A photo of the paper form works.");
    await expect(panel).toBeVisible();
    expect(await panel.evaluate((element) => getComputedStyle(element.closest(".motion-fade") ?? element).animationName)).toBe("none");
  });
});

test.describe("focus ring", () => {
  // The ring is drawn outside the field (outline-offset). A container that clips, such as the old fixed-window
  // frame's overflow-x: hidden, cut its sides off. Nothing between a field and the page may clip it.
  for (const [path, label] of [
    ["/fill/incident/inc-1/what", "What did they do or say?"],
    ["/fill/names", "Your full name"],
  ] as const) {
    test(`is not clipped around "${label}"`, async ({ page }) => {
      await page.setViewportSize({ width: 1600, height: 900 });
      await openPastIntro(page, path);
      const field = page.getByLabel(label);
      await field.focus();
      const clipping = await field.evaluate((el) => {
        const found: string[] = [];
        for (let node = el.parentElement; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.overflowX !== "visible" || style.overflowY !== "visible" || style.clipPath !== "none") {
            found.push(`${node.tagName.toLowerCase()}.${String(node.className).slice(0, 60)}`);
          }
        }
        return found;
      });
      expect(clipping).toEqual([]);
    });
  }
});
