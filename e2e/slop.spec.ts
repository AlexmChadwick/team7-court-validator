import { expect, test } from "./test";

// Generic wording in an incident gets a worth-checking card with the phrase and a fix. A label or
// filler next to a described act is the filer's own words and gets no card. Every answer is made up.
async function fillIncident(page: import("@playwright/test").Page, what: string) {
  await page.goto("/check?step=7");
  await page.getByLabel("Date").first().fill("March 3, 2026");
  await page.getByLabel("Place").first().fill("Bus stop outside the public library in Bloomington");
  await page.getByLabel("What happened").fill(what);
  await page.getByLabel("Who was there?").fill("Rowan Example");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Back" }).click();
}

test("a template blank in What happened shows a generic-wording card with its fix", async ({ page }) => {
  await fillIncident(page, "He pushed me into the bus shelter wall and took my phone. On [insert date] he came back.");
  const card = page.locator(".flag-card").filter({ hasText: "Some wording is general, not a fact" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("“[insert date]” looks like a blank from a template.");
  await expect(card).toContainText("If you left a name out on purpose, that is fine.");
  await expect(card).toContainText("Worth checking", { ignoreCase: true });
  // The phrase and its fix are on the visible line, not only behind Details.
  await expect(card.getByText(/looks like a blank from a template\./)).toBeVisible();
});

test("a label next to a described act gets no generic-wording card", async ({ page }) => {
  await fillIncident(page, "He pushed me into the bus shelter wall and took my phone. Needless to say, he is a narcissist. He was violent.");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".flag-card").filter({ hasText: "Some wording is general, not a fact" })).toHaveCount(0);
});
