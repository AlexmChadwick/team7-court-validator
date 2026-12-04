import { expect, test } from "./test";

// Meeting follow-up, Dec 3: an upload shows every result at once, grouped like the end-of-form review,
// after the AI review answers. If the AI review fails, the rule results still show with a short note.

async function uploadCasey(page: import("@playwright/test").Page) {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
  await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 150_000 });
  await page.getByRole("button", { name: "Run the check" }).click();
  await expect(page).toHaveURL(/\/results/);
}

test("upload results wait for the AI review, then show grouped findings together", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/review", async (route) => {
    await gate;
    return route.fulfill({
      json: {
        status: "ok",
        model: "mock-reviewer",
        suggestions: [
          {
            incident: 1,
            category: "vague",
            issue: "The description does not say what happened.",
            why: "A judge needs specific acts.",
            questionToAskYourself: "What did the person do?",
            source: "indiana-code",
          },
        ],
        disclaimer: "These are AI suggestions about clarity from Petition Checker.",
      },
    });
  });
  await uploadCasey(page);
  const loading = page.getByTestId("results-loading");
  await expect(loading).toBeVisible();
  await expect(loading).toContainText("Checking your petition");
  await expect(page.locator(".flag-card")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Summary" })).toHaveCount(0);
  release();
  await expect(loading).toBeHidden({ timeout: 30_000 });
  await expect(page.locator(".flag-card").first()).toBeVisible();
  const groups = page.locator('[data-testid^="group-"]');
  expect(await groups.count()).toBeGreaterThan(0);
  await expect(groups.first().getByRole("heading", { level: 3 })).toHaveText(/\(\d+\)$/);
  await expect(page.getByText("These are AI suggestions about clarity from Petition Checker.")).toBeVisible();
});

test("upload results still show the rule findings with a short note when the AI review fails", async ({ page }) => {
  await page.route("**/api/review", (route) => route.fulfill({ status: 502, contentType: "text/plain", body: "Bad gateway" }));
  await uploadCasey(page);
  await expect(page.getByText("Clarity review unavailable", { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("results-loading")).toHaveCount(0);
  await expect(page.locator(".flag-card").first()).toBeVisible();
  await expect(page.locator('[data-testid^="group-"]').first()).toBeVisible();
});

test("sample results use the same groups", async ({ page }) => {
  await page.goto("/results?sample=riley");
  await expect(page.locator(".flag-card").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-testid^="group-"]').first()).toBeVisible();
});
