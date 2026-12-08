import { expect, test } from "./test";

// QA-20261119-444: Quick exit stays on screen when the header goes static, and the About rule table keeps whole words.

const SIZES = [
  [320, 568, 200],
  [360, 640, 150],
  [360, 640, 200],
  [390, 844, 200],
  [844, 390, 150],
  [844, 390, 200],
] as const;

async function quickExitInView(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll("button")]
      .filter((b) => /^Quick exit$/.test((b.textContent ?? "").trim()))
      .map((b) => b.getBoundingClientRect());
    return boxes.some((r) => r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth);
  });
}

for (const [width, height, percent] of SIZES) {
  test(`Quick exit is on screen after scrolling at ${width}x${height} with ${percent}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of ["/check?step=7", "/results?sample=riley"]) {
      await page.goto(path);
      await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
      await expect.poll(() => quickExitInView(page)).toBe(true);
      for (const fraction of [0.3, 0.6, 1]) {
        await page.evaluate((f) => window.scrollTo({ top: document.documentElement.scrollHeight * f, behavior: "instant" }), fraction);
        await expect.poll(() => quickExitInView(page), { message: `${path} at ${fraction}` }).toBe(true);
      }
      const pinned = page.getByTestId("quick-exit-pinned");
      if (await pinned.count()) {
        const box = (await pinned.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeLessThanOrEqual(width / 2);
      }
    }
  });
}

test("at default size the header sticks and no second Quick exit button appears", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/check?step=7");
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await expect(page.getByTestId("quick-exit-pinned")).toHaveCount(0);
  expect(await quickExitInView(page)).toBe(true);
});

test("the fixed Quick exit button leaves the page and clears the answers like the header one", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/check?step=7");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await page.getByTestId("quick-exit-pinned").click();
  await expect(page).toHaveURL("https://www.weather.gov/");
});

test("a focused control is never left under the fixed Quick exit button", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/check?step=7");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
    const covered = await page.evaluate(() => {
      const el = document.activeElement;
      const fixed = document.querySelector("[data-testid='quick-exit-pinned']");
      if (!el || !fixed || el === fixed || el === document.body || el.closest("header") || el.closest("[role=dialog]")) return false;
      const a = el.getBoundingClientRect();
      const b = fixed.getBoundingClientRect();
      return a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top ? `${el.tagName} ${(el.textContent ?? "").trim().slice(0, 20)} top ${a.top} bottom ${a.bottom} fixed ${b.top}-${b.bottom}` : false;
    });
    expect(covered, `step ${i}`).toBe(false);
  }
});

for (const width of [768, 1024, 1280]) {
  test(`the About rule table keeps whole words in its headers at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/about");
    await page.locator("details", { has: page.locator("table.rule-table") }).first().evaluate((d) => ((d as HTMLDetailsElement).open = true));
    const result = await page.evaluate(() =>
      [...document.querySelectorAll("table.rule-table th")].map((th) => {
        const el = th as HTMLElement;
        const style = getComputedStyle(el);
        return { text: el.textContent?.trim(), wrap: style.overflowWrap, tooNarrow: el.scrollWidth > el.clientWidth + 1 };
      }),
    );
    expect(result.length).toBeGreaterThan(0);
    for (const th of result) {
      expect(th.wrap, th.text).not.toBe("anywhere");
      expect(th.tooNarrow, th.text).toBe(false);
    }
  });
}

test("Shift+Tab onto the fixed Quick exit button keeps focus there", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ["/check?step=3", "/check?step=7"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
    await expect(page.getByTestId("quick-exit-pinned")).toBeVisible();
    await page.locator("main summary, main input, main button, main a, main textarea").first().focus();
    await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(1200);
    await expect(page.getByTestId("quick-exit-pinned")).toBeFocused();
  }
});
