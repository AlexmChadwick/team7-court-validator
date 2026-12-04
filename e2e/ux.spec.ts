import { expect, test } from "./test";

test("results filter hides other flags on screen and print shows them all", async ({ page }) => {
  await page.goto("/results?sample=riley");
  const cards = page.locator(".flag-card");
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();

  await page.getByRole("button", { name: "Good to know" }).click();
  const visible = await cards.evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").length);
  expect(visible).toBeLessThan(total);

  await page.emulateMedia({ media: "print" });
  const printed = await cards.evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").length);
  expect(printed).toBe(total);
  await expect(page.getByRole("button", { name: "Quick exit" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Filter flags" })).toBeHidden();
});

test("print shows each finding's folded Details and More sources, then folds them back", async ({ page }) => {
  await page.goto("/results?sample=riley");
  const details = page.locator("details.flag-details").first();
  await expect(details.locator("> summary")).toBeVisible();
  const rule = details.getByText("The Indiana rule in plain words");
  await expect(rule).toBeHidden();
  const sources = page.locator("details.more-sources ul").first();
  await expect(sources).toBeHidden();

  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  await expect(rule).toBeVisible();
  await expect(sources).toBeVisible();
  expect((await sources.boundingBox())?.height ?? 0).toBeGreaterThan(0);

  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({ media: "screen" });
  await expect(rule).toBeHidden();
  await expect(sources).toBeHidden();
});

test("reduced motion turns off smooth scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
});

test.describe("Quick exit on a phone held sideways at 200% text", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test("stays in reach after scrolling", async ({ page }) => {
    await page.goto("/results?sample=riley");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await expect(page.getByTestId("quick-exit-pinned")).toBeInViewport();
    await expect(page.getByTestId("quick-exit-pinned")).toHaveAccessibleName("Quick exit");
  });
});

test.describe("Quick exit on a phone held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test("stays in reach after scrolling and while the chat sheet is open", async ({ page }) => {
    await page.goto("/results?sample=riley");
    await expect(page.locator(".flag-card").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeInViewport();

    await page.getByRole("button", { name: "Ask a question" }).click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeInViewport();
  });
});

test("with the floating desktop chat open, Escape is still Quick exit", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ask a question" }).click();
  const panel = page.getByRole("region", { name: "Virtual assistant" });
  await expect(panel.getByLabel("Your question")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
});

test("the floating desktop chat leaves Quick exit to the page header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ask a question" }).click();
  const sheet = page.getByRole("region", { name: "Virtual assistant" });
  await expect(sheet.getByRole("button", { name: "Close" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Quick exit" })).toBeHidden();
  await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
  await expect(page.locator("main#main")).not.toHaveAttribute("inert");
  await expect(page.locator("main#main")).not.toHaveAttribute("aria-hidden");
});

test.describe("upload errors", () => {
  test("says the reader did not load, not that the file is damaged, when offline", async ({ page, context }) => {
    await page.goto("/upload");
    await expect(page.getByLabel("Petition file")).toBeVisible();
    await context.setOffline(true);
    await page.getByLabel("Petition file").setInputFiles({
      name: "petition.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF\n"),
    });
    const alert = page.getByRole("alert");
    await expect(alert).toHaveCount(1);
    await expect(alert).toContainText(/check your connection/i);
    await expect(alert).not.toContainText(/damaged/i);
    await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
  });

  test("turns away a file over 15 MB without reading it into memory", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __reads: number };
      w.__reads = 0;
      const original = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = function (this: Blob) {
        w.__reads += 1;
        return original.call(this);
      };
    });
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles({
      name: "big.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(16 * 1024 * 1024, 0x20),
    });
    await expect(page.getByRole("alert")).toContainText("larger than 15 MB");
    expect(await page.evaluate(() => (window as unknown as { __reads: number }).__reads)).toBe(0);
  });
});

test("an AI suggestion's source link says it opens a new tab", async ({ page, context }) => {
  await context.unrouteAll({ behavior: "ignoreErrors" });
  const reviewRequests: { method: string; url: string; body: Record<string, unknown> }[] = [];
  await context.route("**/api/review", (route) => {
    const request = route.request();
    reviewRequests.push({
      method: request.method(),
      url: request.url(),
      body: request.postDataJSON() as Record<string, unknown>,
    });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        model: "mock-reviewer",
        suggestions: [
          {
            issue: "Say where the second incident happened",
            why: "The description does not give a place.",
            question_to_ask_yourself: "Where were you?",
            severity: "worth-checking",
            incident: 2,
            category: "where",
            source: "PO-0102",
          },
        ],
        disclaimer: "Mocked AI output. This is not legal advice.",
      }),
    });
  });
  await context.route("**/api/chat", (route) => route.abort("blockedbyclient"));
  await page.goto("/results?sample=morgan");
  const review = page.getByRole("region", { name: "AI review" });
  await expect(review.getByText("Say where the second incident happened").first()).toBeVisible({ timeout: 90_000 });
  await review.getByText("Show details").first().click();
  expect(reviewRequests).toHaveLength(1);
  const [reviewRequest] = reviewRequests;
  expect(reviewRequest.method).toBe("POST");
  expect(new URL(reviewRequest.url).origin).toBe(new URL(page.url()).origin);
  expect(new URL(reviewRequest.url).pathname).toBe("/api/review");
  expect(Object.keys(reviewRequest.body)).toEqual(["text"]);
  const text = String(reviewRequest.body.text);
  expect(text).toContain("[REDACTED]");
  expect(text).not.toMatch(/Morgan Ellis|Sam Patel|Oak Street/i);
  await expect(page.getByRole("link", { name: /PO-0102, Indiana instructions for the petition \(opens in a new tab\)/ })).toBeVisible();
});

test.describe("chat sheet on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("moves focus into the sheet without opening the keyboard, and back on close", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Ask a question" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await expect(sheet).toBeFocused();
    await expect(page.getByLabel("Your question")).not.toBeFocused();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(toggle).toBeFocused();
  });

  test("makes page behind the sheet inert and aria-hidden with dialog modal semantics", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Ask a question" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("aria-modal", "true");

    const main = page.locator("main#main");
    const header = page.locator("header.exit-bar");
    const footer = page.locator("footer");

    await expect(main).toHaveAttribute("inert");
    await expect(main).toHaveAttribute("aria-hidden", "true");
    await expect(header).toHaveAttribute("inert");
    await expect(header).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("nav[aria-label='Main']")).toHaveCount(0);
    await expect(footer).toHaveAttribute("inert");
    await expect(footer).toHaveAttribute("aria-hidden", "true");
  });

  test("keeps Quick exit reachable and working while the sheet is open", async ({ page, context }) => {
    await context.route("https://www.weather.gov/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "Ask a question" }).click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    const quickExit = sheet.getByRole("button", { name: "Quick exit" });
    await expect(quickExit).toBeVisible();
    await expect(quickExit).toBeEnabled();
    await quickExit.click();
    await expect(page).toHaveURL("https://www.weather.gov/");
  });

  test("Escape closes the sheet without also triggering Quick exit", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Ask a question" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(toggle).toBeFocused();
  });

  test("starter questions and Clear chat keep focus inside the sheet", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.context().unrouteAll({ behavior: "ignoreErrors" });
    await page.route("**/api/**", (route) =>
      route.request().url().includes("/api/chat")
        ? route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ status: "ok", answer: "A protection order is a court order.", links: [], in_scope: true, urgent: false }),
          })
        : route.abort("blockedbyclient"),
    );
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Ask a question" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await sheet.getByRole("button", { name: "What is a protection order?" }).click();
    await expect(sheet.getByRole("log")).toContainText("A protection order is a court order.");
    await expect(sheet).toBeFocused();
    await sheet.getByRole("button", { name: "Clear chat" }).click();
    await expect(sheet).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(toggle).toBeFocused();
  });

  test("restores background roots and interactivity when the sheet closes", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Ask a question" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Virtual assistant" });
    await expect(sheet).toBeVisible();
    await expect(page.locator("main#main")).toHaveAttribute("inert");

    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();

    const main = page.locator("main#main");
    const header = page.locator("header.exit-bar");
    const footer = page.locator("footer");

    await expect(main).not.toHaveAttribute("inert");
    await expect(main).not.toHaveAttribute("aria-hidden");
    await expect(header).not.toHaveAttribute("inert");
    await expect(header).not.toHaveAttribute("aria-hidden");
    await expect(page.locator("nav[aria-label='Main']")).toHaveCount(0);
    await expect(footer).not.toHaveAttribute("inert");
    await expect(footer).not.toHaveAttribute("aria-hidden");
    await expect(toggle).toBeFocused();
  });

  test("closes the sheet and clears inert state on a route change", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ask a question" }).click();
    await expect(page.getByRole("dialog", { name: "Virtual assistant" })).toBeVisible();
    await expect(page.locator("main#main")).toHaveAttribute("inert");

    await page.evaluate(() => {
      history.pushState({}, "", "/help");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole("dialog", { name: "Virtual assistant" })).toBeHidden();
    await expect(page.locator("main#main")).not.toHaveAttribute("inert");
    await expect(page.locator("main#main")).not.toHaveAttribute("aria-hidden");
    await expect(page.locator("header.exit-bar")).not.toHaveAttribute("inert");
    await expect(page.locator("nav[aria-label='Main']")).toHaveCount(0);
    await expect(page.locator("footer")).not.toHaveAttribute("inert");
  });
});
