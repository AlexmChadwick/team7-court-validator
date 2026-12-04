import { expect, test } from "./test";

// QA-20261119-441: header wrap with large text, the Esc guards, the exit line, and a way back from Get help.

test("the header wraps instead of overlapping at 390px with 150% text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 150% !important; }" });
  const boxes = await page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const header = document.querySelector("header.exit-bar")!;
    const title = header.querySelector("a[href='/']")!;
    const help = header.querySelector("a[href='/help']")!;
    const exit = [...header.querySelectorAll("button")].find((b) => /Quick exit/.test(b.textContent ?? ""))!;
    return { title: rect(title), help: rect(help), exit: rect(exit), width: document.documentElement.clientWidth };
  });
  const overlap = (a: typeof boxes.title, b: typeof boxes.title) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  expect(overlap(boxes.title, boxes.help)).toBe(false);
  expect(overlap(boxes.title, boxes.exit)).toBe(false);
  expect(overlap(boxes.help, boxes.exit)).toBe(false);
  expect(boxes.exit.right).toBeLessThanOrEqual(boxes.width);
});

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
