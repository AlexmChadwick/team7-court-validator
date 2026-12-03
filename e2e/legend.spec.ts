import { expect, test } from "./test";

const aiBody = {
  status: "ok",
  suggestions: [
    {
      issue: "Say who saw the second incident",
      why: "The description does not identify a witness.",
      question_to_ask_yourself: "Who, if anyone, was there?",
      severity: "likely-issue",
      incident: 2,
      category: "witness",
      source: "clarity",
    },
  ],
  disclaimer: "Mocked AI output. This is not legal advice.",
};

async function tileText(page: import("@playwright/test").Page) {
  return (await page.locator("dl").filter({ hasText: "Worth checking" }).first().locator("dt").allInnerTexts()).map((t) => t.trim());
}

test("the legend shows once on results, with the exact AI row", async ({ page }) => {
  await page.goto("/results?sample=dana");
  const legend = page.getByTestId("severity-legend");
  await expect(legend).toHaveCount(1);
  await expect(legend.getByRole("heading", { name: "How to read the colors" })).toBeVisible();
  await expect(legend).toContainText("Listed denial reason: matches a reason the court's instructions list for denying a petition. Fix these before you give it to the court.");
  await expect(legend).toContainText("Worth checking: a spot the court may ask about. It does not mean your form is wrong as written.");
  await expect(legend).toContainText("Good to know: a note about the process. Nothing to fix.");
  await expect(legend).toContainText("AI suggestion: worth reading, not a rule check.");
  await expect(legend).not.toContainText("Likely gap");
  expect(await legend.evaluate((el) => el.closest("details"))).toBeNull();
});

test("the legend shows on /about", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByTestId("severity-legend")).toHaveCount(1);
});

test("yellow cards say what to look at and Not an error, red cards keep What to change", async ({ page }) => {
  await page.goto("/results?sample=dana");
  const yellow = page.locator(".flag-card").filter({ hasText: "Worth checking" }).first();
  await expect(yellow.getByText("What to look at:")).toBeVisible();
  await expect(yellow.getByText("Not an error")).toBeVisible();
  await expect(yellow.getByText("What to change:")).toHaveCount(0);
  const red = page.locator(".flag-card").filter({ hasText: "Listed denial reason" }).first();
  if (await red.count()) await expect(red.getByText("What to change:")).toBeVisible();
});

test("a stubbed likely-issue AI item shows AI suggestion and no rule-check tags", async ({ page }) => {
  await page.route("**/api/review", (route) => route.fulfill({ status: 200, json: aiBody }));
  await page.goto("/results?sample=morgan");
  const ai = page.getByRole("region", { name: "AI review" });
  await expect(ai.getByText("Say who saw the second incident").first()).toBeVisible({ timeout: 90_000 });
  await expect(ai.getByText("AI suggestion", { exact: true }).first()).toBeVisible();
  await expect(ai.getByText("Not an error")).toHaveCount(0);
  await expect(ai.getByText("Likely gap")).toHaveCount(0);
  await expect(page.getByText("Likely gap")).toHaveCount(0);
});

test("the Worth checking filter count excludes AI suggestions", async ({ page }) => {
  await page.route("**/api/review", (route) => route.fulfill({ status: 200, json: aiBody }));
  await page.goto("/results?sample=morgan");
  await expect(page.getByRole("region", { name: "AI review" }).getByText("Say who saw the second incident").first()).toBeVisible({
    timeout: 90_000,
  });
  const group = page.getByRole("group", { name: "Filter flags" });
  await group.getByRole("button", { name: /^Worth checking/ }).click();
  const shown = await page.getByRole("status").filter({ hasText: /^Showing/ }).first().innerText();
  const visibleCards = await page.locator(".flag-card:visible").count();
  expect(shown).toBe(`Showing ${visibleCards} ${visibleCards === 1 ? "item" : "items"}.`);
});

test("the form Review step shows the legend and tiles that match results", async ({ page }) => {
  await page.goto("/check");
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^13\. Review$/ }).click();
  await expect(page.getByTestId("severity-legend")).toHaveCount(1);
  const labels = await tileText(page);
  expect(labels).toEqual(["Listed denial reasons", "Worth checking", "Good to know"]);
});
