import { expect, test } from "./test";

// QA-20261119-443: nothing scrolls sideways at large text, and a tall header never hides a focused control.

const PAGES = ["/", "/check?step=1", "/check?step=3", "/check?step=5", "/check?step=7", "/check?step=10", "/results?sample=riley", "/help", "/map"];

for (const [width, height, percent] of [[320, 568, 200], [320, 568, 150], [360, 640, 200], [390, 844, 200]] as const) {
  test(`no page scrolls sideways at ${width}x${height} with ${percent}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(path);
      await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
      const sizes = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sizes.sw, `${path} scrolls sideways`).toBeLessThanOrEqual(sizes.cw);
    }
  });
}

test("a header taller than a quarter of the window stops sticking and scroll-padding follows it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/check?step=1");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("header.exit-bar")!).position)).toBe("relative");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("header.exit-bar")!).position)).toBe("sticky");
  const { header, padding } = await page.evaluate(() => ({
    header: document.querySelector("header.exit-bar")!.getBoundingClientRect().height,
    padding: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
  }));
  expect(padding).toBeGreaterThanOrEqual(header);
  expect(padding).toBeLessThanOrEqual(header + 24);
});

for (const [width, height, percent] of [[320, 568, 200], [360, 640, 200], [320, 568, 150], [844, 390, 100]] as const) {
  test(`Shift+Tab never leaves a focused control under the header at ${width}x${height} with ${percent}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/check?step=7");
    await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator("footer a").last().focus();
    let stops = 0;
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press("Shift+Tab");
      // Smooth scrolling and the app's focus nudge run after the key press. Under a loaded parallel run two equal reads
      // 100ms apart can come before the nudge (QA-448 finding 10: top -20.5px once at 360x640 200%), so the position is
      // read until it holds still for 300ms, and the check then polls for up to 3s for the nudge to land.
      let last = "";
      let still = 0;
      for (let wait = 0; wait < 60 && still < 3; wait += 1) {
        await page.waitForTimeout(100);
        const now = await page.evaluate(() => `${window.scrollY}|${document.activeElement?.getBoundingClientRect().top ?? 0}`);
        still = now === last ? still + 1 : 0;
        last = now;
      }
      const read = () =>
        page.evaluate(() => {
          const el = document.activeElement;
          const header = document.querySelector("header.exit-bar")!;
          if (!el || el === document.body || header.contains(el) || el.textContent === "Skip to content") return null;
          const box = el.getBoundingClientRect();
          const style = getComputedStyle(header);
          const covered = style.position === "sticky" || style.position === "fixed" ? header.getBoundingClientRect().bottom : 0;
          return { name: `${el.tagName}#${el.id} ${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)} h=${Math.round(box.height)}`, top: box.top, bottom: box.bottom, covered };
        });
      const seen = await read();
      if (!seen) continue;
      stops += 1;
      await expect
        .poll(async () => {
          const now = await read();
          return now ? now.top - now.covered : 0;
        }, { message: `${seen.name} is under the header`, timeout: 3000 })
        .toBeGreaterThanOrEqual(-1);
      await expect
        .poll(async () => (await read())?.bottom ?? 0, { message: `${seen.name} is off the bottom`, timeout: 3000 })
        .toBeLessThanOrEqual(height + 1);
    }
    expect(stops).toBeGreaterThan(10);
  });
}

test("the title link is only as wide as its words, not the whole header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const widths = await page.evaluate(() => {
    const link = document.querySelector("header.exit-bar a[href='/']")!;
    const kids = [...link.children].map((c) => c.getBoundingClientRect().width);
    return { link: link.getBoundingClientRect().width, content: kids.reduce((a, b) => a + b, 0) };
  });
  expect(widths.link).toBeLessThan(widths.content + 80);
});
