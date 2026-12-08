import { expect, openPastIntro, test } from "./test";
import type { Locator, Page } from "@playwright/test";

/**
 * QA-465 blocker 5: in the fixed frame nothing on Home may be cut off. Each control must be reachable with the mouse
 * wheel alone (no keyboard), which is what a pointer user at 320x568, a phone, or 200% zoom has.
 */
const SIZES: Array<[string, number, number, number]> = [
  ["320x568", 320, 568, 100],
  ["390x844", 390, 844, 100],
  ["1440x900 at 200% text", 1440, 900, 200],
  ["720x450 (1440x900 at 200% zoom)", 720, 450, 100],
  ["1280x720", 1280, 720, 100],
];

async function reachable(page: Page, target: Locator): Promise<boolean> {
  return target.evaluate((element) => {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return false;
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const hit = document.elementFromPoint(x, y);
    return !!hit && (element === hit || element.contains(hit));
  });
}

for (const [label, width, height, percent] of SIZES) {
  test(`Home: every control can be reached by wheel scrolling at ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openPastIntro(page, "/");
    if (percent !== 100) await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
    await expect(page.locator("main h1").first()).toBeVisible();
    const controls = [
      page.getByRole("link", { name: "Check a petition you filled out" }),
      page.getByRole("link", { name: "Fill out your petition" }),
      page.getByRole("navigation", { name: "More" }).getByRole("link").first(),
      page.getByRole("navigation", { name: "More" }).getByRole("link").last(),
    ];
    for (const control of controls) {
      await page.mouse.move(Math.round(width / 2), Math.round(height / 2));
      let ok = false;
      for (let wheel = 0; wheel < 40 && !ok; wheel += 1) {
        ok = await reachable(page, control);
        if (!ok) {
          await page.mouse.wheel(0, 200);
          await page.waitForTimeout(60);
        }
      }
      expect(ok, `${await control.innerText()} at ${label}`).toBe(true);
      // Back to the top for the next control, still by wheel.
      for (let wheel = 0; wheel < 40; wheel += 1) await page.mouse.wheel(0, -400);
      await page.waitForTimeout(100);
    }
    const root = await page.evaluate(() => {
      const scroller = document.scrollingElement ?? document.documentElement;
      return scroller.scrollWidth - innerWidth;
    });
    expect(root, "no sideways scroll").toBeLessThanOrEqual(1);
  });
}

test("Home still fits without scrolling at normal sizes", async ({ page }) => {
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await openPastIntro(page, "/");
    await expect.poll(() => page.evaluate(() => (document.scrollingElement ?? document.documentElement).scrollHeight - innerHeight), { message: `${width}x${height}` }).toBeLessThanOrEqual(1);
  }
});
