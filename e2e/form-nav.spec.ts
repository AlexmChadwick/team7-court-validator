import { expect, test } from "./test";
import type { BrowserContext, Page } from "@playwright/test";

// Moving through the guided form: Enter, the browser Back button, tab titles, and links from findings.
// Every answer here is made up. Nothing leaves the machine.
const PREVIOUS = "https://previous.example/";
const LONG_COURT = "Marion Superior Court Division 16 Civil and Criminal Joint Division of the County";

async function offline(context: BrowserContext) {
  await context.route(PREVIOUS, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Previous site</p>" }));
  await context.route("https://www.weather.gov/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Weather</p>" }));
}

const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
// On a phone the step list is folded away, so open it first.
async function goToStep(page: Page, name: RegExp) {
  const folded = page.locator("details:not([open]) > summary").filter({ hasText: /^All steps/ });
  if (await folded.isVisible()) await folded.click();
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name }).click();
}
const next = (page: Page) => page.getByRole("button", { name: /^(Continue|Go to download)$/ }).click();

test("masks a witness name repeated in incident text before posting the review", async ({ page }) => {
  let payload = "";
  await page.route("**/api/review", (route) => {
    const raw = route.request().postData() ?? route.request().postDataBuffer()?.toString("utf8") ?? "";
    const text = raw ? (JSON.parse(raw).text ?? "") : "";
    if (text) payload = text;
    return route.fulfill({
      json: { status: "ok", model: "mock-reviewer", suggestions: [], disclaimer: "AI clarity suggestions." },
    });
  });
  await page.goto("/check?step=7");
  await page.getByLabel("Who was there?").fill("Veloura Winn");
  await page.getByLabel("What happened").fill("My sister veloura watched as he blocked the doorway and grabbed my wrist.");
  await goToStep(page, /^13\. Review$/);
  await expect(page.getByText("No AI suggestions beyond the rule checks.")).toBeVisible({ timeout: 90_000 });
  await expect.poll(() => payload, { timeout: 20_000 }).toContain("People present: listed");
  expect(payload).toContain("[REDACTED]");
  expect(payload).not.toMatch(/veloura|winn/i);
});

for (const [label, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["390 wide", { width: 390, height: 844 }],
] as const) {
  test.describe(`moving through the form, ${label}`, () => {
    test.use({ viewport });

    test("Enter in a text field does not move to the next step, the Continue button does", async ({ page, context }) => {
      await offline(context);
      await page.goto("/check");
      const court = page.getByLabel("Name of the court");
      await court.fill("Monroe Circuit");
      await court.press("Enter");
      await expect(h1(page, "Where will you file?")).toBeVisible();
      await page.getByLabel("County where you will file").press("Enter");
      await expect(h1(page, "Where will you file?")).toBeVisible();
      await expect(court).toHaveValue("Monroe Circuit");
      await next(page);
      await expect(h1(page, "You and the respondent")).toBeVisible();
    });

    test("Enter in a textarea adds a line break", async ({ page, context }) => {
      await offline(context);
      await page.goto("/check");
      await goToStep(page, /^8\. What happened$/);
      const what = page.getByLabel("What happened").first();
      await what.fill("first");
      await what.press("Enter");
      await what.pressSequentially("second");
      await expect(what).toHaveValue("first\nsecond");
      await expect(h1(page, "What happened?")).toBeVisible();
    });

    test("browser Back and Forward walk the steps and keep the answers", async ({ page, context }) => {
      await offline(context);
      await page.goto(PREVIOUS);
      await page.goto("/check");
      await page.getByLabel("Name of the court").fill("Zorvath Circuit");
      await next(page);
      await page.getByLabel("Your full name").fill("Rowan Example");
      await next(page);
      await expect(h1(page, "Why are you asking for protection?")).toBeVisible();

      await page.goBack();
      await expect(h1(page, "You and the respondent")).toBeVisible();
      await expect(page.getByLabel("Your full name")).toHaveValue("Rowan Example");
      await page.goBack();
      await expect(h1(page, "Where will you file?")).toBeVisible();
      await expect(page.getByLabel("Name of the court")).toHaveValue("Zorvath Circuit");
      await page.goForward();
      await expect(h1(page, "You and the respondent")).toBeVisible();

      // The step list jumps are steps in history too.
      await goToStep(page, /^14\. Download$/);
      await expect(h1(page, "Download your PO-0100")).toBeVisible();
      await page.goBack();
      await expect(h1(page, "You and the respondent")).toBeVisible();
      await page.goBack();
      // WebKit reports a same-document Back before the router has drawn, so wait for each step.
      await expect(h1(page, "Where will you file?")).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(PREVIOUS);
    });

    test("the tab title names the step", async ({ page, context }) => {
      await offline(context);
      await page.goto("/check");
      await expect(page).toHaveTitle("Where will you file? (step 1 of 14) · Fill out your petition · Petition Checker");
      await next(page);
      await expect(page).toHaveTitle("You and the respondent (step 2 of 14) · Fill out your petition · Petition Checker");
      await page.goBack();
      await expect(page).toHaveTitle(/^Where will you file\? \(step 1 of 14\)/);
      await goToStep(page, /^13\. Review$/);
      await expect(h1(page, "Review your answers")).toBeVisible();
      await expect(page).toHaveTitle(/^Review your answers \(step 13 of 14\)/);
    });

    test("Quick exit after several steps leaves, wipes, and Back never returns to the form", async ({ page, context }) => {
      await offline(context);
      await page.goto(PREVIOUS);
      await page.goto("/check");
      await page.getByLabel("Name of the court").fill("Zorvath Circuit");
      await next(page);
      await page.getByLabel("Your full name").fill("Rowan Example");
      await next(page);
      await next(page);
      await expect(h1(page, "How do you know the respondent?")).toBeVisible();
      await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
      await expect(page).toHaveURL("https://www.weather.gov/");
      await page.goBack();
      await expect(page).toHaveURL(PREVIOUS);
      await expect(page.locator("body")).not.toContainText(/Rowan|Zorvath/);
    });

    test("repeated Esc after a reload skips the form history", async ({ page, context }) => {
      await offline(context);
      await page.goto(PREVIOUS);
      await page.goto("/check");
      await next(page);
      await next(page);
      await page.reload();
      await expect(h1(page, "Why are you asking for protection?")).toBeVisible();
      await page.locator("h1").click();
      await page.evaluate(() => {
        for (let press = 0; press < 3; press += 1) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
        }
      });
      await expect(page).toHaveURL("https://www.weather.gov/");
      await page.goBack();
      await expect(page).toHaveURL(PREVIOUS);
    });

    test("a finding links to its question and marks it", async ({ page, context }) => {
      await offline(context);
      await page.goto("/check");
      const field = page.getByLabel("Name of the court");
      await field.fill(LONG_COURT);
      // WebKit at 390 sometimes applies fill without a bubbling input, so the step
      // would not be marked attempted and aria-invalid would stay unset.
      await field.dispatchEvent("input");
      await expect(field).toHaveAttribute("aria-invalid", "true");
      const flagId = await page.locator('[id^="flag-court-name-overflow"]').getAttribute("id");
      await expect(field).toHaveAttribute("aria-describedby", new RegExp(flagId ?? "missing"));
      await expect(page.getByRole("region", { name: "Checks for this step" }).getByRole("link", { name: "Go to this question" })).toHaveCount(0);

      await goToStep(page, /^14\. Download$/);
      await expect(page.getByRole("heading", { name: /things to fix first/ })).toBeVisible();
      await page.locator("#flag-court-name-overflow").getByRole("link", { name: "Go to this question" }).click();
      await expect(h1(page, "Where will you file?")).toBeVisible();
      await expect(page.getByLabel("Name of the court")).toBeFocused();
      await expect(page.getByLabel("Name of the court")).toHaveValue(LONG_COURT);

      await goToStep(page, /^13\. Review$/);
      await page.getByRole("link", { name: "Open the printable results" }).click();
      await expect(page.locator("#flag-court-name-overflow")).toBeVisible();
      await page.getByRole("link", { name: "Edit answers" }).click();
      await expect(h1(page, "Review your answers")).toBeVisible();
    });

    test("the download is held back when a one-line field cannot fit", async ({ page, context }) => {
      await offline(context);
      await page.goto("/check");
      await page.getByLabel("Name of the court").fill(LONG_COURT);
      await goToStep(page, /^14\. Download$/);
      await expect(page.getByRole("heading", { name: /things to fix first/ })).toBeVisible();
      await expect(page.getByText("The court name is too long to fit on the form").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Download filled PO-0100" })).toHaveCount(0);
    });
  });
}

test("adding or removing another case keeps keyboard focus in the case list", async ({ page, context }) => {
  await offline(context);
  await page.goto("/check?step=4");
  const otherCases = page.getByRole("group", { name: /Is there any other court case/ });
  await otherCases.getByRole("radio", { name: "Yes" }).check();
  await page.getByRole("button", { name: "Add another case" }).press("Enter");
  const caseTwo = page.getByRole("group", { name: "Case 2" });
  await expect(caseTwo.getByLabel("Case name")).toBeFocused();
  await caseTwo.getByRole("button", { name: "Remove case 2" }).press("Enter");
  await expect(page.getByRole("group", { name: "Case 1" }).getByLabel("Case name")).toBeFocused();
});
