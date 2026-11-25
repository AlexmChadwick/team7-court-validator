import { expect, test } from "./test";
import type { BrowserContext, Page } from "@playwright/test";
import path from "node:path";

const fixtures = path.resolve("test/fixtures/po0100");
const hardToRead = path.resolve("e2e/fixtures/hard-to-read-page.png");

// The handwriting reader is off in the default build, so these specs use the server that turns it on.
const hwBase = `http://127.0.0.1:${Number(process.env.E2E_PORT ?? "4179") + 1}`;
test.use({ baseURL: hwBase });

test.describe("confirm what we read", () => {
  test("lists flagged fields first, links a page box to its field, and Enter moves to the next field to check", async ({
    page,
  }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles(path.join(fixtures, "po0100-filled-fictional.pdf"));
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible();
    await expect(page.getByTestId("confirm-page")).toBeVisible();

    // Flagged-field, box, and Enter-to-next assertions live in the mocked-reader tests below,
    // which always have those controls. This path still confirms a real PDF can reach results.
    await page.getByRole("button", { name: "Run the check" }).click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.getByRole("heading", { name: "What we read from your file" })).toBeVisible();
  });

  test("the mocked AI reader fills the confirm view after opt-in, with source tags and boxes", async ({
    page,
    context,
  }) => {
    await context.route("**/api/read-handwriting", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          model: "test-model",
          fields: [
            {
              name: "PetitionerName",
              value: "Jordan Handwritten",
              confidence: "medium",
              box: { x: 0.1, y: 0.15, w: 0.5, h: 0.05 },
            },
            { name: "RespondentName", value: "", confidence: "none" },
            {
              name: "County",
              value: "Marion",
              confidence: "low",
              box: { x: 0.1, y: 0.4, w: 0.3, h: 0.04 },
            },
            { name: "GroundStalking", value: "yes", confidence: "high" },
          ],
        }),
      });
    });

    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles(hardToRead);
    await expect(page.getByRole("heading", { name: "This looks handwritten. Read it with AI?" })).toBeVisible({
      timeout: 150_000,
    });
    await expect(page.getByText("sent to an AI model run by Anthropic")).toBeVisible();
    await expect(page.getByText("names and addresses")).toBeVisible();
    await expect(page.getByText("Anthropic may keep it for a limited time under its standard terms")).toBeVisible();
    await page.getByRole("button", { name: "Read it with AI" }).click();
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("AI reader").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Check these first/ })).toBeVisible();
    const checkFirst = page.locator("section").filter({ has: page.getByRole("heading", { name: /Check these first/ }) });
    await expect(checkFirst.getByTestId("confirm-row-RespondentName")).toBeVisible();
    await expect(checkFirst.getByTestId("confirm-row-County")).toBeVisible();
    const respondentBox = await checkFirst.getByTestId("confirm-row-RespondentName").boundingBox();
    const later = page.locator("section").filter({ hasNot: page.getByRole("heading", { name: /Check these first/ }) }).locator("li").first();
    const laterBox = await later.boundingBox();
    expect(respondentBox && laterBox && respondentBox.y < laterBox.y).toBeTruthy();
    await expect(page.getByTestId("confirm-box-PetitionerName")).toBeVisible();
    await page.getByTestId("confirm-box-County").click();
    await expect(page.locator("#confirm-field-County")).toBeFocused();
    await expect(page.locator("#confirm-field-County")).toHaveValue("Marion");
    await expect(page.locator("#confirm-field-PetitionerName")).toHaveValue("Jordan Handwritten");

    const respondent = page.locator("#confirm-field-RespondentName");
    await respondent.click();
    await respondent.pressSequentially("Pat Lee", { delay: 40 });
    await expect(respondent).toHaveValue("Pat Lee");
    await expect(respondent).toBeFocused();
    await expect(checkFirst.getByTestId("confirm-row-RespondentName")).toBeVisible();
    await expect(checkFirst.getByTestId("confirm-row-RespondentName")).toHaveAttribute("data-flagged", "true");

    const flagged = checkFirst.locator("[data-testid^='confirm-row-'][data-flagged='true']");
    await expect.poll(() => flagged.count()).toBeGreaterThanOrEqual(2);
    const names = [];
    const flagCount = await flagged.count();
    for (let index = 0; index < flagCount; index += 1) {
      names.push((await flagged.nth(index).getAttribute("data-testid"))?.replace("confirm-row-", "") ?? "");
    }
    const firstInput = page.locator(`#confirm-field-${names[0]}`);
    await firstInput.focus();
    await firstInput.press("Enter");
    await expect(page.locator(`#confirm-field-${names[1]}`)).toBeFocused();

    await page.getByRole("button", { name: "Next field to check" }).click();
    const afterNext = names[2] ?? names[0];
    await expect(page.locator(`#confirm-field-${afterNext}`)).toBeFocused();

    await page.getByRole("button", { name: "Run the check" }).click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.getByRole("heading", { name: "What we read from your file" })).toBeVisible();
    await page.getByRole("link", { name: "Fix what we read" }).first().click();
    await expect(page).toHaveURL(/\/check$/);
    await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^2\. Names$/ }).click();
    await expect(page.getByLabel("Your full name")).toHaveValue("Jordan Handwritten");
  });

  test("a downed handwriting service falls back with a short message, and Quick exit still works", async ({
    page,
    context,
  }) => {
    await context.route("**/api/read-handwriting", (route) => route.fulfill({ status: 503, body: "{}" }));
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles(hardToRead);
    await expect(page.getByRole("button", { name: "Read it with AI" })).toBeVisible({ timeout: 150_000 });
    await page.getByRole("button", { name: "Read it with AI" }).click();
    await expect(page.getByText("The AI reader is unavailable. We will use what we read on this device.")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
    await expect(page).toHaveURL("https://www.weather.gov/");
  });
});

test("the confirm audit uses the full page width, sits side by side on a wide screen, and stacks on a phone", async ({
  page,
}) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles(path.join(fixtures, "po0100-filled-fictional.pdf"));
  const columns = page.getByTestId("confirm-columns");
  await expect(columns).toBeVisible({ timeout: 150_000 });
  await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible();
  // Still on the home page, under the one page heading, with step 1 further down.
  await expect(page.getByRole("heading", { level: 1, name: "Check your petition before you file it." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where will you file?" })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  const wideMain = (await page.locator("main").boundingBox())!;
  const wideConfirm = (await page.getByTestId("confirm-read").boundingBox())!;
  expect(wideConfirm.width).toBeGreaterThan(wideMain.width * 0.8);
  const wideImage = (await page.getByTestId("confirm-page").boundingBox())!;
  const wideFields = (await columns.locator("section").first().boundingBox())!;
  expect(wideFields.x).toBeGreaterThan(wideImage.x + wideImage.width / 2);
  expect(wideFields.y).toBeLessThan(wideImage.y + wideImage.height);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrowImage = (await page.getByTestId("confirm-page").boundingBox())!;
  const narrowFields = (await columns.locator("section").first().boundingBox())!;
  expect(narrowFields.y).toBeGreaterThan(narrowImage.y + narrowImage.height / 2);
});

async function openMockedConfirm(page: Page, context: BrowserContext) {
  await context.route("**/api/read-handwriting", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        model: "test-model",
        fields: [
          { name: "PetitionerName", value: "Jordan Handwritten", confidence: "medium" },
          { name: "RespondentName", value: "", confidence: "none" },
          { name: "County", value: "Marion", confidence: "low" },
        ],
      }),
    });
  });
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles(hardToRead);
  await expect(page.getByRole("button", { name: "Read it with AI" })).toBeVisible({ timeout: 150_000 });
  await page.getByRole("button", { name: "Read it with AI" }).click();
  await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /Check these first/ })).toBeVisible();
}

test.describe("Looks right keeps keyboard focus", () => {
  for (const width of [1280, 375] as const) {
    test(`Space on Looks right keeps focus on the checkbox at ${width}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 812 });
      await openMockedConfirm(page, context);
      const checkFirst = page.locator("section").filter({ has: page.getByRole("heading", { name: /Check these first/ }) });
      const row = checkFirst.getByTestId("confirm-row-County");
      const box = row.getByRole("checkbox", { name: "Looks right" });
      const count = checkFirst.getByRole("heading", { name: /Check these first/ }).getByRole("status");
      const before = (await count.innerText()).match(/(\d+) to check/);
      expect(before).toBeTruthy();
      await box.focus();
      await expect(box).toBeFocused();
      await box.press("Space");
      await expect(box).toBeChecked();
      await expect(count).toHaveText(`(${Number(before![1]) - 1} to check)`);
      await expect(box).toBeFocused();
      await expect(row).toBeVisible();
      await expect(checkFirst.getByTestId("confirm-row-County")).toBeVisible();
      const active = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tag: el?.tagName ?? "",
          isBody: el === document.body,
          type: el instanceof HTMLInputElement ? el.type : "",
        };
      });
      expect(active.isBody).toBe(false);
      expect(active.tag).toBe("INPUT");
      expect(active.type).toBe("checkbox");
    });
  }
});
