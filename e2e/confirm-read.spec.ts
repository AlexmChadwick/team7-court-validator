import { expect, test } from "./test";
import path from "node:path";

const fixtures = path.resolve("test/fixtures/po0100");
const hardToRead = path.resolve("e2e/fixtures/hard-to-read-page.png");

test.describe("confirm what we read", () => {
  test("lists flagged fields first, links a page box to its field, and Enter moves to the next field to check", async ({
    page,
  }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles(path.join(fixtures, "po0100-filled-fictional.pdf"));
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible();
    await expect(page.getByTestId("confirm-page")).toBeVisible();

    const checkFirst = page.getByRole("heading", { name: /Check these first/ });
    if (await checkFirst.isVisible()) {
      const firstSection = page.locator("section").filter({ has: checkFirst });
      const firstFlagged = firstSection.locator("[data-flagged='true']").first();
      await expect(firstFlagged).toBeVisible();
      const firstFlaggedTop = await firstFlagged.boundingBox();
      const later = page.locator("section").filter({ hasNot: checkFirst }).locator("li").first();
      if (await later.count()) {
        const laterBox = await later.boundingBox();
        expect(firstFlaggedTop && laterBox && firstFlaggedTop.y < laterBox.y).toBeTruthy();
      }
    }

    const boxed = page.locator("[data-testid^='confirm-box-']").first();
    if (await boxed.count()) {
      const testId = await boxed.getAttribute("data-testid");
      const name = testId?.replace("confirm-box-", "") ?? "";
      await boxed.click();
      await expect(page.locator(`#confirm-field-${name}`)).toBeFocused();
    }

    const flagged = page.locator("[data-testid^='confirm-row-'][data-flagged='true']");
    const flagCount = await flagged.count();
    if (flagCount >= 2) {
      const firstName = (await flagged.nth(0).getAttribute("data-testid"))?.replace("confirm-row-", "") ?? "";
      const secondName = (await flagged.nth(1).getAttribute("data-testid"))?.replace("confirm-row-", "") ?? "";
      const firstInput = page.locator(`#confirm-field-${firstName}`);
      await firstInput.focus();
      await firstInput.press("Enter");
      await expect(page.locator(`#confirm-field-${secondName}`)).toBeFocused();
      await expect(page.locator(`#confirm-field-${secondName}-warning`)).toBeVisible();
    }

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
    await expect(page.getByText("The picture is sent to our AI reader and is not kept.")).toBeVisible();
    await page.getByRole("button", { name: "Read it with AI" }).click();
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("AI reader").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Check these first/ })).toBeVisible();
    await expect(page.getByTestId("confirm-box-PetitionerName")).toBeVisible();
    await page.getByTestId("confirm-box-County").click();
    await expect(page.locator("#confirm-field-County")).toBeFocused();
    await expect(page.locator("#confirm-field-County")).toHaveValue("Marion");
    await expect(page.locator("#confirm-field-PetitionerName")).toHaveValue("Jordan Handwritten");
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
