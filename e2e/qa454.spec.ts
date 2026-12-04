import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// QA-20261119-454: both Help links on guided results keep the way back, and the results page has one live region for
// loading, completion, fallback notes and filters.

const LONG_COURT = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";

async function goToStep(page: Page, name: RegExp) {
  const folded = page.locator("details:not([open]) > summary").filter({ hasText: /^All steps/ });
  if (await folded.isVisible()) await folded.click();
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name }).click();
}

async function openGuidedResults(page: Page) {
  await page.goto("/check");
  await page.getByLabel("Name of the court").fill(LONG_COURT);
  await goToStep(page, /^13\. Review$/);
  await page.getByRole("link", { name: "Open the printable results" }).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.locator("#flag-court-name-overflow")).toBeVisible();
  return page.locator(".flag-card").count();
}

/** Every live region in the page body, empty or not. */
const liveRegions = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main [aria-live]:not([aria-live='off']), main [role='status'], main [role='alert']")]
      .filter((el) => !el.closest("[hidden]"))
      .map((el) => (el.textContent ?? "").trim()),
  );

for (const [label, open] of [
  ["Get help in the header", (page: Page) => page.getByRole("banner").getByRole("link", { name: "Get help" }).click()],
  ["Talk with an advocate", (page: Page) => page.getByRole("link", { name: "Talk with an advocate" }).click()],
] as const) {
  test(`${label} on guided results offers Back to your results and keeps them, with history replaced`, async ({ page }) => {
    const cards = await openGuidedResults(page);
    const length = await page.evaluate(() => history.length);
    await open(page);
    await expect(page).toHaveURL(/\/help$/);
    expect(await page.evaluate(() => history.length)).toBe(length);
    await page.getByRole("link", { name: "Back to your results" }).click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.locator("#flag-court-name-overflow")).toBeVisible();
    await expect(page.locator(".flag-card")).toHaveCount(cards);
    expect(await page.evaluate(() => history.length)).toBe(length);
  });
}

test("guided results have one live region, and a filter pick speaks through it", async ({ page }) => {
  await openGuidedResults(page);
  expect(await liveRegions(page)).toHaveLength(1);
  await page.getByRole("group", { name: "Filter flags" }).getByRole("button").nth(1).click();
  await expect.poll(async () => (await liveRegions(page)).join(" | ")).toMatch(/^Showing \d+ items?\.$/);
});

test("when personal details cannot be hidden, the fallback note shares the one live region", async ({ page }) => {
  await page.route(/redact\/client|\/assets\/client-[^/]*\.js/, (route) => route.abort());
  await openGuidedResults(page);
  await expect(page.getByText("Personal details could not be hidden on this device.").first()).toBeVisible({ timeout: 30_000 });
  const regions = await liveRegions(page);
  expect(regions, regions.join(" | ")).toHaveLength(1);
  expect(regions[0]).toContain("Personal details could not be hidden on this device.");
});
