import { expect, test } from "./test";

// QA-20261119-441: header wrap with large text, the Esc guards, the exit line, and a way back from Get help.

async function headerBoxes(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const header = document.querySelector("header.exit-bar")!;
    const title = header.querySelector("a[href='/']")!;
    const help = header.querySelector("a[href='/help']")!;
    const exit = [...header.querySelectorAll("button")].find((b) => /Quick exit/.test(b.textContent ?? ""))!;
    return {
      title: rect(title),
      help: rect(help),
      exit: rect(exit),
      height: header.getBoundingClientRect().height,
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
}

const overlap = (a: { left: number; right: number; top: number; bottom: number }, b: typeof a) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const [width, percent] of [[390, 150], [390, 200], [320, 150], [320, 200]] as const) {
  test(`the header wraps with nothing clipped or overlapping at ${width}px with ${percent}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/check"]) {
      await page.goto(path);
      await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
      const boxes = await headerBoxes(page);
      expect(overlap(boxes.title, boxes.help)).toBe(false);
      expect(overlap(boxes.title, boxes.exit)).toBe(false);
      expect(overlap(boxes.help, boxes.exit)).toBe(false);
      expect(boxes.exit.left).toBeGreaterThanOrEqual(0);
      expect(boxes.exit.right).toBeLessThanOrEqual(boxes.width);
      expect(boxes.scrollWidth).toBeLessThanOrEqual(boxes.width);
    }
  });
}

for (const width of [320, 360, 375, 390]) {
  test(`at default text the header stays one row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const boxes = await headerBoxes(page);
    expect(boxes.height).toBeLessThanOrEqual(75);
    expect(overlap(boxes.title, boxes.help)).toBe(false);
    expect(boxes.scrollWidth).toBeLessThanOrEqual(boxes.width);
  });
}

test("Esc during composition, held down, or already handled does not leave; a plain press does", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.goto("/check?step=7");
  const what = page.getByLabel("What happened");
  await what.fill("typing");
  for (const init of [{ isComposing: true, keyCode: 229 }, { repeat: true }]) {
    await what.evaluate((el, i) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...i })), init);
  }
  await expect(page).toHaveURL(/\/check/);
  await what.focus();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
});

test("the exit line shows on /check and /results, and Get help offers a way back", async ({ page }) => {
  await page.goto("/check");
  await expect(page.getByTestId("exit-note")).toHaveText("Quick exit and Esc clear your answers on this device.");
  await page.getByLabel("Name of the court").fill("Practice Court");
  await page.getByRole("banner").getByRole("link", { name: "Get help" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await page.getByRole("link", { name: "Back to your petition" }).click();
  await expect(page).toHaveURL(/\/check/);
  await expect(page.getByLabel("Name of the court")).toHaveValue("Practice Court");
  await page.goto("/results?sample=riley");
  await expect(page.getByTestId("exit-note")).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("exit-note")).toHaveCount(0);
});

test("the upload status stays one mounted node from the wait to the answer", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/review", async (route) => {
    await gate;
    return route.fulfill({ json: { status: "ok", model: "m", suggestions: [], disclaimer: "These are AI suggestions about clarity from Petition Checker." } });
  });
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
  await page.getByRole("button", { name: "Run the check" }).click({ timeout: 150_000 });
  const status = page.getByTestId("results-status");
  await expect(status).toContainText("Checking your petition");
  await status.evaluate((el) => ((el as HTMLElement & { _kept?: boolean })._kept = true));
  release();
  await expect(status).toContainText("Results are ready:", { timeout: 30_000 });
  expect(await status.evaluate((el) => (el as HTMLElement & { _kept?: boolean })._kept === true)).toBe(true);
});

test("Get help, then Back to your results, shows the finished review without waiting or asking again", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/review", (route) => {
    calls += 1;
    return route.fulfill({ json: { status: "ok", model: "m", suggestions: [], disclaimer: "These are AI suggestions about clarity from Petition Checker." } });
  });
  await page.goto("/upload");
  await page.getByLabel("Petition file").setInputFiles("public/samples/sample-petition-casey.pdf");
  await page.getByRole("button", { name: "Run the check" }).click({ timeout: 150_000 });
  await expect(page.getByTestId("results-status")).toContainText("Results are ready:", { timeout: 30_000 });
  const before = calls;
  await page.getByRole("banner").getByRole("link", { name: "Get help" }).click();
  await page.getByRole("link", { name: "Back to your results" }).click();
  await expect(page.locator(".flag-card").first()).toBeVisible();
  await expect(page.getByTestId("results-loading")).toHaveCount(0);
  expect(calls).toBe(before);
});
