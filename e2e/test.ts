import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

export { expect };

/** After a file is chosen, skip the optional AI prompt, confirm the read, and wait for results. */
export async function finishUpload(page: Page, timeout = 150_000) {
  const skip = page.getByRole("button", { name: "Use what we read here" });
  const run = page.getByRole("button", { name: "Run the check" });
  await expect(skip.or(run)).toBeVisible({ timeout });
  if (await skip.isVisible()) await skip.click();
  await expect(run).toBeVisible({ timeout: 30_000 });
  await run.click();
  await expect(page).toHaveURL(/\/results$/, { timeout: 30_000 });
}

/**
 * Same as Playwright's test, but the first-load notice is dismissed whenever it appears, so
 * existing flows (including reloads and later page.goto calls) are not blocked by it.
 * Every /api/** request is aborted unless a spec routes it itself (later routes win), so no spec can
 * reach the network by accident. notice.spec.ts uses the plain Playwright test on purpose.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route("**/api/**", (route) => route.abort("blockedbyclient"));
    await use(context);
  },
  page: async ({ page }, use) => {
    const notice = page.getByRole("dialog", { name: "Before you start" });
    await page.addLocatorHandler(notice, async (dialog) => {
      // A short timeout so a stalled dismiss fails fast instead of eating the 180s test budget.
      // A native click avoids Playwright's pointer/stability wait, which can hang in WebKit when
      // this dialog remounts (React Strict Mode) while the handler is mid-click.
      const button = dialog.getByRole("button", { name: "I understand, continue" });
      await button.waitFor({ state: "visible", timeout: 5_000 });
      await button.evaluate((el) => {
        if (el instanceof HTMLElement) el.click();
      });
    });
    await use(page);
  },
});
