import type { Page } from "@playwright/test";
import { CLEAR_STORY, EXIT_URL, expect, next, openPastIntro, test } from "./test";

// The rest of the suite runs with reduced motion (playwright.config.ts). These run with motion on.
test.use({ contextOptions: { reducedMotion: "no-preference" } });

/**
 * Starts recording which properties begin a transition on elements matching a selector. Events, not a look at
 * what is running, so a slow machine can't miss a transition that has already finished.
 */
async function recordTransitions(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const seen: string[] = [];
    (window as unknown as { transitionsSeen: string[] }).transitionsSeen = seen;
    document.addEventListener("transitionrun", (event) => {
      if ((event.target as Element).matches(selector)) seen.push(event.propertyName);
    });
  }, selector);
  return () => page.evaluate(() => (window as unknown as { transitionsSeen: string[] }).transitionsSeen);
}

/**
 * Starts noting, every frame, which page-change animations are running (React runs them as view transitions on
 * pseudo-elements, which send no events). A move lasts 300ms, many frames, so a slow machine can't miss one.
 */
async function recordPageMotion(page: Page) {
  // Let a move that is still running finish first, so it isn't counted as the next one.
  await page.waitForFunction(() => !document.documentElement.getAnimations({ subtree: true }).some((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition")));
  await page.evaluate(() => {
    const seen = new Set<string>();
    (window as unknown as { pageMotionSeen: Set<string> }).pageMotionSeen = seen;
    const look = () => {
      for (const animation of document.documentElement.getAnimations({ subtree: true })) {
        const pseudo = (animation.effect as KeyframeEffect | null)?.pseudoElement ?? "";
        const name = (animation as CSSAnimation).animationName;
        if (pseudo.startsWith("::view-transition") && typeof name === "string") seen.add(name);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  return () => page.evaluate(() => [...(window as unknown as { pageMotionSeen: Set<string> }).pageMotionSeen].filter((name) => name.startsWith("page-")).sort());
}

/** Makes panels and checks take 2 seconds to grow and shrink, so a test can look at them on the way. */
async function slowPanels(page: Page) {
  await page.evaluate(() => document.documentElement.style.setProperty("--dur-medium", "2000ms"));
}

/** Counts every view transition the page starts, from its first script on. Call before the page opens. */
async function countViewTransitions(page: Page) {
  await page.addInitScript(() => {
    const start = Document.prototype.startViewTransition;
    (window as unknown as { viewTransitions: number }).viewTransitions = 0;
    Document.prototype.startViewTransition = function (...args: Parameters<Document["startViewTransition"]>) {
      (window as unknown as { viewTransitions: number }).viewTransitions += 1;
      return start.apply(this, args);
    };
  });
  return () => page.evaluate(() => (window as unknown as { viewTransitions: number }).viewTransitions);
}

test.describe("moving between screens", () => {
  test("Next slides the step forward, Back slides it back, and the new heading has focus", async ({ page }) => {
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    let seen = await recordPageMotion(page);
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await expect.poll(seen).toEqual(["page-fade-in", "page-fade-out", "page-from-right", "page-to-left"]);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    seen = await recordPageMotion(page);
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: "Back", exact: true }).click();
    await expect.poll(seen).toEqual(["page-fade-in", "page-fade-out", "page-from-left", "page-to-right"]);
  });

  test("the browser's Back button slides back too", async ({ page }) => {
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await expect(page).toHaveURL(/county-reason$/);
    const seen = await recordPageMotion(page);
    await page.goBack();
    await expect.poll(seen).toContain("page-from-left");
  });

  test("Back in the middle of a slide shows the earlier step at once instead of waiting", async ({ page }) => {
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    await page.evaluate(() => document.documentElement.style.setProperty("--dur-page", "10s"));
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true }).some((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition")));
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: /Which county/ })).toBeVisible({ timeout: 1_000 });
  });

  test("going somewhere unrelated fades through", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    const seen = await recordPageMotion(page);
    await page.getByRole("link", { name: "Get help" }).first().click();
    await expect.poll(seen).toEqual(["page-fade-in", "page-fade-out", "page-grow"]);
  });

  test("nothing moves when the page first loads, even when it is sent on to the intro", async ({ page }) => {
    const started = await countViewTransitions(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await page.waitForTimeout(500);
    expect(await started()).toBe(0);
  });

  test("Quick exit can be clicked while a screen is still moving", async ({ page }) => {
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    // A long move, so the click lands in the middle of it.
    await page.evaluate(() => document.documentElement.style.setProperty("--dur-page", "10s"));
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true }).some((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition")));
    await page.getByRole("button", { name: /Quick exit/ }).first().click();
    // Well inside the 10s move. Not 1s: Quick exit first steps back past the form's entry, and WebKit can be slow
    // to report that under load.
    await expect(page).toHaveURL(EXIT_URL, { timeout: 3_000 });
  });
});

test.describe("motion", () => {
  test("a disclosure grows open, and while it closes it is out of reach before it goes", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    const button = page.getByRole("button", { name: "I’m not sure" });
    const seen = await recordTransitions(page, ".v2-collapse");
    await button.click();
    await expect.poll(seen).toEqual(expect.arrayContaining(["grid-template-rows", "opacity"]));
    await expect(page.locator(".v2-collapse")).toHaveAttribute("data-phase", "open");
    await button.click();
    await expect(page.locator(".v2-collapse")).toHaveAttribute("inert", "");
    await expect(page.locator(".v2-collapse")).toHaveCount(0);
  });

  test("the phone sheet slides up, and Esc still closes it first and then leaves at once", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPastIntro(page, "/fill/names");
    const seen = await recordTransitions(page, "dialog.sheet");
    await page.getByRole("button", { name: /All steps/ }).click();
    await expect.poll(seen).toContain("transform");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Your petition" })).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL, { timeout: 1_000 });
  });

  test("Quick exit doesn't wait for anything to finish moving", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    await page.getByRole("button", { name: "I’m not sure" }).click();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(EXIT_URL, { timeout: 1_000 });
  });

  test("the next step's segment fills from the left", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    const seen = await recordTransitions(page, "button[aria-haspopup] span.absolute");
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await expect.poll(seen).toContain("transform");
  });
});

test.describe("checks", () => {
  const checks = "[aria-live] .v2-collapse";

  test("a check grows in when the person leaves the answer, and once it's fixed it shrinks away, out of reach as it goes", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    const name = page.getByLabel("Their full legal name");
    const seen = await recordTransitions(page, checks);
    await name.focus();
    await page.getByLabel("Their age").focus();
    await expect(page.getByText("Add their name", { exact: true })).toBeVisible();
    await expect.poll(seen).toEqual(expect.arrayContaining(["grid-template-rows", "opacity"]));
    await slowPanels(page);
    await name.fill("Sam Patel");
    const leaving = page.locator(`${checks}[data-phase="closing"]`).filter({ hasText: "Add their name" });
    await expect(leaving).toHaveAttribute("aria-hidden", "true");
    await expect(leaving).toHaveAttribute("inert", "");
    expect(await name.getAttribute("aria-describedby")).not.toMatch(/-check/);
    await expect(leaving).toHaveCount(0, { timeout: 5_000 });
  });

  test("a vague story's card shrinks away while the line saying it's clear grows in", async ({ page }) => {
    await openPastIntro(page, "/fill/incidents");
    await next(page);
    await next(page);
    const story = page.getByLabel("What did they do or say?");
    await story.fill("He was mean and scary.");
    await story.blur();
    await expect(story).toHaveAttribute("aria-invalid", "true");
    await slowPanels(page);
    await story.fill(CLEAR_STORY);
    await expect(page.locator(`${checks}[data-phase="closing"]`).first()).toContainText("Say exactly");
    await expect(page.locator(`${checks}[data-phase="entering"]`)).toContainText("This says clearly what happened.");
    await expect(page.locator(`${checks}[data-phase="closing"]`)).toHaveCount(0, { timeout: 5_000 });
    await expect(page.locator(checks)).toHaveCount(1);
  });

  test("checks already there when a screen opens don't move, and the screen being left doesn't show its checks", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await next(page);
    await expect(page).toHaveURL(/\/fill\/address$/);
    const seen = await recordTransitions(page, checks);
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.getByText("Add their name", { exact: true })).toBeVisible();
    await expect(page.locator(checks).first()).toHaveAttribute("data-phase", "open");
    await page.waitForTimeout(400);
    expect(await seen()).toEqual([]);
  });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("panels open and close at once, with nothing left behind", async ({ page }) => {
    await openPastIntro(page, "/welcome/start");
    const button = page.getByRole("button", { name: "I’m not sure" });
    await button.click();
    await expect(page.getByText("If you wrote your answers")).toBeVisible();
    // Closed, and off the page by the next task: no closing phase. With motion on it stays for 250ms.
    const left = await page.evaluate(async () => {
      [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("I’m not sure"))?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      return document.querySelectorAll(".v2-collapse").length;
    });
    expect(left).toBe(0);
  });

  test("a fixed check goes at once", async ({ page }) => {
    await openPastIntro(page, "/fill/names");
    await page.getByLabel("Their full legal name").focus();
    await page.getByLabel("Their age").focus();
    await expect(page.getByText("Add their name", { exact: true })).toBeVisible();
    const left = await page.evaluate(async () => {
      const label = [...document.querySelectorAll("label")].find((l) => l.textContent === "Their full legal name")!;
      const field = document.getElementById(label.htmlFor) as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "Sam Patel");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      return [...document.querySelectorAll("[aria-live] .v2-collapse")].map((el) => el.textContent).filter((text) => text?.includes("Add their name"));
    });
    expect(left).toEqual([]);
  });

  test("screens change without moving, and without starting a view transition", async ({ page }) => {
    const started = await countViewTransitions(page);
    await openPastIntro(page, "/fill/court");
    await page.getByLabel("County").selectOption("Monroe");
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^Next/ }).click();
    await expect(page).toHaveURL(/county-reason$/);
    await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("link", { name: "Get help" }).first().click();
    await expect(page).toHaveURL(/\/help$/);
    expect(await started()).toBe(0);
  });
});
