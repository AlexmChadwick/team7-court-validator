import { readFileSync } from "node:fs";
import { CLEAR_STORY, expect, fillCompletePetition, next, openPastIntro, test } from "./test";

test.describe("filling out a petition", () => {
  test("every screen, then the official form downloads with the answers on it", async ({ page }) => {
    await fillCompletePetition(page);
    await expect(page.getByRole("heading", { level: 1, name: "Nothing to fix before you print" })).toBeVisible();
    for (const section of ["Court and names", "Why you’re asking", "How you know them", "What happened", "What you’re asking for"]) {
      await expect(page.getByRole("navigation", { name: "Your petition" }).getByRole("button", { name: new RegExp(`${section}.*Done`) })).toBeVisible();
    }
    await next(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    expect(download.suggestedFilename()).toBe("PO-0100-petition.pdf");
    const bytes = readFileSync(await download.path());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    await expect(page.getByText("Saved as PO-0100-petition.pdf.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "What to do next" })).toBeVisible();
  });

  test("checks wait until the person leaves the answer", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await expect(page.getByText("is blank")).toHaveCount(0);
    await page.getByLabel("Their full legal name").focus();
    await page.getByLabel("Their age").focus();
    await expect(page.getByText("Add their name", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Their full legal name")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("a vague story gets a card, and a clear one says so", async ({ page }) => {
    await openPastIntro(page, "/fill/incidents");
    await next(page);
    await next(page);
    const story = page.getByLabel("What did they do or say?");
    await story.fill("He was mean and scary.");
    await story.blur();
    await expect(story).toHaveAttribute("aria-invalid", "true");
    await page.getByRole("button", { name: "Why this matters" }).click();
    await expect(page.getByText("PO-0102", { exact: false }).first()).toBeVisible();
    await story.fill(CLEAR_STORY);
    await expect(page.getByText("This says clearly what happened.")).toBeVisible();
    await expect(story).not.toHaveAttribute("aria-invalid", "true");
  });

  test("Fix this opens the answer with its check showing, and Back returns", async ({ page }) => {
    await fillCompletePetition(page);
    await page.goto("/fill/names");
    await page.getByLabel("Their age").fill("");
    await page.goto("/fill/check");
    const item = page.getByRole("listitem").filter({ hasText: "Add their age" });
    await item.getByRole("button", { name: "Fix this" }).click();
    await expect(page).toHaveURL(/\/fill\/names$/);
    await expect(page.getByRole("heading", { level: 1, name: "Who is this petition about?" })).toBeFocused();
    await expect(page.getByText("Add their age, if you know it")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/fill\/check$/);
  });

  test("browser Back and Forward move between screens, and the tab title names the screen", async ({ page }) => {
    await openPastIntro(page, "/fill");
    await page.getByLabel("County").selectOption("Monroe");
    await next(page);
    await expect(page).toHaveTitle(/^Why this county/);
    await page.goBack();
    await expect(page).toHaveURL(/\/fill\/court$/);
    await expect(page.getByLabel("County")).toHaveValue("Monroe");
    await page.goForward();
    await expect(page).toHaveURL(/\/fill\/county-reason$/);
  });

  test("a topic that applies adds its screen, and turning it off drops its requests", async ({ page }) => {
    await openPastIntro(page, "/fill/topics");
    await page.getByLabel("We have children together").check();
    await next(page);
    await expect(page.getByRole("heading", { level: 1, name: "What do you want for your children?" })).toBeVisible();
    await page.getByLabel("Pay child support").check();
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByLabel("We have children together").uncheck();
    await next(page);
    await expect(page).toHaveURL(/\/fill\/sign$/);
    await page.goto("/fill/check");
    await page.goto("/fill/topics");
    await page.getByLabel("We have children together").check();
    await next(page);
    await expect(page.getByLabel("Pay child support")).not.toBeChecked();
  });

  test("the section list shows each step, folds incidents, and jumps to any step", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    const nav = page.getByRole("navigation", { name: "Your petition" });
    await expect(nav.getByRole("button", { name: "Who it’s about" })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("button", { name: /^Next: Mailing address/ })).toBeVisible();
    await nav.getByRole("button", { name: /Mailing address/ }).click();
    await expect(page).toHaveURL(/\/fill\/address$/);
    await nav.getByRole("button", { name: /What happened/ }).click();
    await nav.getByRole("button", { name: /Incident 1/ }).click();
    await nav.getByRole("button", { name: /Who was there/ }).click();
    await expect(page).toHaveURL(/\/fill\/incident\/inc-1\/who$/);
    await expect(nav.getByRole("button", { name: "Who was there" })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("button", { name: /^Next: How you know/ })).toBeVisible();
  });

  test("Fix this on a check about the incidents as a set shows that check above the list, with its source", async ({ page }) => {
    await fillCompletePetition(page);
    await page.goto("/fill/reasons");
    await page.getByLabel("Domestic or family violence").uncheck();
    await page.getByLabel("Stalking").check();
    await page.goto("/fill/check");
    const item = page.getByRole("listitem").filter({ hasText: "Stalking needs at least two incidents" });
    await item.getByRole("button", { name: "Fix this" }).click();
    await expect(page).toHaveURL(/\/fill\/incidents$/);
    const main = page.getByRole("main");
    await expect(main.getByText("Stalking needs at least two incidents")).toBeVisible();
    await main.getByRole("button", { name: "Why this matters" }).first().click();
    await expect(main.getByText("two (2) or more incidents", { exact: false }).first()).toBeVisible();
  });

  test("the section list keeps its Done marks after a reload and a visit to the printable results", async ({ page }) => {
    await fillCompletePetition(page);
    const nav = page.getByRole("navigation", { name: "Your petition" });
    const courtDone = nav.getByRole("button", { name: /Court and names.*Done/ });
    await expect(courtDone).toBeVisible();
    await page.reload();
    await expect(courtDone).toBeVisible();
    await page.goto("/results");
    await page.goto("/fill/check");
    await expect(courtDone).toBeVisible();
    await expect(nav.getByRole("button", { name: /What happened.*Done/ })).toBeVisible();
  });

  test("adding an incident opens its first screen", async ({ page }) => {
    await openPastIntro(page, "/fill/incidents");
    await page.getByRole("button", { name: "Add another incident" }).click();
    await expect(page.getByText("Incident 2, part 1 of 3")).toBeVisible();
  });
});
