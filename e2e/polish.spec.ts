import { expect, finishUpload, test } from "./test";
import { readFileSync } from "node:fs";
import path from "node:path";

const samples = path.resolve("e2e/fixtures/samples");

test.describe("upload drop zone", () => {
  test("a dropped PDF is read and lands on results", async ({ page }) => {
    await page.goto("/upload");
    const zone = page.getByTestId("drop-zone");
    await expect(zone).toContainText("Drop your PO-0100 here, or choose a file");
    await expect(zone).toContainText("PDF, JPG, or PNG · up to 15 MB and 20 pages");
    const bytes = [...readFileSync(path.join(samples, "riley.pdf"))];
    const transfer = await page.evaluateHandle((data) => {
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(data)], "riley.pdf", { type: "application/pdf" }));
      return dt;
    }, bytes);
    await zone.dispatchEvent("dragenter", { dataTransfer: transfer });
    await expect(zone).toHaveAttribute("data-state", "dragging");
    await zone.dispatchEvent("dragover", { dataTransfer: transfer });
    await zone.dispatchEvent("drop", { dataTransfer: transfer });
    await finishUpload(page);
    await expect(page.getByRole("heading", { level: 1, name: "Your petition check" })).toBeVisible();
    await expect(page.getByText("File: riley.pdf")).toBeVisible();
  });

  test("the Choose a file button is a keyboard-reachable control that opens the native picker", async ({ page }) => {
    await page.goto("/upload");
    const choose = page.getByRole("button", { name: "Choose a file" });
    await expect(page.locator("main")).toBeFocused();
    await choose.focus();
    await expect(choose).toBeFocused();
    const [picker] = await Promise.all([page.waitForEvent("filechooser"), choose.press("Enter")]);
    expect(picker.isMultiple()).toBe(false);
    await expect(page.getByLabel("Petition file")).toHaveAttribute("type", "file");
  });

  test("shows a reading state, then a clear error state", async ({ page }) => {
    await page.goto("/upload");
    await page.getByLabel("Petition file").setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a petition"),
    });
    const zone = page.getByTestId("drop-zone");
    await expect(zone).toHaveAttribute("data-state", "error");
    await expect(zone.getByRole("alert")).toContainText("Use a PDF, JPG, or PNG");
    await expect(zone.getByRole("button", { name: "Choose another file" })).toBeVisible();
  });

  test("a file dropped outside the zone does not open in the tab", async ({ page }) => {
    await page.goto("/upload");
    await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
    const prevented = await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(["x"], "x.pdf", { type: "application/pdf" }));
      const event = new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true });
      document.querySelector("footer")!.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(true);
  });
});

test.describe("sample PDFs are test fixtures only", () => {
  test("the site does not serve them; only Upload links the one made-up sample", async ({ page, request }) => {
    for (const name of ["riley.pdf", "dana.pdf", "dana-scan.pdf"]) {
      const response = await request.get(`/samples/${name}`);
      expect(response.headers()["content-type"] ?? "").not.toContain("application/pdf");
      expect((await response.body()).subarray(0, 4).toString()).not.toBe("%PDF");
    }
    for (const route of ["/", "/upload", "/about"]) {
      await page.goto(route);
      await expect(page.locator("main h1").first()).toBeVisible();
      const sampleLinks = page.locator('a[href*="/samples/"]');
      if (route === "/upload") {
        await expect(sampleLinks).toHaveCount(1);
        await expect(sampleLinks).toHaveAttribute("href", "/samples/sample-petition-casey.pdf");
        await expect(sampleLinks).toHaveText("Download a sample petition (made-up details)");
      } else {
        await expect(sampleLinks).toHaveCount(0);
      }
      await expect(page.getByText("Try a sample PDF")).toHaveCount(0);
    }
  });

  test("the home page has no sample cards; About has one fictional example link that opens results", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Sample petitions" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "See the flags" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Pick one way to start", exact: true })).toBeVisible();

    await page.goto("/about");
    await page.getByRole("link", { name: "Try a fictional example" }).click();
    await expect(page).toHaveURL(/\/results\?sample=dana$/);
    await expect(page.locator(".flag-card").first()).toBeVisible();
  });
});

test.describe("results page", () => {
  test("starts with a summary, folds details, and shows the truth reminder once", async ({ page }) => {
    await page.goto("/results?sample=riley");
    await expect(page.getByRole("region", { name: "Summary" })).toBeVisible();
    const cards = page.locator(".flag-card");
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    await expect(page.locator("details.flag-details")).toHaveCount(count);
    await expect(page.locator("details.flag-details[open]")).toHaveCount(0);
    await expect(page.getByText(/^Only add what really happened\./)).toHaveCount(1);
    // Visible text only, so sources folded inside closed Details do not count.
    const shown = await page.locator("main").innerText();
    expect(shown.match(/penalties for perjury/g)).toHaveLength(1);

    const first = cards.first();
    await expect(first.getByText("What we found")).toBeHidden();
    await expect(first.getByText("What to change:")).toBeVisible();
    const summary = first.locator("details.flag-details > summary");
    await expect(first.getByText("The Indiana rule in plain words")).toBeHidden();
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(first.getByText("What we found")).toBeVisible();
    await expect(first.getByText("The Indiana rule in plain words")).toBeVisible();
    await expect(first.getByText("A question to ask yourself")).toBeVisible();
  });

  test("has one primary action and quieter secondary ones", async ({ page }) => {
    await page.goto("/results?sample=riley");
    const actions = page.getByRole("region", { name: "Save or share this check" });
    const primary = actions.getByRole("button", { name: "Print or save as PDF" });
    await expect(primary).toBeVisible();
    const filled = await actions.locator("button, a").evaluateAll((els) =>
      els.filter((el) => getComputedStyle(el).backgroundColor === "rgb(0, 94, 162)").map((el) => el.textContent?.trim()),
    );
    expect(filled).toEqual(["Print or save as PDF"]);
    await expect(actions.getByRole("link", { name: "Edit answers" })).toBeVisible();
    await expect(actions.getByRole("link", { name: "Talk with an advocate" })).toBeVisible();
  });

  test("the AI review shows a polite loading state while it waits", async ({ page, context }) => {
    await context.unrouteAll({ behavior: "ignoreErrors" });
    const reviewRequests: { method: string; url: string; body: Record<string, unknown> }[] = [];
    let held: { abort: (errorCode?: string) => Promise<void> } | null = null;
    await context.route("**/api/review", (route) => {
      const request = route.request();
      reviewRequests.push({
        method: request.method(),
        url: request.url(),
        body: request.postDataJSON() as Record<string, unknown>,
      });
      held = route;
      return new Promise(() => undefined);
    });
    await context.route("**/api/chat", (route) => route.abort("blockedbyclient"));
    try {
      await page.goto("/results?sample=morgan");
      const panel = page.getByRole("region", { name: "AI review" });
      await expect(panel).toBeVisible();
      await expect.poll(() => reviewRequests.length, { timeout: 90_000 }).toBe(1);
      const [reviewRequest] = reviewRequests;
      expect(reviewRequest.method).toBe("POST");
      expect(new URL(reviewRequest.url).origin).toBe(new URL(page.url()).origin);
      expect(new URL(reviewRequest.url).pathname).toBe("/api/review");
      expect(Object.keys(reviewRequest.body)).toEqual(["text"]);
      const text = String(reviewRequest.body.text);
      expect(text).toContain("[REDACTED]");
      expect(text).not.toMatch(/Morgan Ellis|Sam Patel|Oak Street/i);
      // QA-454: the page's one live region speaks for the AI panel; the panel shows the same words.
      const status = page.getByTestId("results-status");
      await expect(status).toHaveAttribute("aria-live", "polite");
      await expect(status).toContainText("Checking the redacted text.", { timeout: 60_000 });
      await expect(status).toContainText("up to 3 minutes");
      await expect(panel).toContainText("Checking the redacted text.");
      await expect(panel).toHaveAttribute("aria-busy", "true");
    } finally {
      if (held) await held.abort("blockedbyclient").catch(() => undefined);
    }
  });
});

test.describe("focus ring", () => {
  test("a heading focused on page load has focus but no ring; keyboard focus still shows one", async ({ page }) => {
    await page.goto("/results?sample=riley");
    const heading = page.getByRole("heading", { level: 1 });
    // The title changes once names are hidden. Focus after that, or the new heading drops focus.
    await expect(heading).toContainText(/sample petition/i);
    await heading.focus();
    await expect(heading).toBeFocused();
    const ring = await heading.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { outline: cs.outlineStyle, shadow: cs.boxShadow };
    });
    expect(ring.outline).toBe("none");
    expect(ring.shadow).toBe("none");

    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return getComputedStyle(el).outlineStyle;
    });
    expect(focused).toBe("solid");
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("there is no menu bar, and Quick exit stays on screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Menu/ })).toHaveCount(0);
    const exit = page.getByRole("banner").getByRole("button", { name: "Quick exit" });
    await expect(exit).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await expect(exit).toBeInViewport();
    await expect(exit).toHaveAttribute("aria-keyshortcuts", "Escape");
    await expect(page.getByRole("banner").getByRole("link", { name: "Get help" })).toBeInViewport();
  });

  test("the chat button is a 44px or larger target that leaves the end of the page clear", async ({ page }) => {
    await page.goto("/results?sample=riley");
    await expect(page.locator(".flag-card").first()).toBeVisible();
    const toggle = page.getByRole("button", { name: "Ask a question" });
    const box = (await toggle.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    // The page scrolls smoothly, so jump straight to the end before measuring.
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1)).toBe(true);
    const after = (await toggle.boundingBox())!;
    const lastText = (await page.locator("footer p").last().boundingBox())!;
    expect(lastText.y + lastText.height).toBeLessThanOrEqual(after.y);
  });
});

test.describe("chat button stays clear of content", () => {
  const sizes = [
    { width: 1280, height: 800, positions: ["top", "bottom"] },
    { width: 390, height: 844, positions: ["top", "bottom"] },
  ];
  const routes = ["/", "/upload", "/results?sample=riley"];

  for (const size of sizes) {
    for (const route of routes) {
      test(`${route} at ${size.width}x${size.height}`, async ({ page }) => {
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.goto(route);
        await expect(page.getByRole("dialog", { name: "Before you start" })).toHaveCount(0);
        const button = page.getByRole("button", { name: "Ask a question" });
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeVisible();
        await button.focus();
        await expect(button).toBeFocused();
        await expect(page.locator("#main h1").first()).toBeVisible();
        for (const position of size.positions) {
          await page.evaluate((where) => {
            // "instant" skips the page's smooth scrolling so the measurement is taken at rest.
            const top = where === "top" ? 0 : document.documentElement.scrollHeight;
            window.scrollTo({ top, behavior: "instant" });
          }, position);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          const overlaps = await page.evaluate(() => {
            const rect = (el: Element) => el.getBoundingClientRect();
            const b = rect(document.querySelector(".chat-toggle")!);
            const blocks = document.querySelectorAll(
              "#main h1, #main h2, #main h3, #main p, #main li, #main a, #main button, #main label, #main input, #main [data-testid='drop-zone'], footer p",
            );
            const hits: string[] = [];
            blocks.forEach((el) => {
              // Text inside a closed details element is not on screen, though it can still report a box.
              if (el.closest(".chat-launch") || el.closest("details:not([open])")) return;
              const r = rect(el);
              if (r.width === 0 || r.height === 0) return;
              const hit = r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
              if (hit) hits.push(`${el.tagName} ${(el.textContent ?? "").trim().slice(0, 40)}`);
            });
            return hits;
          });
          expect(overlaps, `${route} scrolled ${position}`).toEqual([]);
        }
      });
    }
  }
});

test("the results heading says Your petition whether or not personal details are hidden", async ({ page }) => {
  await page.goto("/results");
  const heading = page.locator("main h1");
  await expect(heading).toHaveText("Your petition");
  const hide = page.getByLabel("Hide personal details");
  await hide.uncheck();
  await expect(heading).toHaveText("Your petition");
  await hide.check();
  await expect(heading).toHaveText("Your petition");
  await expect(page.getByText("My petition")).toHaveCount(0);
});

test("an open Details panel stays open when the AI review arrives", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/review", async (route) => {
    await gate;
    return route.fulfill({
      json: {
        status: "ok",
        model: "mock-reviewer",
        suggestions: [
          {
            incident: 1,
            category: "vague",
            issue: "The description does not say what happened.",
            why: "A judge needs specific acts.",
            questionToAskYourself: "What did the person do?",
            source: "indiana-code",
          },
        ],
        disclaimer: "These are AI suggestions about clarity from Petition Checker.",
      },
    });
  });
  await page.goto("/results?sample=riley");
  await expect(page.getByText("Checking the redacted text.", { exact: true })).toBeVisible({ timeout: 30_000 });
  const details = page.locator("details.flag-details").first();
  await details.locator("summary", { hasText: /^Details$/ }).click();
  await expect(details).toHaveAttribute("open", "");
  release();
  await expect(page.getByText("These are AI suggestions about clarity from Petition Checker.")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("details.flag-details").first()).toHaveAttribute("open", "");
});

for (const route of ["/", "/upload"]) {
  test(`no focus ring on ${route} before any keyboard use, and Tab still shows one`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("#main h1").first()).toBeVisible();
    await page.mouse.click(5, 300);
    const ring = () =>
      page.evaluate(() => {
        const el = document.activeElement;
        return el && el !== document.body ? getComputedStyle(el).boxShadow : "none";
      });
    expect(await ring()).toBe("none");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect(await ring()).toContain("rgb(255, 190, 46)");
  });
}

test("the AI review retries once after a gateway error, and still says unavailable when the failure lasts", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/review", (route) => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 502, contentType: "text/plain", body: "Bad gateway" });
    return route.fulfill({
      json: { status: "ok", model: "mock-reviewer", suggestions: [], disclaimer: "These are AI suggestions about clarity from Petition Checker." },
    });
  });
  await page.goto("/results?sample=riley");
  await expect(page.getByText("No AI suggestions beyond the rule checks.")).toBeVisible({ timeout: 60_000 });
  expect(calls).toBe(2);
  await expect(page.getByText("Clarity review unavailable")).toHaveCount(0);

  let failures = 0;
  await page.unroute("**/api/review");
  await page.route("**/api/review", (route) => {
    failures += 1;
    return route.fulfill({ status: 502, contentType: "text/plain", body: "Bad gateway" });
  });
  await page.goto("/results?sample=casey");
  await expect(page.getByText("Clarity review unavailable", { exact: false })).toBeVisible({ timeout: 60_000 });
  expect(failures).toBe(2);
});
