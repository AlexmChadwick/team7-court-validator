import type { Page } from "@playwright/test";
import { EXIT_URL, expect, openPastIntro, test } from "./test";

// The rest of the suite runs with reduced motion (playwright.config.ts). These run with motion on.
test.use({ contextOptions: { reducedMotion: "no-preference" } });

/**
 * Starts recording which properties begin a transition on elements matching a selector. Events, not a look at
 * what is running, so a slow machine can't miss a transition that has already finished.
 */
async function recordTransitions(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const seen: string[] = [];
    (window as unknown as { transitionsSeen: string[] }).transitionsSeen = seen;
    document.addEventListener("transitionrun", (event) => {
      if ((event.target as Element).matches(selector)) seen.push(event.propertyName);
    });
  }, selector);
  return () => page.evaluate(() => (window as unknown as { transitionsSeen: string[] }).transitionsSeen);
}

test.describe("motion", () => {
  test("a disclosure grows open, and while it closes it is out of reach before it goes", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    const button = page.getByRole("button", { name: "I’m not sure" });
    const seen = await recordTransitions(page, ".v2-collapse");
    await button.click();
    await expect.poll(seen).toEqual(expect.arrayContaining(["grid-template-rows", "opacity"]));
    await expect(page.locator(".v2-collapse")).toHaveAttribute("data-phase", "open");
    await button.click();
    await expect(page.locator(".v2-collapse")).toHaveAttribute("inert", "");
    await expect(page.locator(".v2-collapse")).toHaveCount(0);
  });

  test("the phone sheet slides up, and Esc still closes it first and then leaves at once", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPastIntro(page, "/fill/names");
    const seen = await recordTransitions(page, "dialog.sheet");
    await page.getByRole("button", { name: /All steps/ }).click();
    await expect.poll(seen).toContain("transform");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Your petition" })).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL, { timeout: 1_000 });
  });

  test("Quick exit doesn't wait for anything to finish moving", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    await page.getByRole("button", { name: "I’m not sure" }).click();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL, { timeout: 1_000 });
  });

  test("the next step's segment fills from the left", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    const seen = await recordTransitions(page, "button[aria-haspopup] span.absolute");
    await page.getByRole("button", { name: /^Next/ }).click();
    await expect.poll(seen).toContain("transform");
  });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("panels open and close at once, with nothing left behind", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    const button = page.getByRole("button", { name: "I’m not sure" });
    const seen = await recordTransitions(page, ".v2-collapse");
    await button.click();
    await expect(page.getByText("If you wrote your answers")).toBeVisible();
    await button.click();
    await expect(page.locator(".v2-collapse")).toHaveCount(0);
    expect(await seen()).toEqual([]);
  });
});
