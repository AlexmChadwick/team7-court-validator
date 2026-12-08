import path from "node:path";
import { expect, finishUpload, test } from "./test";

test("Fix what we read focuses the form heading", async ({ page }) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles(path.resolve("e2e/fixtures/samples/dana-scan.pdf"));
  await finishUpload(page);
  await page.getByRole("region", { name: "Letters can be misread" })
    .getByRole("link", { name: "Fix what we read" })
    .click();

  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeFocused();
});
