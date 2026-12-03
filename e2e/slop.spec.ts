import { expect, test } from "./test";

// Generic wording in an incident gets a worth-checking card with the phrase and a fix. Every answer is made up.
test("a label and filler in What happened show a generic-wording card with fixes", async ({ page }) => {
  await page.goto("/check?step=7");
  await page.getByLabel("Date").first().fill("March 3, 2026");
  await page.getByLabel("Place").first().fill("Bus stop outside the public library in Bloomington");
  await page
    .getByLabel("What happened")
    .fill("He pushed me into the bus shelter wall and took my phone. Needless to say, he is a narcissist.");
  await page.getByLabel("Who was there?").fill("Rowan Example");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  const card = page.locator(".flag-card").filter({ hasText: "Some wording is general, not a fact" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("“he is a narcissist” is a label, not a fact.");
  await expect(card).toContainText("Say what the person did or said that made you use this word.");
  await expect(card).toContainText("“Needless to say” adds words but no facts.");
  await expect(card).toContainText("Worth checking", { ignoreCase: true });
  // The phrase and its fix are on the visible line, not only behind Details.
  await expect(card.getByText(/is a label, not a fact\./)).toBeVisible();
});
