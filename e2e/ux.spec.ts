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

test.describe("Quick exit on a phone held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test("stays in reach after scrolling and while the chat sheet is open", async ({ page }) => {
    await page.goto("/results?sample=riley");
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeInViewport();

    await page.getByRole("button", { name: "Ask a question" }).click();
    const sheet = page.getByRole("region", { name: "Virtual assistant" });
    await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeInViewport();
  });
});

test("the floating desktop chat leaves Quick exit to the page header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ask a question" }).click();
  const sheet = page.getByRole("region", { name: "Virtual assistant" });
  await expect(sheet.getByRole("button", { name: "Close" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeHidden();
  await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
});
