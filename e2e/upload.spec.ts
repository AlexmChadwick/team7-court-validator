import { EXIT_URL, expect, openPastIntro, test, uploadFile } from "./test";

const CASEY = "public/samples/sample-petition-casey.pdf";
const FLYER = "public/samples/wrong-document-garden-flyer.pdf";

/** Confirms every answer the reader was unsure of, as read, and opens the results. */
async function confirmAndCheck(page: import("@playwright/test").Page) {
  for (let i = 0; i < 40; i += 1) {
    const done = page.getByRole("button", { name: "Look over all the answers" });
    if (await done.isVisible()) break;
    await page.getByRole("button", { name: "Skip for now" }).click();
  }
  await page.getByRole("button", { name: "Look over all the answers" }).click();
  await page.getByRole("button", { name: "Check my petition" }).click();
  await expect(page).toHaveURL(/\/upload\/results$/);
}

test.describe("checking a petition you filled out", () => {
  test("offers the fictional sample PDF before a file is chosen", async ({ page }) => {
    await openPastIntro(page, "/upload");
    const link = page.getByRole("link", { name: "Download a sample petition (made-up details)" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/samples/sample-petition-casey.pdf");
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe("sample-petition-casey.pdf");
  });

  test("a typed PO-0100 is read in the browser, confirmed, and checked", async ({ page }) => {
    await openPastIntro(page, "/upload");
    await uploadFile(page, CASEY);
    await expect(page.getByRole("img", { name: /Page \d+ of your petition/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Page \d+ of your petition/ })).toHaveAttribute("src", /^data:image\//);
    await confirmAndCheck(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("in your petition");
    await expect(page.getByText("To fix it:").first()).toBeVisible();
  });

  test("a file that isn't PO-0100 is called out before anything is checked", async ({ page }) => {
    await openPastIntro(page, "/upload");
    await uploadFile(page, FLYER);
    await expect(page.getByRole("heading", { level: 1, name: "This may not be your petition" })).toBeVisible();
    await page.getByRole("button", { name: "Choose another file" }).click();
    await expect(page).toHaveURL(/\/upload$/);
  });

  test("Fix them here opens the fill-out flow with the answers that were read", async ({ page }) => {
    await openPastIntro(page, "/upload");
    await uploadFile(page, CASEY);
    await confirmAndCheck(page);
    await page.getByRole("button", { name: "Fix them here" }).click();
    await expect(page).toHaveURL(/\/fill\/check$/);
    await page.goto("/fill/names");
    await expect(page.getByLabel("Your full name")).not.toHaveValue("");
  });

  test("a file that can't be read says why and lets the person choose another", async ({ page }) => {
    await openPastIntro(page, "/upload");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a petition") });
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("button", { name: "Choose another file" }).first()).toBeVisible();
  });

  test("Quick exit from the results leaves nothing read from the file in history", async ({ page }) => {
    await page.route("https://example.org/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>before</p>" }));
    await page.goto("https://example.org/");
    await openPastIntro(page, "/upload");
    await uploadFile(page, CASEY);
    await confirmAndCheck(page);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL);
    await page.goBack();
    await expect(page).not.toHaveURL(/\/upload\/(results|confirm)/);
  });

  test("the default build never offers to read handwriting with AI", async ({ page }) => {
    test.slow();
    await openPastIntro(page, "/upload");
    await expect(page.getByText(/handwrit/i)).toHaveCount(0);
    await uploadFile(page, "e2e/fixtures/samples/dana-scan.pdf", 170_000);
    await expect(page.getByText(/Read it with AI/)).toHaveCount(0);
  });
});

test.describe("a file dropped outside the drop zone", () => {
  // Restored from polish.spec.ts at 77d69c5 (QA-464 finding 10): the redesign dropped the window drag guard.
  test("does not open in the tab", async ({ page }) => {
    await openPastIntro(page, "/upload");
    await expect(page.getByTestId("drop-zone").locator("visible=true").first()).toBeVisible();
    const prevented = await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(["x"], "x.pdf", { type: "application/pdf" }));
      const target = document.querySelector("header") ?? document.body;
      const over = new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true });
      target.dispatchEvent(over);
      const drop = new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true });
      target.dispatchEvent(drop);
      return over.defaultPrevented && drop.defaultPrevented;
    });
    expect(prevented).toBe(true);
  });
});
