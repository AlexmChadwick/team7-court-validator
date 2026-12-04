import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// QA-20261119-448: the Help round trip keeps guided printable results, a second Get help keeps the way back, and an
// upload announces its finished check once.

const LONG_COURT = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";

async function goToStep(page: Page, name: RegExp) {
  const folded = page.locator("details:not([open]) > summary").filter({ hasText: /^All steps/ });
  if (await folded.isVisible()) await folded.click();
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name }).click();
}
const getHelp = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Get help" }).click();

test("Get help and Back to your results keep the guided printable results, overflow warning included", async ({ page }) => {
  await page.goto("/check");
  await page.getByLabel("Name of the court").fill(LONG_COURT);
  await goToStep(page, /^13\. Review$/);
  await page.getByRole("link", { name: "Open the printable results" }).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.locator("#flag-court-name-overflow")).toBeVisible();
  const cards = await page.locator(".flag-card").count();
  expect(cards).toBeGreaterThan(0);

  await getHelp(page);
  await expect(page).toHaveURL(/\/help$/);
  // A second tap on Get help keeps the way back.
  await getHelp(page);
  await page.getByRole("link", { name: "Back to your results" }).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.locator("#flag-court-name-overflow")).toBeVisible();
  await expect(page.locator(".flag-card")).toHaveCount(cards);
});

test("tapping Get help twice still offers Back to your petition, and history is replaced", async ({ page }) => {
  await page.goto("/");
  await page.goto("/check");
  await page.getByLabel("Name of the court").fill("Practice Court");
  const length = await page.evaluate(() => history.length);
  await getHelp(page);
  await getHelp(page);
  expect(await page.evaluate(() => history.length)).toBe(length);
  await page.getByRole("link", { name: "Back to your petition" }).click();
  await expect(page).toHaveURL(/\/check/);
  await expect(page.getByLabel("Name of the court")).toHaveValue("Practice Court");
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test("an upload announces its finished check in one live region, and filtering only after a pick", async ({ page }) => {
  await page.route("**/api/review", (route) =>
    route.fulfill({ json: { status: "ok", model: "m", suggestions: [], disclaimer: "These are AI suggestions about clarity from Petition Checker." } }),
  );
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
  await page.getByRole("button", { name: "Run the check" }).click({ timeout: 150_000 });
  await expect(page.getByTestId("results-status")).toContainText("Results are ready:", { timeout: 30_000 });
  const live = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("main [aria-live]:not([aria-live='off']), main [role='status'], main [role='alert']")]
        .filter((el) => !el.closest("[hidden]") && (el.textContent ?? "").trim().length > 0)
        .map((el) => (el.textContent ?? "").trim().slice(0, 60)),
    );
  const populated = await live();
  expect(populated, populated.join(" | ")).toHaveLength(1);
  expect(populated[0]).toContain("Results are ready:");
  const filters = page.getByRole("group", { name: "Filter flags" });
  await filters.getByRole("button").nth(1).click();
  // QA-454: the filter count speaks through the same region, so there is still one populated live region.
  await expect.poll(async () => (await live()).join(" | ")).toMatch(/^Showing \d+ items?\.$/);
});
