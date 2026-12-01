import { expect, test } from "./test";

test.describe("results legend", () => {
  test("results show the legend, new chips, tiles and the one-red summary for Dana", async ({ page }) => {
    await page.goto("/results?sample=dana");
    const legend = page.getByTestId("severity-legend");
    await expect(legend).toBeVisible();
    await expect(legend.getByRole("heading", { name: "How to read the colors" })).toBeVisible();
    await expect(legend).toContainText("Likely problem:");
    await expect(legend).toContainText("Worth a look:");
    await expect(legend).toContainText("Good to know:");
    const filters = page.getByRole("group", { name: "Filter flags" });
    for (const name of ["All", "Likely problems", "Worth a look", "Good to know"]) {
      await expect(filters.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect(page.getByText("Worth a look (not errors)")).toBeVisible();
    await expect(page.getByText(/1 likely problem to fix before you file\. Yellow items are not errors/)).toBeVisible();
    // The legend sits above "What to look at" and within the first screen on a desktop.
    const box = await legend.boundingBox();
    expect(box && box.y + box.height <= 900).toBeTruthy();
  });

  test("a yellow card leads with what to look at, never says problem or what to change", async ({ page }) => {
    await page.goto("/results?sample=dana");
    const yellow = page.locator(".flag-card").filter({ hasText: "Worth a look" }).first();
    await expect(yellow).toBeVisible();
    await expect(yellow).toContainText("What to look at:");
    await expect(yellow).toContainText("If this already fits your petition, you do not need to change anything.");
    await expect(yellow).toContainText("Not an error");
    await expect(yellow).not.toContainText("What to change:");
    const visible = (await yellow.evaluate((node) => (node as HTMLElement).innerText)).toLowerCase();
    expect(visible).not.toContain("problem");
    const red = page.locator(".flag-card").filter({ hasText: "Likely problem" }).first();
    await expect(red).toContainText("What to change:");
    const blue = page.locator(".flag-card").filter({ hasText: "Good to know" }).first();
    await expect(blue).toContainText("Good to know:");
  });

  test("zero red shows the no-likely-problems summary and no Needs attention", async ({ page }) => {
    await page.goto("/results?sample=morgan");
    await expect(page.getByText(/No likely problems were found\. Yellow items are spots the court may ask about/)).toBeVisible();
    await expect(page.getByText("Needs attention")).toHaveCount(0);
    await expect(page.getByTestId("severity-legend")).toBeVisible();
  });

  test("the form Review and Download steps show the legend", async ({ page }) => {
    await page.goto("/check?sample=dana&step=12");
    await expect(page.getByRole("heading", { level: 1, name: "Review your answers" })).toBeVisible();
    await expect(page.getByTestId("severity-legend")).toBeVisible();
    await expect(page.getByText("Not errors", { exact: true })).toBeVisible();
    await page.goto("/check?sample=dana&step=13");
    await expect(page.getByRole("heading", { level: 1, name: "Download your PO-0100" })).toBeVisible();
    await expect(page.getByTestId("severity-legend")).toBeVisible();
  });

  test("on a phone the legend is within the first two screens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/results?sample=dana");
    const legend = page.getByTestId("severity-legend");
    const box = await legend.boundingBox();
    expect(box && box.y + box.height <= 844 * 2).toBeTruthy();
    expect(box && box.height < 6 * 28 + 80).toBeTruthy();
  });
});
