import { expect, test } from "./test";

// Indiana stakeholder feedback, Dec 3: plain words instead of "file", a privacy and safety line near the top,
// and a short card for testers.

test("home has safety and privacy cues next to the two choices", async ({ page }) => {
  await page.goto("/");
  const safety = page.getByTestId("safety-note");
  await expect(safety).toHaveText("Safety: use a safe device. Quick exit or Esc leaves fast. Get help.");
  const privacy = page.getByTestId("privacy-note");
  await expect(privacy).toHaveText(
    "Private: no account. Your PDF stays on this device. A redacted copy goes to the AI review, which may keep it.",
  );
  await expect(privacy).not.toContainText(/nothing is saved|erase/i);
  const cardBox = await page.getByRole("button", { name: /Upload a finished petition/ }).boundingBox();
  for (const note of [safety, privacy]) expect((await note.boundingBox())!.y).toBeGreaterThan(cardBox!.y);
  await page.getByRole("button", { name: /Upload a finished petition/ }).click();
  await expect(page.getByTestId("upload-safety-note")).toHaveText(
    "Safety: use a safe device. Quick exit leaves fast, but it cannot erase your browser history.",
  );
  await expect(page.getByTestId("privacy-note")).toHaveText(
    "Private: no account. Your PDF stays on this device. A redacted copy goes to the AI review, which may keep it.",
  );
  await expect(page.getByRole("button", { name: "Quick exit" }).first()).toBeVisible();
});

test("home and results do not use filing jargon", async ({ page }) => {
  await page.goto("/");
  const home = await page.locator("main").innerText();
  expect(home).not.toMatch(/before you file|we file nothing|file it\b/i);
  await expect(page.locator("main header").first()).toContainText("You turn it in yourself,");
  await page.goto("/about");
  await page.getByRole("link", { name: "Try a fictional example" }).click();
  await expect(page.getByRole("heading", { name: "Before you give it to the court" })).toBeVisible();
  const results = await page.locator("main").innerText();
  expect(results).not.toMatch(/before you file\b|Before you file\b/);
});

test("/test shows the tester card with the address, the either/or choice and made-up names", async ({ page }) => {
  await page.goto("/test");
  await expect(page.getByRole("heading", { level: 1, name: "For testers" })).toBeVisible();
  const card = page.getByTestId("tester-card");
  await expect(card.getByRole("link", { name: "https://po-checker.chadwicklabs.com" })).toHaveAttribute(
    "href",
    "https://po-checker.chadwicklabs.com",
  );
  await expect(card).toContainText("Use made-up names and details, not real ones.");
  await expect(card).toContainText("upload a finished petition (PDF, JPG, or PNG) or answer the questions. You do not need to do both.");
  await expect(card.getByRole("listitem")).toHaveCount(13);
  await expect(card).toContainText(
    "Use Fix what we read to change one answer, then open 13. Review to see the updated check.",
  );
  await expect(card).toContainText(
    "From the site links at the bottom, choose Upload a finished petition and upload the garden flyer. Say what the site tells you.",
  );
  await expect(page).toHaveTitle(/^For testers/);
});

test("footer links to the tester card, and the card is not on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("tester-card")).toHaveCount(0);
  await page.getByRole("contentinfo").getByRole("link", { name: "For testers" }).click();
  await expect(page).toHaveURL(/\/test$/);
  await expect(page.getByRole("heading", { level: 1, name: "For testers" })).toBeVisible();
});

test("map form says optional fields can be left blank", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByLabel("Website (optional: you can leave it blank)")).toBeVisible();
});

test("Get help lists Indiana Legal Help", async ({ page }) => {
  await page.goto("/help");
  const help = page.locator("#get-help");
  await expect(help.getByRole("heading", { name: "Indiana Legal Help" })).toBeVisible();
  await expect(help.getByRole("link", { name: "https://indianalegalhelp.org/" })).toBeVisible();
});

test("Get help says how to ask for an interpreter or accommodation", async ({ page }) => {
  await page.goto("/help");
  const help = page.locator("#get-help");
  await expect(help.getByRole("heading", { name: "Interpreter or disability accommodation" })).toBeVisible();
  await expect(help.getByRole("link", { name: "https://www.in.gov/courts/policies/ada" })).toBeVisible();
});

test("a results card opens the form at its question", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("link", { name: "Try a fictional example" }).click();
  const card = page.locator(".flag-card").filter({ hasText: "Stalking is checked, with fewer than two incidents" });
  await card.getByRole("link", { name: "Go to this question" }).click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { level: 1, name: "What happened?" })).toBeVisible();
});

test("the guided form still starts with court, and court and county can be left blank", async ({ page }) => {
  await page.goto("/check");
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
  const steps = page.getByRole("navigation", { name: "Form steps" }).locator("ol").last().getByRole("button");
  const names = (await steps.allTextContents()).map((name) => name.trim());
  expect(names[0]).toBe("1. Court");
  expect(names[1]).toBe("2. Names");
  expect(names[7]).toBe("8. What happened");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "You and the respondent" })).toBeVisible();
});

test("a file that is not PO-0100 is called out on the confirm view", async ({ page }) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("test/fixtures/po0100/po0100-blank.pdf");
  await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({ timeout: 150_000 });
  await expect(page.getByRole("status").filter({ hasText: "This may be the wrong document." })).toBeVisible();
});

test("a recognized petition gets no wrong-document note", async ({ page }) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("e2e/fixtures/samples/dana.pdf");
  await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({ timeout: 150_000 });
  await expect(page.getByText("This may be the wrong document.")).toHaveCount(0);
});

test("the tester card links two fictional files that the site serves", async ({ page }) => {
  await page.goto("/test");
  const files = page.getByTestId("tester-files");
  for (const [name, href] of [
    ["Sample petition (PDF)", "/samples/sample-petition-casey.pdf"],
    ["Garden flyer (PDF)", "/samples/wrong-document-garden-flyer.pdf"],
  ]) {
    const link = files.getByRole("link", { name });
    await expect(link).toHaveAttribute("href", href);
    const response = await page.request.get(href);
    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  }
});

test("the garden flyer is called out as the wrong document", async ({ page }) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/wrong-document-garden-flyer.pdf");
  await expect(page.getByText("This may be the wrong document.").first()).toBeVisible({ timeout: 150_000 });
});

test("the sample petition is read as PO-0100", async ({ page }) => {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
  await expect(
    page.getByRole("heading", { name: /Check what we read|What we read from your file/ }),
  ).toBeVisible({ timeout: 150_000 });
  await expect(page.getByText("This may be the wrong document.")).toHaveCount(0);
});

test.describe("tester tasks 4 and 5 on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("task 4 ends at Review, then task 5 starts from the site links and opens the confirm view", async ({ page }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
    await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 150_000 });
    await page.getByRole("button", { name: "Run the check" }).click();
    await expect(page).toHaveURL(/\/results/);
    await page.getByRole("link", { name: "Fix what we read" }).first().click();
    await expect(page).toHaveURL(/\/check/);
    const folded = page.locator("details:not([open]) > summary").filter({ hasText: /^All steps/ });
    const names = page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^2\. Names$/ });
    // Wait for either the folded step list or the open one before deciding whether to unfold it.
    await expect.poll(async () => (await folded.isVisible()) || (await names.isVisible())).toBe(true);
    if (await folded.isVisible()) await folded.click();
    await names.click();
    const name = page.getByLabel("Your full name");
    await expect(name).toHaveValue(/Casey/);
    await name.fill("Casey Q. Nguyen");
    const reviewStep = page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^13\. Review$/ });
    await expect.poll(async () => (await folded.isVisible()) || (await reviewStep.isVisible())).toBe(true);
    if (await folded.isVisible()) await folded.click();
    await reviewStep.click();
    await expect(page.getByRole("heading", { level: 1, name: "Review your answers" })).toBeVisible();
    await expect(page.getByText("Fill out your petition · Step 13 of 14")).toBeVisible();

    await page.getByRole("contentinfo").getByRole("link", { name: "Upload a finished petition", exact: true }).click();
    // /upload redirects to the home upload panel at /#check-file.
    await expect(page).toHaveURL(/#check-file$/);
    await page.getByLabel("Petition file").setInputFiles("public/samples/wrong-document-garden-flyer.pdf");
    await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByText("This may be the wrong document.").first()).toBeVisible();
  });
});

test.describe("tester tasks 5 and 6 on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("after the garden flyer, the site title returns to the start and Fill out your petition opens step 1", async ({
    page,
  }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles("public/samples/wrong-document-garden-flyer.pdf");
    await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByText("This may be the wrong document.").first()).toBeVisible();

    await page.getByRole("banner").getByRole("link", { name: "Petition Checker" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Check what we read" })).toHaveCount(0);
    const fill = page.getByRole("link", { name: /Fill out your petition/ }).filter({ hasText: "Answer one question" });
    await expect(fill).toBeVisible();
    await fill.click();
    await expect(page).toHaveURL(/\/check/);
    await expect(page.getByText("Fill out your petition · Step 1 of 14")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
]) {
  test.describe(`home card upload then logo at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("card Upload a finished petition, then the site title, returns to the start choices", async ({
      page,
    }) => {
      await page.goto("/");
      await page.getByRole("button", { name: /Upload a finished petition/ }).click();
      await expect(page.locator("#path-upload")).toBeVisible();
      await page.getByLabel("Petition file").setInputFiles("public/samples/wrong-document-garden-flyer.pdf");
      await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({
        timeout: 150_000,
      });

      await page.getByRole("banner").getByRole("link", { name: "Petition Checker" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { name: "Check what we read" })).toHaveCount(0);
      await expect(page.locator("#path-upload")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Pick one way to start" })).toBeVisible();
      await expect(
        page.getByRole("link", { name: /Fill out your petition/ }).filter({ hasText: "Answer one question" }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeVisible();
    });
  });
}
