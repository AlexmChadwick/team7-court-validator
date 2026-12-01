import path from "node:path";
import { expect, finishUpload, test } from "./test";

const samples = path.resolve("e2e/fixtures/samples");

test.describe("pick one way to start", () => {
  test("home shows both cards and no form fields and no file input before a choice", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 2, name: "Pick one way to start" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Fill out your petition/ })).toBeVisible();
    await expect(page.getByText("You only need one. You can come back and pick the other way later.")).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.getByLabel("County")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Where will you file?" })).toHaveCount(0);
    await expect(page).toHaveTitle("Check or fill out form PO-0100 · Petition Checker");
  });

  test("picking Option 1 shows only the upload path and focuses its heading", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Upload a finished petition/ }).click();
    const heading = page.getByRole("heading", { level: 2, name: "Upload a finished petition" });
    await expect(heading).toBeFocused();
    await expect(page.getByText("Drop your PO-0100 here, or choose a file")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pick one way to start" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Start the questions/ })).toHaveCount(0);
    await expect(page.getByText("Chosen: Option 1")).toBeVisible();
    await expect(page.getByText("Your file is read on this device")).toBeVisible();
    await expect(page.getByText("No file handy?")).toHaveCount(0);
  });

  test("Choose a different way returns to the cards", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Upload a finished petition/ }).click();
    await page.getByRole("button", { name: "Choose a different way" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Pick one way to start" })).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Start the questions/ })).toBeVisible();
  });

  test("picking Option 2 opens step 1 with no red card until a field is touched", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Fill out your petition/ }).click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { level: 1, name: "Where will you file?" })).toBeFocused();
    await expect(page.getByRole("link", { name: "Choose a different way" })).toBeVisible();
    await expect(page.locator(".flag-card")).toHaveCount(0);
    await expect(page.getByText("LIKELY PROBLEM", { exact: false })).toHaveCount(0);
    await page.getByLabel("Court name").first().fill("Marion Superior Court");
    await expect(page.getByText("Checks for this step")).toBeVisible();
  });

  test("Choose a different way on the form goes back to the cards", async ({ page }) => {
    await page.goto("/check");
    await page.getByRole("link", { name: "Choose a different way" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 2, name: "Pick one way to start" })).toBeVisible();
  });

  test("/upload and /#check-file open the upload path directly", async ({ page }) => {
    for (const url of ["/upload", "/#check-file"]) {
      await page.goto(url);
      await expect(page.getByText("Drop your PO-0100 here, or choose a file")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Pick one way to start" })).toHaveCount(0);
    }
  });

  test("/#file-where opens the guided form", async ({ page }) => {
    await page.goto("/#file-where");
    await expect(page).toHaveURL(/\/check$/);
  });

  test("at 390 wide the hero and both cards sit in the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    const second = page.getByRole("button", { name: /Fill out your petition/ });
    await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeInViewport();
    const box = await second.boundingBox();
    // The second card may peek above the fold: its top edge is inside the first 844 px.
    expect(box && box.y < 844).toBeTruthy();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("after an upload, Fix what we read in the questions opens the form with the read answers", async ({ page }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles(path.join(samples, "dana.pdf"));
    await finishUpload(page);
    await page.getByRole("link", { name: "Fix what we read in the questions" }).first().click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { name: "Here's what we read" })).toBeVisible();
  });
});
