import { expect, test as base } from "@playwright/test";

export { expect };

/**
 * Same as Playwright's test, but the first-load notice is dismissed whenever it appears, so
 * existing flows (including reloads and later page.goto calls) are not blocked by it.
 * notice.spec.ts uses the plain Playwright test on purpose.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addLocatorHandler(page.getByRole("dialog", { name: "Before you start" }), async (dialog) => {
      await dialog.getByRole("button", { name: "I understand, continue" }).click();
    });
    await use(page);
  },
});
