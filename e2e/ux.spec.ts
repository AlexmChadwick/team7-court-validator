import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.route("**/api/**", (route) => route.abort("blockedbyclient"));
});

test("results filter hides other flags on screen and print shows them all", async ({ page }) => {
  await page.goto("/results?sample=riley");
  const cards = page.locator(".flag-card");
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();

  await page.getByRole("button", { name: "Good to know" }).click();
  const visible = await cards.evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").length);
  expect(visible).toBeLessThan(total);

  await page.emulateMedia({ media: "print" });
  const printed = await cards.evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").length);
  expect(printed).toBe(total);
  await expect(page.getByRole("button", { name: "Quick exit" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Filter flags" })).toBeHidden();
});

test("reduced motion turns off smooth scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
});
