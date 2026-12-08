import { EXIT_URL, expect, fillCompletePetition, next, openPastIntro, test } from "./test";

test.describe("the intro", () => {
  test("opens on the first visit, takes three steps, and lands on Home", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByText("Step 1 of 3")).toBeVisible();
    await expect(page.getByRole("link", { name: /Go to Indiana e-filing/ })).toHaveAttribute("target", "_blank");
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/welcome\/safety$/);
    await expect(page.getByRole("heading", { level: 1, name: "Press Esc to leave right away" })).toBeFocused();
    await expect(page.getByText("Step 2 of 3")).toBeVisible();
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Have you already filled out your petition?" })).toBeFocused();
    await expect(page.getByText("Step 3 of 3")).toBeVisible();
    await page.getByRole("button", { name: "Skip intro" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "What do you want to do?" })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/$/);
  });

  test("writes nothing to the device but the intro flag until the person types an answer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Skip intro" }).click();
    await page.goto("/about");
    expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage), document.cookie])).toEqual([[], ["po-checker:intro"], ""]);
  });

  test("an unknown address goes to the start", async ({ page }) => {
    await page.goto("/no-such-page");
    await expect(page).toHaveURL(/\/welcome$/);
  });
});

test.describe("Quick exit", () => {
  test("Esc leaves for weather.gov and deletes every kind of storage on this site", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await page.getByLabel("Your full name").fill("Jordan Ellis");
    await page.evaluate(async () => {
      localStorage.setItem("left-behind", "x");
      await new Promise<void>((resolve) => {
        const open = indexedDB.open("left-behind-db");
        open.onsuccess = () => {
          open.result.close();
          resolve();
        };
      });
      await caches.open("left-behind-cache");
    });
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL);
    await page.goto("/about");
    const left = await page.evaluate(async () => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      databases: (await indexedDB.databases()).map((db) => db.name),
      caches: await caches.keys(),
    }));
    expect(left).toEqual({ local: [], session: [], databases: [], caches: [] });
  });

  test("after several screens, Back from weather.gov never reaches the petition", async ({ page }) => {
    await page.route("https://example.org/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>before</p>" }));
    await page.goto("https://example.org/");
    await openPastIntro(page, "/fill");
    await page.getByLabel("County").selectOption("Monroe");
    await next(page);
    await next(page);
    await page.getByLabel("Your full name").fill("Jordan Ellis");
    await page.getByRole("button", { name: /Quick exit/ }).click();
    await expect(page).toHaveURL(EXIT_URL);
    await page.goBack();
    await expect(page).not.toHaveURL(/\/fill/);
    await expect(page.getByText("Jordan Ellis")).toHaveCount(0);
  });

  test("Back from weather.gov goes to the site you came from", async ({ page }) => {
    await page.route("https://example.org/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>before</p>" }));
    await page.goto("https://example.org/");
    // Opened once, then moved through only inside the site: the intro, a step that pushes its own entry, and help.
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await page.getByRole("link", { name: "Continue", exact: true }).click();
    await expect(page).toHaveURL(/\/welcome\/safety$/);
    await page.getByRole("link", { name: "Continue", exact: true }).click();
    await expect(page).toHaveURL(/\/welcome\/start$/);
    await page.getByRole("link", { name: /No, help me fill it out/ }).click();
    await expect(page).toHaveURL(/\/fill\/court$/);
    await page.getByLabel("County").selectOption("Monroe");
    await next(page);
    await expect(page).toHaveURL(/\/fill\/county-reason$/);
    await page.getByRole("banner").getByRole("link", { name: "Get help" }).click();
    await expect(page).toHaveURL(/\/help$/);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL);
    await page.goBack();
    await expect(page).toHaveURL("https://example.org/");
    await expect(page.getByText("before")).toBeVisible();
  });

  test("the first Esc closes an open window, the next one leaves", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPastIntro(page, "/fill/names");
    await page.getByRole("button", { name: /All steps/ }).click();
    await expect(page.getByRole("dialog", { name: "Your petition" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Your petition" })).toBeHidden();
    await expect(page).toHaveURL(/\/fill\/names$/);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL);
  });

  test("an Esc that ends typing in another script, or is held down, does not leave", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await page.getByLabel("Your full name").focus();
    await page.evaluate(() => {
      const field = document.activeElement as HTMLElement;
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, isComposing: true }));
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, repeat: true }));
    });
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/fill\/names$/);
  });

  test("Quick exit stays in reach with very large text", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "300%";
    });
    await page.mouse.wheel(0, 2000);
    await expect(page.getByRole("button", { name: /Quick exit/ }).last()).toBeInViewport();
  });

  test("Quick exit appears when the text is made larger while the page is scrolled down", async ({ page }) => {
    await openPastIntro(page, "/words");
    // Both at once, so no scroll comes after the header stops sticking.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "300%";
      window.scrollTo({ top: 2000, behavior: "instant" });
    });
    await expect(page.getByRole("button", { name: /Quick exit/ }).last()).toBeInViewport();
  });
});

test.describe("answers in this tab", () => {
  test("survive a reload, and Start over erases them", async ({ page }) => {
    await fillCompletePetition(page);
    await page.reload();
    await page.goto("/fill/names");
    await expect(page.getByLabel("Your full name")).toHaveValue("Jordan Ellis");
    await page.goto("/fill/download");
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page).toHaveURL(/\/fill\/court$/);
    await page.goto("/fill/names");
    await expect(page.getByLabel("Your full name")).toHaveValue("");
  });
});

test.describe("the AI check", () => {
  const ok = {
    status: "ok",
    model: "mock-reviewer",
    suggestions: [
      {
        issue: "Say who saw the second incident.",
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

  test("sends only a copy with names and addresses taken out", async ({ page }) => {
    const request = page.waitForRequest((sent) => new URL(sent.url()).pathname === "/api/review", { timeout: 90_000 });
    await page.route("**/api/review", (route) => route.fulfill({ json: ok }));
    await openPastIntro(page, "/fill/check?sample=morgan");
    const sent = await request;
    expect(sent.postData()).toContain("[REDACTED]");
    expect(sent.postData()).not.toMatch(/Morgan|Sam Patel|Oak Street/i);
    await expect(page.getByText("Say who saw the second incident.")).toBeVisible();
  });

  test("sends nothing when the tool that takes out personal details can't start", async ({ page }) => {
    let requests = 0;
    await page.route("**/models/rampart-edge/**", (route) => route.abort());
    await page.route("**/api/review", (route) => {
      requests += 1;
      return route.fulfill({ json: ok });
    });
    await openPastIntro(page, "/fill/check?sample=morgan");
    await expect(page.getByText(/couldn’t start in this browser/)).toBeVisible({ timeout: 90_000 });
    expect(requests).toBe(0);
  });

  test("says so when the service is down, and the other checks still show", async ({ page }) => {
    await page.route("**/api/review", (route) => route.fulfill({ status: 502, contentType: "text/plain", body: "Bad gateway" }));
    await openPastIntro(page, "/fill/check?sample=morgan");
    await expect(page.getByText("The AI check isn’t working right now.", { exact: false })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/to look at before you print|Nothing to fix/);
  });
});
