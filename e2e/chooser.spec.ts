import { expect, finishUpload, test } from "./test";
import path from "node:path";

const dana = path.resolve("e2e/fixtures/samples/dana-scan.pdf");

test("home shows both cards and no file input or form field before a choice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "Pick one way to start" })).toBeVisible();
  const upload = page.getByRole("button", { name: /Upload a finished petition/ });
  await expect(upload).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("link", { name: /Fill out your petition/ }).first()).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expect(page.locator("main input, main select, main textarea")).toHaveCount(0);
});

test("Card 1 expands the upload panel and hides Card 2", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await expect(page.locator("#path-upload")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Upload a finished petition" })).toBeFocused();
  await expect(page.getByRole("link", { name: /Fill out your petition/ }).filter({ hasText: "Answer one question" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Pick one way to start" })).toHaveCount(0);
  await expect(page.getByLabel("Petition file")).toBeVisible();
});

test("Choose a different way shows both cards and returns focus to Card 1", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await page.getByRole("button", { name: "Choose a different way" }).click();
  await expect(page.getByRole("heading", { name: "Pick one way to start" })).toBeVisible();
  await expect(page.locator("#path-upload")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeFocused();
});

test("after Choose a different way the read file is gone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await page.getByLabel("Petition file").setInputFiles(dana);
  await expect(page.getByRole("button", { name: "Use what we read here" }).or(page.getByRole("button", { name: "Run the check" }))).toBeVisible({ timeout: 150_000 });
  await page.getByRole("button", { name: "Choose a different way" }).click();
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await expect(page.getByText("Drop your PO-0100 here, or choose a file")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run the check" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Use what we read here" })).toHaveCount(0);
});

test("Card 2 opens /check and step 1 shows no red card until a field is touched", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Fill out your petition/ }).first().click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
  await expect(page.locator(".flag-card")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Choose a different way" })).toBeVisible();
});

test("/upload and /#check-file open the panel, /#file-where lands on /check", async ({ page }) => {
  for (const url of ["/upload", "/#check-file"]) {
    await page.goto(url);
    await expect(page.locator("#path-upload")).toBeVisible();
    await expect(page.getByLabel("Petition file")).toBeVisible();
  }
  await page.goto("/#file-where");
  await expect(page).toHaveURL(/\/check$/);
});

test("old section hashes redirect to the new routes", async ({ page }) => {
  for (const [hash, route] of [["#word-list", /\/words$/], ["#about", /\/about$/], ["#resource-map", /\/map$/]] as const) {
    await page.goto(`/${hash}`);
    await expect(page).toHaveURL(route);
  }
});

test("at 390x844 both cards sit fully inside the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("link", { name: /Fill out your petition/ }).first()).toBeInViewport({ ratio: 1 });
});

test("after an upload, Fix what we read opens the form with the read answers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await page.getByLabel("Petition file").setInputFiles(dana);
  await finishUpload(page);
  await page.getByRole("region", { name: "Letters can be misread" }).getByRole("link", { name: "Fix what we read" }).click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { name: "Here's what we read" })).toBeVisible();
});
