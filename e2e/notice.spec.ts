import { expect, test } from "@playwright/test";

const dialogName = "Before you start";

test.describe("first-load notice", () => {
  test("shows on load, with the right wording, and no old banner", async ({ page }) => {
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toContainText("not an official Indiana court site");
    await expect(dialog).toContainText("the filled PDF is made on this device");
    await expect(dialog).toContainText("Answers leave this device only when the review runs on Results or on the form's Review step");
    await expect(dialog).toContainText("does not give legal advice");
    await expect(dialog).toContainText("county clerk");
    await expect(page.locator("div[inert] > p").filter({ hasText: "Not an official court site" })).toHaveCount(0);
  });

  test("moves focus into the dialog, traps Tab, and blocks the page behind it", async ({ page }) => {
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: dialogName });
    const button = dialog.getByRole("button", { name: "I understand, continue" });
    await expect(button).toBeFocused();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true);
    // The page behind is inert, so clicks and Tab cannot reach it.
    await expect(page.locator("div[inert]")).toHaveCount(1);
  });

  test("Esc does not dismiss it, it is Quick exit", async ({ page, context }) => {
    await context.route("https://www.weather.gov/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
    );
    await page.goto("/");
    const continueButton = page.getByRole("button", { name: "I understand, continue" });
    await expect(continueButton).toBeFocused();
    await continueButton.press("Escape");
    await expect(page).toHaveURL("https://www.weather.gov/");
  });

  test("the button dismisses it, the page works, and nothing is stored", async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("div[inert]")).toHaveCount(0);
    await page.getByRole("contentinfo").getByRole("link", { name: "Upload a finished petition" }).click();
    await expect(page).toHaveURL(/\/#check-file$/);
    await expect(page.getByLabel("Petition file")).toBeVisible();
    expect(await page.evaluate(() => [Object.keys(localStorage), sessionStorage.length, document.cookie])).toEqual([[], 0, ""]);
    expect(await context.cookies()).toEqual([]);
  });

  test("closing the notice with the mouse leaves no focus ring on the page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.locator("main")).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("main")!).boxShadow)).toBe("none");
  });

  test("waits for the notice before automatically reviewing the guided form", async ({ page }) => {
    const requests: string[] = [];
    await page.route("**/api/review", (route) => {
      requests.push(route.request().postData() ?? "");
      return route.fulfill({
        json: {
          status: "ok",
          model: "mock-reviewer",
          suggestions: [],
          disclaimer: "These are AI suggestions about clarity from Petition Checker.",
        },
      });
    });
    await page.goto("/check?sample=morgan&step=12");
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toContainText("a redacted copy goes to an outside AI service");
    await expect(page.locator("main h1")).toHaveText("Review your answers");
    expect(requests).toHaveLength(0);

    await dialog.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.getByText("No AI suggestions beyond the rule checks.")).toBeVisible({ timeout: 90_000 });
    expect(requests).toHaveLength(1);
    const body = JSON.parse(requests[0]);
    expect(Object.keys(body)).toEqual(["text"]);
    expect(body.text).toContain("[REDACTED]");
    expect(body.text).not.toMatch(/Morgan|Sam Patel|Oak Street|Petitioner:|Respondent:|Other case:/i);
    await expect(page.getByText("These are AI suggestions about clarity from Petition Checker.")).toBeVisible();
  });

  test("locks background scrolling and restores it after close", async ({ page }) => {
    await page.goto("/");
    await expect.poll(() => page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow])).toEqual([
      "hidden",
      "hidden",
    ]);
    await page.mouse.wheel(0, 800);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect.poll(() => page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow])).toEqual([
      "",
      "",
    ]);
  });

  test("shows again after a reload because nothing is remembered, and the footer reopens it with the keyboard", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("dialog", { name: dialogName })).toBeVisible();
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const again = page.getByRole("contentinfo").getByRole("button", { name: /Read .Before you start. again/ });
    await again.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "I understand, continue" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("returns focus to the footer button after a footer reopen is dismissed, and to main on first load", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await expect(page.locator("main")).toBeFocused();
    const again = page.getByRole("contentinfo").getByRole("button", { name: /Read .Before you start. again/ });
    await again.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: dialogName })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(again).toBeFocused();
    await expect(page.locator("main")).not.toBeFocused();
  });

  test("shows again after Quick exit clears storage", async ({ page, context }) => {
    await context.route("https://www.weather.gov/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "I understand, continue" }).click();
    await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
    await expect(page).toHaveURL("https://www.weather.gov/");
    await page.goto("/");
    await expect(page.getByRole("dialog", { name: dialogName })).toBeVisible();
  });
});
