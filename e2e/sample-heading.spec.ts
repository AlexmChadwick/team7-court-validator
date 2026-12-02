import { expect, test } from "./test";

test("the sample results heading never reads [REDACTED]'s sample petition", async ({ page }) => {
  for (const sample of ["dana", "riley", "casey", "morgan"]) {
    await page.goto(`/results?sample=${sample}`);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(/sample petition/i);
    // wait until names are hidden, then check
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(heading).not.toContainText("[REDACTED]");
    await expect(heading).toHaveText(/^(Sample petition|\S+ sample petition)$/i);
  }
});
