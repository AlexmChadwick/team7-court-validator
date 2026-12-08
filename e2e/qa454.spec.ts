import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// QA-20261119-454: both Help links on guided results keep the way back, and the results page has one live region for
// loading, completion, fallback notes and filters.

const LONG_COURT = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";

async function goToCheck(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const allSteps = page.getByRole("button", { name: /All steps/ });
  const mobile = await allSteps.isVisible();
  if (mobile) await allSteps.click();
  const nav = page.getByRole(mobile ? "dialog" : "navigation", { name: "Your petition" });
  await nav.getByRole("button", { name: /Check and print/ }).click();
  await nav.getByRole("button", { name: /^Check(?: \(.*\))?$/ }).click();
}

async function openGuidedResults(page: Page) {
  await page.goto("/fill/court");
  await page.getByLabel("Name of the court").fill(LONG_COURT);
  await goToCheck(page);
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

for (const label of ["Get help", "Talk with an advocate"]) {
  test(`${label} restores the selected results filter and keyboard focus`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openGuidedResults(page);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const filter = page.getByRole("button", { name: "Worth checking", exact: true });
    await filter.click();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    const visible = page.locator(".flag-card:visible");
    const cards = await visible.evaluateAll((elements) => elements.map(({ id }) => id));
    const length = await page.evaluate(() => history.length);
    const entry = label === "Get help" ? page.getByRole("banner").getByRole("link", { name: label, exact: true }) : page.getByRole("main").getByRole("link", { name: label, exact: true });
    await entry.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole("heading", { name: "Get help from a person" })).toBeFocused();
    expect(await page.evaluate(() => history.length)).toBe(length);
    const back = page.getByRole("link", { name: "Back to your results" });
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/results$/);
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(entry).toBeFocused();
    expect(await visible.evaluateAll((elements) => elements.map(({ id }) => id))).toEqual(cards);
    await expect(page.locator("#flag-court-name-overflow")).toBeAttached();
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


test("a review finishing after filtering uses the same status, even after tapping the AI panel", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/review", async (route) => {
    await held;
    await route.fulfill({ json: { status: "ok", model: "test", suggestions: [], disclaimer: "Test review." } });
  });
  try {
    await page.goto("/results?sample=morgan");
    await page.getByRole("button", { name: "Worth checking", exact: true }).click();
    await expect(page.getByTestId("results-status")).toHaveText(/^Showing \d+ items?\.$/);
    await page.getByRole("heading", { name: "AI review", exact: true }).click();
    expect(await liveRegions(page)).toHaveLength(1);
    release();
    await expect(page.getByTestId("results-status")).toContainText("AI review finished", { timeout: 90_000 });
    expect(await liveRegions(page)).toHaveLength(1);
  } finally {
    release();
  }
});

test("a late privacy warning is announced after a filter pick", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/models/rampart-edge/**", async (route) => {
    await held;
    await route.abort();
  });
  try {
    await openGuidedResults(page);
    await page.getByRole("button", { name: "Worth checking", exact: true }).click();
    await expect(page.getByTestId("results-status")).toHaveText(/^Showing \d+ items?\.$/);
    release();
    await expect(page.getByText(/so some names may still show/).last()).toBeVisible();
    await expect(page.getByTestId("results-status")).toContainText("some names may still show");
    expect(await liveRegions(page)).toHaveLength(1);
  } finally {
    release();
  }
});
