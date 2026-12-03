import { expect, test } from "./test";

// Indiana stakeholder feedback, Dec 3: plain words instead of "file", a privacy and safety line near the top,
// and a short card for testers.

test("home has a safety cue before the two choices and a privacy note after them", async ({ page }) => {
  await page.goto("/");
  const safety = page.getByTestId("safety-note");
  await expect(safety).toHaveText("Safety: use a safe device. Quick exit leaves fast.");
  const privacy = page.getByTestId("privacy-note");
  await expect(privacy).toHaveText("Private: no account. This site does not keep your answers. The review gets only a redacted copy.");
  await expect(privacy).not.toContainText(/nothing is saved|erase/i);
  const safetyBox = await safety.boundingBox();
  const cardBox = await page.getByRole("button", { name: /Upload a finished petition/ }).boundingBox();
  expect(safetyBox!.y).toBeLessThan(cardBox!.y);
  await expect(page.getByRole("button", { name: "Quick exit" }).first()).toBeVisible();
});

test("home and results do not use filing jargon", async ({ page }) => {
  await page.goto("/");
  const home = await page.locator("main").innerText();
  expect(home).not.toMatch(/before you file|we file nothing|file it\b/i);
  await expect(page.locator("main header").first()).toContainText("You turn it in yourself.");
  await page.goto("/about");
  await page.getByRole("link", { name: "Try a fictional example" }).click();
  await expect(page.getByRole("heading", { name: "Before you give it to the court" })).toBeVisible();
  const results = await page.locator("main").innerText();
  expect(results).not.toMatch(/before you file\b|Before you file\b/);
});

test("/test shows the tester card with the address, the either/or choice and made-up names", async ({ page }) => {
  await page.goto("/test");
  await expect(page.getByRole("heading", { level: 1, name: "For testers" })).toBeVisible();
  const card = page.getByTestId("tester-card");
  await expect(card.getByRole("link", { name: "https://po-checker.chadwicklabs.com" })).toHaveAttribute(
    "href",
    "https://po-checker.chadwicklabs.com",
  );
  await expect(card).toContainText("Use made-up names and details, not real ones.");
  await expect(card).toContainText("upload a finished petition (PDF, JPG, or PNG) or answer the questions. You do not need to do both.");
  await expect(card.getByRole("listitem")).toHaveCount(10);
  await expect(page).toHaveTitle(/^For testers/);
});

test("footer links to the tester card, and the card is not on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("tester-card")).toHaveCount(0);
  await page.getByRole("contentinfo").getByRole("link", { name: "For testers" }).click();
  await expect(page).toHaveURL(/\/test$/);
  await expect(page.getByRole("heading", { level: 1, name: "For testers" })).toBeVisible();
});

test("map form says optional fields can be left blank", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByLabel("Website (optional: you can leave it blank)")).toBeVisible();
});
