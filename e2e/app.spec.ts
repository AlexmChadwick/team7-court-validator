import { expect, finishUpload, test } from "./test";
import type { BrowserContext, Page, Route } from "@playwright/test";
import path from "node:path";

const fixtures = path.resolve("test/fixtures/po0100");
const transparentPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X9BTAAAAAElFTkSuQmCC",
  "base64",
);

async function isolateApis(context: BrowserContext) {
  await context.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/tiles/")) {
      await route.fulfill({ status: 200, contentType: "image/png", body: transparentPng });
      return;
    }
    await route.abort("blockedbyclient");
  });
}

const samples = path.resolve("e2e/fixtures/samples");

// An upload skips the question form: the check runs on the read answers and lands on results.
async function upload(page: Page, file: string) {
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles(file);
  await finishUpload(page);
  await expect(page.getByRole("heading", { name: "What we read from your file" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
}

async function openResults(page: Page) {
  await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^13\. Review$/ }).click();
  await page.getByRole("link", { name: "Open the printable results" }).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByRole("group", { name: "Filter flags" })).toBeVisible();
}

test.beforeEach(async ({ context }) => {
  await isolateApis(context);
});

test.describe("local PO-0100 uploads", () => {
  test("reads the filled typed official form and shows rule flags", async ({ page }) => {
    await upload(page, path.join(fixtures, "po0100-filled-fictional.pdf"));
    await expect(page.getByRole("group", { name: "Filter flags" })).toBeVisible();
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await expect(page.getByText("Not legal advice", { exact: false }).first()).toBeVisible();
    // The read answers are on the question form behind the fix link.
    await page.getByRole("link", { name: "Fix what we read" }).first().click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { name: "Here's what we read" })).toBeVisible();
    await expect(page.getByText("Jordan Testcase", { exact: false }).first()).toBeVisible();
  });

  test("the read table header stays visible while its box scrolls", async ({ page }) => {
    await upload(page, path.join(fixtures, "po0100-filled-fictional.pdf"));
    await page.getByRole("link", { name: "Fix what we read" }).first().click();
    const region = page.getByRole("region", { name: "Fields read from the file" });
    await region.scrollIntoViewIfNeeded();
    await region.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const header = region.getByRole("columnheader", { name: "Field" });
    await expect(header).toBeVisible();
    const covered = await header.evaluate((th) => {
      const box = th.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + 4, box.top + box.height / 2);
      return top !== th && !th.contains(top);
    });
    expect(covered).toBe(false);
  });

  test("reads the Adobe-authored official form without uploading it", async ({ page }) => {
    await upload(page, path.join(fixtures, "po0100-blank.pdf"));
    await expect(page.getByRole("heading", { name: /could not recognize this as form PO-0100/i })).toBeVisible();
    await expect(page.getByText(/File: po0100-blank\.pdf/)).toBeVisible();
    await expect(page.getByText(/This may be the wrong document\./).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Fix what we read" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Answer the questions instead" })).toBeVisible();
  });

  test("reads an image-only scan with on-device OCR", async ({ page }) => {
    await upload(page, path.join(fixtures, "po0100-filled-fictional-scan.pdf"));
    // On-device OCR takes about 30 seconds on a loaded machine, so the render that follows gets a longer wait.
    const ocrWait = { timeout: 90_000 };
    await expect(page.getByText(/OCR|picture/i).first()).toBeVisible(ocrWait);
    await expect(page.getByRole("heading", { name: "Letters can be misread" })).toBeVisible(ocrWait);
    // The read answers are on the question form behind the fix link.
    await page.getByRole("link", { name: "Fix what we read" }).first().click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { name: "Here's what we read" })).toBeVisible();
    await expect(page.getByText("Jordan Testcase", { exact: false }).first()).toBeVisible();
  });
});

test.describe("bundled sample uploads go straight to the check", () => {
  test("a fillable PDF lands on results with the read panel and a secondary fix link", async ({ page }) => {
    await upload(page, path.join(samples, "dana.pdf"));
    await expect(page.getByRole("group", { name: "Filter flags" })).toBeVisible();
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await expect(page.getByText("File: dana.pdf")).toBeVisible();
    await expect(page.getByText("Make changes in your PDF or on the paper form", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Letters can be misread" })).toHaveCount(0);
    const panel = page.getByRole("region", { name: "What we read from your file" });
    await expect(panel.getByRole("link", { name: "Fix what we read" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Fix what we read" })).toHaveCount(1);
    // The form was never shown on the way to results.
    await expect(page.getByRole("navigation", { name: "Form steps" })).toHaveCount(0);
  });

  test("a scanned PDF shows the misread note near the top with a fix link", async ({ page }) => {
    await upload(page, path.join(samples, "dana-scan.pdf"));
    const note = page.getByRole("region", { name: "Letters can be misread" });
    await expect(note).toBeVisible();
    await expect(note.getByRole("link", { name: "Fix what we read" })).toBeVisible();
    // The note sits in the results header, above the flag list.
    const noteBox = await note.boundingBox();
    const firstFlag = await page.locator(".flag-card").first().boundingBox();
    expect(noteBox && firstFlag && noteBox.y < firstFlag.y).toBeTruthy();
    const target = await note.getByRole("link", { name: "Fix what we read" }).boundingBox();
    expect(target?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("Fix what we read opens the question form with the read answers", async ({ page }) => {
    await upload(page, path.join(samples, "dana-scan.pdf"));
    await page
      .getByRole("region", { name: "Letters can be misread" })
      .getByRole("link", { name: "Fix what we read" })
      .click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeFocused();
    await expect(page.getByRole("heading", { name: "Here's what we read" })).toBeVisible();
    await expect(page.getByText("File: dana-scan.pdf", { exact: false })).toBeVisible();
    await page.getByRole("navigation", { name: "Form steps" }).getByRole("button", { name: /^2\. Names$/ }).click();
    const petitioner = page.getByLabel("Your full name");
    await expect(petitioner).toHaveValue(/Dana/);
    await petitioner.fill("Dana Q. Morales");
    await openResults(page);
    // After a fix, the check uses the corrections and the misread warning steps back.
    await expect(page.getByRole("heading", { name: "Letters can be misread" })).toHaveCount(0);
    await expect(page.getByText("The check below uses your changes.", { exact: false })).toBeVisible();
  });

  test("the manual path from the upload page still opens a blank question form", async ({ page }) => {
    await page.goto("/upload");
    await page.getByRole("button", { name: "Choose a different way" }).click();
    await page.getByRole("link", { name: /Fill out your petition/ }).first().click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
    await expect(page.getByText("Step 1 of 14")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Here's what we read" })).toHaveCount(0);
    await openResults(page);
    await expect(page.getByRole("heading", { name: "What we read from your file" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Fix what we read" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Edit answers" })).toBeVisible();
  });
});

test.describe("AI review failures and safeguards", () => {
  const successBody = {
    status: "ok",
    model: "mock-reviewer",
    suggestions: [
      {
        issue: "Say who saw the second incident",
        why: "The description does not identify a witness.",
        question_to_ask_yourself: "Who, if anyone, was there?",
        severity: "worth-checking",
        incident: 2,
        category: "witness",
        source: "clarity",
      },
    ],
    disclaimer: "Mocked AI output. This is not legal advice.",
  };

  async function routeReview(page: Page, handler: (route: Route) => Promise<void>) {
    await page.route("**/api/review", handler);
    await page.goto("/results?sample=morgan");
    await expect(page.getByRole("region", { name: "AI review" })).toBeVisible();
  }

  test("automatically sends only a redacted copy for AI review", async ({ page }) => {
    const request = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/review", { timeout: 90_000 });
    await routeReview(page, (route) => route.fulfill({ status: 200, json: successBody }));
    const sent = await request;
    expect(sent.method()).toBe("POST");
    expect(sent.postData()).toContain("[REDACTED]");
    expect(sent.postData()).not.toMatch(/Morgan|Sam Patel|Oak Street/i);
  });

  test("does not send a review when the name finder cannot load", async ({ page }) => {
    let requests = 0;
    await page.route("**/models/rampart-edge/**", (route) => route.abort());
    await routeReview(page, (route) => {
      requests += 1;
      return route.fulfill({ status: 200, json: successBody });
    });
    await expect(page.getByRole("region", { name: "AI review" }).getByText(/Clarity review was not sent. The tool that hides personal details did not start/i)).toBeVisible({ timeout: 90_000 });
    expect(requests).toBe(0);
  });

  test("shows a successful mocked AI suggestion", async ({ page }) => {
    await routeReview(page, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(successBody) }));
    await expect(page.getByRole("region", { name: "AI review" }).getByText("Say who saw the second incident").first()).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText(/not legal advice/i).first()).toBeVisible();
  });

  test("shows retry time for a mocked 429", async ({ page }) => {
    await routeReview(page, (route) => route.fulfill({
      status: 429,
      headers: { "Retry-After": "75" },
      contentType: "application/json",
      body: JSON.stringify({ status: "unavailable", reason: "rate_limited" }),
    }));
    await expect(page.getByText(/try this review again in 2 minutes/i)).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText(/rule checks above are complete/i)).toBeVisible();
  });

  test("keeps rule checks when the review request times out", async ({ page }) => {
    await routeReview(page, (route) => route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ status: "unavailable", reason: "timeout" }),
    }));
    await expect(page.getByText(/rule checks above are complete/i)).toBeVisible({ timeout: 90_000 });
    await expect(page.locator(".flag-card").first()).toBeVisible();
  });

  test("keeps rule checks while offline", async ({ page, context }) => {
    await routeReview(page, async (route) => {
      await context.setOffline(true);
      await route.abort("internetdisconnected");
    });
    await expect(page.getByText(/rule checks above are complete/i)).toBeVisible({ timeout: 90_000 });
    await expect(page.locator(".flag-card").first()).toBeVisible();
  });
});

test("Quick Exit works by click and Escape", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.goto("/about");
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expect(page).toHaveURL("https://www.weather.gov/");

  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "About Petition Checker" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
});

test("the home page keeps Quick exit and the file check when the network drops", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("main h1")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Upload a finished petition/ })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "Pick one way to start" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
  await page.getByRole("link", { name: /Fill out your petition/ }).first().click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { level: 1, name: "Which county's court will get it?" })).toBeVisible();
});

test("about and map routes render with all network traffic mocked", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: /about/i }).first()).toBeVisible();
  await expect(page.getByText(/not legal advice/i).first()).toBeVisible();

  await page.goto("/map");
  await expect(page.getByRole("heading", { name: "Resource map" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /saved list|could not/i })).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeVisible();
});

test("map has a keyboard path and a list alternative", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("heading", { name: /^List of places \(\d+\)$/ })).toBeVisible();

  // Skip past the map straight to the list.
  await page.getByRole("button", { name: "Skip the map and go to the list" }).click();
  await expect(page.getByRole("heading", { name: /^List of places/ })).toBeFocused();

  // Search narrows the list and says so.
  const search = page.getByLabel("Search the list");
  await search.fill("fort wayne");
  await expect(page.getByText(/^Showing \d+ of \d+ places\.$/)).toBeVisible();
  const items = page.locator("#list-heading ~ ul > li");
  expect(await items.count()).toBeGreaterThan(0);
  for (const text of await items.allInnerTexts()) expect(text).toContain("Fort Wayne");
  await search.fill("");

  // Pins are named buttons.
  await expect(page.getByRole("button", { name: /Indiana Legal Services, Indianapolis office, Legal aid, Indianapolis/ })).toHaveCount(1);

  // "Show on map" moves focus into the place's details, and "Back to the list" returns it.
  const show = page.getByRole("button", { name: "Show Indiana Legal Services, Indianapolis office on the map" });
  await show.focus();
  await page.keyboard.press("Enter");
  const popup = page.locator(".po-map-popup");
  await expect(popup).toBeFocused();
  await expect(popup).toContainText("1200 Madison Ave");
  await expect(popup).toContainText(/Checked against an official page on/);
  await popup.getByRole("button", { name: "Back to the list" }).click();
  await expect(show).toBeFocused();
  await expect(popup).toHaveCount(0);

  // Place the suggestion pin without a mouse.
  await page.getByRole("button", { name: "Use the center of the map" }).click();
  await expect(page.getByLabel("Latitude")).toHaveValue(/^\d+\.\d{5}$/);
  await expect(page.getByLabel("Longitude")).toHaveValue(/^-\d+\.\d{5}$/);
  await expect(page.getByText(/Spot chosen/)).toBeVisible();
});

test("core pages fit a phone-sized viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/upload", "/about", "/map", "/results?sample=riley"]) {
    await page.goto(route);
    await expect(page.locator("main h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${route} should not scroll sideways`).toBeLessThanOrEqual(1);
    await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
  }
});
