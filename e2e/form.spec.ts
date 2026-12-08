import { expect, test } from "./test";
import type { BrowserContext, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";

// The guided PO-0100 form, end to end. Every name, place, and number here is made up.
// Nothing leaves the machine: the exit page, the "previous site", and every /api call are answered here.
const PREVIOUS = "https://previous.example/";

async function offline(context: BrowserContext) {
  await context.route(PREVIOUS, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Previous site</p>" }));
  await context.route("https://www.weather.gov/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Weather</p>" }));
}

async function noSideScroll(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(wide, `side scroll on ${await page.locator("h1").innerText()}`).toBe(false);
}

async function next(page: Page, title: string) {
  await noSideScroll(page);
  await page.getByRole("button", { name: /^(Continue|Go to download)$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

const stepChecks = (page: Page) => page.getByRole("region", { name: "Checks for this step" });

async function fillPetition(page: Page) {
  await page.goto("/check");
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
  await expect(page.getByText("Fill out your petition · Step 1 of 14")).toBeVisible();
  await page.getByLabel("Which county's court will get your petition?").selectOption("Monroe");
  await page.getByLabel("Name of the court").fill("Monroe Circuit");
  // A live check on the step goes away once the answer is there.
  await expect(stepChecks(page).getByRole("heading", { name: "None of the three county reasons is marked" })).toBeVisible();
  await page.getByRole("checkbox", { name: /^I live in this county/ }).check();
  await expect(stepChecks(page).getByRole("heading", { name: "None of the three county reasons is marked" })).toHaveCount(0);

  await next(page, "You and the respondent");
  await page.getByLabel("Your full name").fill("Rowan Example");
  await page.getByLabel("The respondent's full legal name").fill("Avery Sample");
  await page.getByRole("checkbox", { name: /^This is the respondent's correct legal name/ }).check();
  await page.getByLabel(/How old is the respondent/).fill("41");

  await next(page, "Why are you asking for protection?");
  await page.getByRole("checkbox", { name: /^Stalking/ }).check();

  await next(page, "How do you know the respondent?");
  await page.getByRole("radio", { name: /^None of these/ }).check();
  await page.getByRole("radio", { name: "The respondent has committed stalking against me" }).check();

  await next(page, "Other court cases and school");
  await page.getByRole("group", { name: /Paragraph 4/ }).getByRole("radio", { name: "No", exact: true }).check();
  await page.getByRole("group", { name: /same school/ }).getByRole("radio", { name: "No", exact: true }).check();

  await next(page, "Your public mailing address");
  await page.getByRole("group", { name: /comfortable with the public/ }).getByRole("radio", { name: "Yes", exact: true }).check();
  await page.getByLabel("Paragraph 6. Public mailing address, line 1").fill("PO Box 0000");
  await page.getByLabel("Line 2").fill("Bloomington, IN 47400");

  await next(page, "What has the respondent done?");
  await page.getByRole("checkbox", { name: "Committed stalking against me" }).check();

  await next(page, "What happened?");
  const incidents = [
    ["March 3, 2026", "about 5:40 p.m.", "Bus stop outside the public library in Bloomington", "Avery followed me from the library to the bus stop and stood close behind me. I was frightened."],
    ["March 9, 2026", "about 7:15 a.m.", "Parking lot of my workplace in Bloomington", "Avery was waiting next to my car and said Avery knew my schedule. I was afraid to leave work."],
  ] as const;
  for (const [index, [date, time, place, what]] of incidents.entries()) {
    if (index > 0) await page.getByRole("button", { name: "Add another incident" }).click();
    const card = page.locator("article").nth(index);
    await card.getByLabel("Date").fill(date);
    await card.getByLabel("Time of day").fill(time);
    await card.getByLabel("Place").fill(place);
    await card.getByLabel("What happened").fill(what);
    await card.getByLabel("Who was there?").fill("Rowan Example, Avery Sample");
    await card.getByRole("radio", { name: "I was there" }).check();
  }

  await next(page, "Orders to keep you safe");
  await page.getByRole("checkbox", { name: "Order the respondent not to harass, annoy, call, or contact me" }).check();
  await next(page, "Your home, things, and animals");
  await next(page, "Children, money, weapons, and phones");
  await next(page, "Swear to the facts");
  await expect(page.getByText(/penalties for perjury/)).toHaveCount(1);
  await page.getByRole("radio", { name: "I know them myself (a.)" }).check();
  await expect(page.getByLabel("Your name as you will sign it")).toHaveValue("Rowan Example");

  await next(page, "Review your answers");
  await expect(page.getByRole("region", { name: "Summary" })).toContainText("Nothing matches a reason");
  await expect(page.getByRole("region", { name: "AI review" })).toBeVisible();
  await expect(page.getByText("Only a redacted copy of your answers goes to the AI reviewer", { exact: false })).toBeVisible();
  await next(page, "Download your PO-0100");
}

async function downloadAndRead(page: Page, button: string) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  expect(download.suggestedFilename()).toBe("PO-0100-petition.pdf");
  const file = await download.path();
  return (await PDFDocument.load(readFileSync(file))).getForm();
}

for (const [label, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["390 wide", { width: 390, height: 844 }],
] as const) {
  test.describe(`guided PO-0100 form, ${label}`, () => {
    test.use({ viewport });

    test("fills every step, downloads the filled official form, and Quick exit clears it", async ({ page, context }) => {
      await offline(context);
      await page.goto(PREVIOUS);
      await fillPetition(page);
      await expect(page.getByRole("heading", { name: "Before you download: this form is public" })).toBeVisible();
      await expect(page.getByText("This tool does not fill in PO-0104.", { exact: false })).toBeVisible();
      await expect(page.getByRole("button", { name: "Download anyway" })).toHaveCount(0);

      const form = await downloadAndRead(page, "Download filled PO-0100");
      expect(form.getTextField("PetitionerName").getText()).toBe("Rowan Example");
      expect(form.getTextField("RespondentName").getText()).toBe("Avery Sample");
      expect(form.getTextField("County").getText()).toBe("Monroe");
      expect(form.getTextField("Inc2Date").getText()).toBe("March 9, 2026");
      expect(form.getTextField("SignName").getText()).toBe("Rowan Example");
      expect(form.getCheckBox("NotFamilyStalking").isChecked()).toBe(true);
      expect(form.getCheckBox("ReliefNoContact").isChecked()).toBe(true);
      expect(form.getCheckBox("KnowledgePersonal").isChecked()).toBe(true);

      await expect(page.getByText("Your filled PO-0100 is downloaded", { exact: false })).toBeVisible();
      await expect(page.getByRole("heading", { name: "What to do next" })).toBeVisible();
      await expect(page.getByText("turn it in online through Indiana's Protection Order E-Filing Service", { exact: false })).toBeVisible();
      await noSideScroll(page);

      await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
      await expect(page).toHaveURL("https://www.weather.gov/");
      await page.goBack();
      await expect(page).toHaveURL(PREVIOUS);
      await expect(page.locator("body")).not.toContainText("Rowan");
    });
  });
}

test("a must-fix finding holds back the download until the person picks Download anyway", async ({ page, context }) => {
  await offline(context);
  await page.goto("/check");
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^14\. Download$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Download your PO-0100" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /things to fix first/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download filled PO-0100" })).toHaveCount(0);
  const form = await downloadAndRead(page, "Download anyway");
  expect(form.getTextField("PetitionerName").getText() ?? "").toBe("");
  await expect(page.getByText(/downloaded with \d+ must-fix items? not fixed as /)).toBeVisible();
  await page.getByRole("button", { name: "Go back and fix" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Review your answers" })).toBeVisible();
});

test("Esc on the form erases the answers in this tab", async ({ page, context }) => {
  await offline(context);
  await page.goto(PREVIOUS);
  await page.goto("/check");
  await page.getByLabel("Name of the court").fill("Zorvath Circuit");
  await page.locator("h1").click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
  await page.goBack();
  await expect(page).toHaveURL(PREVIOUS);
  await expect(page.locator("body")).not.toContainText("Zorvath");
});

test("repeated Esc after several steps still lands on the exit page and keeps the previous site behind it", async ({ page, context }) => {
  await offline(context);
  await page.goto(PREVIOUS);
  await page.goto("/check");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "You and the respondent" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("h1").click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
  await page.goBack();
  await expect(page).toHaveURL(PREVIOUS);
});

test("a question is not marked invalid until the person has moved on from its step", async ({ page, context }) => {
  await offline(context);
  await page.goto("/check");
  await expect(stepChecks(page)).toBeVisible();
  await expect(page.locator("[aria-invalid='true']")).toHaveCount(0);
  await page.getByLabel("Name of the court").fill("Monroe Circuit");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /^1\. / }).click();
  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
});

test("Start over erases answers and lands on step 1 of 14", async ({ page }) => {
  await page.goto("/check");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your full name").fill("Rowan Example");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Fill out your petition · Step 3 of 14")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByText("Fill out your petition · Step 1 of 14")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Your full name")).toHaveValue("");
});
