import { expect, test } from "./test";
import type { BrowserContext, Page } from "@playwright/test";

// QA-20261105-47 #3: after Quick exit, the browser Back button must not bring back a page that shows the petition.
// Nothing leaves the machine: the "previous site", the exit page, and every /api call are answered here.
const PREVIOUS = "https://previous.example/";
// Names are hidden on the results page by default, so also match what the page derives from the petition.
const SENSITIVE = /sample petition|worth a closer look|Morgan|Sam Patel|Oak Street|Bloomington/;

async function offline(context: BrowserContext) {
  await context.route(PREVIOUS, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Previous</title><p>Previous site</p>" }),
  );
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title><p>Weather</p>" }),
  );
}

async function chatWithMapLink(page: Page) {
  await page.route("**/api/**", async (route) => {
    if (!route.request().url().includes("/api/chat")) {
      await route.abort("blockedbyclient");
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        answer: "The resource map lists courts, legal aid, and advocacy organizations.",
        links: [{ title: "Resource map for this site", url: "/map" }],
        in_scope: true,
        urgent: false,
      }),
    });
  });
}

async function openResults(page: Page) {
  await page.goto(PREVIOUS);
  await page.goto("/results?sample=morgan");
  await expect(page.locator("main")).toContainText(SENSITIVE);
}

async function expectBackIsSafe(page: Page) {
  await expect(page).toHaveURL("https://www.weather.gov/");
  await page.goBack();
  await expect(page).toHaveURL(PREVIOUS);
  await expect(page.locator("body")).not.toContainText(SENSITIVE);
  // and Back once more never reaches an app page either
  const before = page.url();
  await page.goBack().catch(() => null);
  expect(page.url()).not.toMatch(/\/results|\/check|sample=/);
  expect(before).toBe(PREVIOUS);
}

test("results, map via a chat link, Quick exit, Back: the petition does not come back", async ({ page, context }) => {
  await offline(context);
  await chatWithMapLink(page);
  await openResults(page);
  await page.getByRole("button", { name: "Ask a question" }).click();
  const chat = page.getByRole("region", { name: "Virtual assistant" });
  await chat.getByLabel("Your question").fill("Where can I find a local office?");
  await chat.getByRole("button", { name: "Send" }).click();
  await chat.getByRole("link", { name: "Resource map for this site" }).click();
  await expect(page).toHaveURL(/\/map$/);
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expectBackIsSafe(page);
});

test("results, home via the site title, Quick exit, Back: the petition does not come back", async ({ page, context }) => {
  await offline(context);
  await chatWithMapLink(page);
  await openResults(page);
  await page.getByRole("link", { name: "Petition Checker" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await page.keyboard.press("Escape");
  await expectBackIsSafe(page);
});

test("on a phone, a chat link out of the sheet replaces history too", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await offline(context);
  await chatWithMapLink(page);
  await openResults(page);
  await page.getByRole("button", { name: "Ask a question" }).click();
  const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
  await sheet.getByLabel("Your question").fill("Where can I find a local office?");
  await sheet.getByRole("button", { name: "Send" }).click();
  await sheet.getByRole("link", { name: "Resource map for this site" }).click();
  await expect(page).toHaveURL(/\/map$/);
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expectBackIsSafe(page);
});

for (const path of ["/", "/upload", "/check", "/results?sample=morgan", "/help", "/map", "/words", "/about"]) {
  test(`Quick exit from ${path} leaves no app page one step back`, async ({ page, context }) => {
    await offline(context);
    await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
    await page.goto(PREVIOUS);
    await page.goto(path);
    await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
    await expectBackIsSafe(page);
  });
}

for (const [label, path] of [
  ["Check a file", "/upload"],
  ["Fill out your petition", "/check"],
  ["Get help", "/help"],
  ["Resource map", "/map"],
  ["Word list", "/words"],
  ["About", "/about"],
] as const) {
  test(`main navigation from results to ${path} cannot bury petition state in history`, async ({ page, context }) => {
    await offline(context);
    await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
    await openResults(page);
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path.replace("/", "\\/")}$`));
    if (path === "/check") {
      await expect(page.getByRole("heading", { level: 1, name: "Where will you file?" })).toBeVisible();
    }
    await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
    await expectBackIsSafe(page);
  });
}

// verify13: the skip link is a same-page anchor. Following it added "/results#main" as a new entry, so Quick exit
// replaced only that one and Back reached /results?sample=morgan again.
test("skip link, then Quick exit from results: Back does not reach the results page", async ({ page, context }) => {
  await offline(context);
  await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
  await openResults(page);
  const before = await page.evaluate(() => history.length);
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => history.length)).toBe(before);
  await expect(page).not.toHaveURL(/#main/);
  await expect(page.locator("main")).toBeFocused();
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expectBackIsSafe(page);
});

test("Escape on results, after in-page links, leaves no app page in history", async ({ page, context }) => {
  await offline(context);
  await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
  await openResults(page);
  const before = await page.evaluate(() => history.length);
  // in-page links on results and the pages they lead to all replace the entry
  await page.locator("main").getByRole("link", { name: "Talk with an advocate" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Check a file", exact: true }).click();
  await expect(page).toHaveURL(/\/upload$/);
  expect(await page.evaluate(() => history.length)).toBe(before);
  await page.keyboard.press("Escape");
  await expectBackIsSafe(page);
});

test("typed practice answers, Quick exit, Back: no app page and nothing typed comes back", async ({ page, context }) => {
  await offline(context);
  await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
  await page.goto(PREVIOUS);
  await page.goto("/");
  const before = await page.evaluate(() => history.length);
  await page.getByRole("main").getByRole("button", { name: "Fill out your petition" }).click();
  await expect(page).toHaveURL(/\/check$/);
  const field = page.locator("main").getByRole("textbox").first();
  await field.fill("Zorvath Practice");
  expect(await page.evaluate(() => history.length)).toBe(before);
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expectBackIsSafe(page);
  await expect(page.locator("body")).not.toContainText("Zorvath");
});

test("upload goes straight to results without adding history, and Quick exit, Back stays safe", async ({ page, context }) => {
  await offline(context);
  await page.route("**/api/**", (route) => route.abort("blockedbyclient"));
  await page.goto(PREVIOUS);
  await page.goto("/upload");
  const before = await page.evaluate(() => history.length);
  await page.getByLabel("Petition file").setInputFiles("e2e/fixtures/samples/dana.pdf");
  await expect(page).toHaveURL(/\/results$/, { timeout: 150_000 });
  await expect(page.getByText("File: dana.pdf")).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(before);
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expectBackIsSafe(page);
  await expect(page.locator("body")).not.toContainText("dana.pdf");
});
