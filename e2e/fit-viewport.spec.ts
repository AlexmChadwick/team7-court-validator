import type { Locator, Page } from "@playwright/test";
import { expect, fillCompletePetition, next, openPastIntro, test, uploadFile } from "./test";

// Every screen fits the window: the page itself never scrolls (a screen that can't fit scrolls inside the frame),
// nothing scrolls sideways, the footer stays in view, and the screen's main action is on screen without scrolling.

const CASEY = "public/samples/sample-petition-casey.pdf";

const DESKTOP_AND_TABLET = [
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [768, 1024],
] as const;
const PHONE = [390, 844] as const;

const FILL_STEPS = [
  "/fill/court",
  "/fill/county-reason",
  "/fill/names",
  "/fill/address",
  "/fill/other-cases",
  "/fill/reasons",
  "/fill/acts",
  "/fill/relationship",
  "/fill/incidents",
  "/fill/incident/inc-1/when",
  "/fill/incident/inc-1/what",
  "/fill/incident/inc-1/who",
  "/fill/safety",
  "/fill/family",
  "/fill/topics",
  "/fill/sign",
];

const stepNext = (page: Page) =>
  page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^(Next|Continue)/ });

interface Screen {
  path: string;
  /** The action that must be on screen. None on the reading pages. */
  primary?: (page: Page) => Locator;
  /** Also checked on a 390x844 phone. */
  phone?: boolean;
}

const SCREENS: Screen[] = [
  { path: "/welcome", primary: (page) => page.getByRole("link", { name: "Continue", exact: true }), phone: true },
  { path: "/welcome/start", primary: (page) => page.getByRole("link", { name: /Yes, check my petition/ }), phone: true },
  { path: "/", primary: (page) => page.getByRole("link", { name: "Check a petition you filled out" }), phone: true },
  ...FILL_STEPS.map((path) => ({
    path,
    primary: stepNext,
    phone: ["/fill/court", "/fill/names", "/fill/incidents", "/fill/incident/inc-1/what"].includes(path),
  })),
  { path: "/fill/check", primary: stepNext, phone: true },
  { path: "/fill/download", primary: (page) => page.getByRole("button", { name: "Download PDF" }), phone: true },
  // The drop zone's buttons sit beside the words from 1024px; on narrower windows they follow the notes about
  // privacy, so there the actions at the bottom are what must stay on screen.
  { path: "/upload", primary: (page) => page.getByRole("link", { name: "Fill it out here instead" }), phone: true },
  { path: "/help" },
  { path: "/about" },
  { path: "/words" },
];

async function open(page: Page, path: string) {
  if (path.startsWith("/welcome")) await page.goto(path);
  else await openPastIntro(page, path);
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** The page neither scrolls down nor sideways, the footer is in view, and the main action is on screen. */
async function expectFits(page: Page, label: string, primary?: Locator) {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const root = document.scrollingElement ?? document.documentElement;
          const down = root.scrollHeight - window.innerHeight;
          const across = root.scrollWidth - window.innerWidth;
          return down <= 1 && across <= 1 ? "fits" : `scrolls: ${down}px down, ${across}px across`;
        }),
      { message: `${label} makes the page scroll` },
    )
    .toBe("fits");
  await expect(page.getByRole("contentinfo"), `${label}: footer`).toBeInViewport();
  if (primary) await expect(primary, `${label}: main action`).toBeInViewport();
}

async function atEachSize(page: Page, sizes: readonly (readonly [number, number])[], label: string, primary?: Locator) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expectFits(page, `${label} at ${width}x${height}`, primary);
  }
}

test.describe("every screen fits the window", () => {
  for (const screen of SCREENS) {
    test(`${screen.path} fits without scrolling the page`, async ({ page }) => {
      await page.setViewportSize({ width: DESKTOP_AND_TABLET[0][0], height: DESKTOP_AND_TABLET[0][1] });
      await open(page, screen.path);
      const sizes = screen.phone ? [...DESKTOP_AND_TABLET, PHONE] : DESKTOP_AND_TABLET;
      await atEachSize(page, sizes, screen.path, screen.primary?.(page));
    });
  }

  test("/upload shows Choose a file beside the words on a wide window", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, "/upload");
    await atEachSize(
      page,
      DESKTOP_AND_TABLET.filter(([width]) => width >= 1024),
      "/upload",
      page.getByRole("button", { name: "Choose a file" }),
    );
  });

  test("the upload flow's screens fit: confirm, all answers and results", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 720 });
    await openPastIntro(page, "/upload");
    await uploadFile(page, CASEY);
    const confirm = page.getByRole("button", { name: /^(Yes, that’s right|Save and continue|Look over all the answers)$/ });
    await atEachSize(page, [...DESKTOP_AND_TABLET, PHONE], "/upload/confirm", confirm);

    await page.setViewportSize({ width: 1280, height: 720 });
    for (let i = 0; i < 40; i += 1) {
      if (await page.getByRole("button", { name: "Look over all the answers" }).isVisible()) break;
      await page.getByRole("button", { name: "Skip for now" }).click();
    }
    await page.getByRole("button", { name: "Look over all the answers" }).click();
    await expect(page).toHaveURL(/\/upload\/all$/);
    await atEachSize(page, DESKTOP_AND_TABLET, "/upload/all", page.getByRole("button", { name: "Check my petition" }));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByRole("button", { name: "Check my petition" }).click();
    await expect(page).toHaveURL(/\/upload\/results$/);
    await atEachSize(page, DESKTOP_AND_TABLET, "/upload/results", page.getByRole("button", { name: "Fix them here" }));
  });

  test("Check and Download fit with a complete petition too", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await fillCompletePetition(page);
    await atEachSize(page, [...DESKTOP_AND_TABLET, PHONE], "/fill/check (complete)", stepNext(page));
    await page.setViewportSize({ width: 1280, height: 720 });
    await next(page);
    await expect(page).toHaveURL(/\/fill\/download$/);
    await atEachSize(page, [...DESKTOP_AND_TABLET, PHONE], "/fill/download (complete)", page.getByRole("button", { name: "Download PDF" }));
  });

  test("with 200% text a short laptop still fits, scrolling inside the frame", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, "/fill/names");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expectFits(page, "/fill/names at 200% text", stepNext(page));
    // The question scrolls inside the frame, under the header. The only Back and Next pair is beside the heading
    // (Charles's design has no bottom bar), so it scrolls with the question. It stays reachable: scrolling back to the
    // top of the question brings it into view, and it comes before the answers in the tab order.
    const body = page.locator("[data-screen-body]");
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await page.getByLabel("Their age").focus();
    await expect(page.getByLabel("Their age")).toBeInViewport();
    await body.evaluate((element) => {
      for (let node: HTMLElement | null = element; node; node = node.parentElement) node.scrollTop = 0;
    });
    await expect(stepNext(page)).toBeInViewport();
    await stepNext(page).focus();
    await page.keyboard.press("Tab");
    await expect(stepNext(page)).not.toBeFocused();
    const afterNext = await page.evaluate(() => document.activeElement?.tagName ?? "");
    expect(["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"]).toContain(afterNext);
  });
});
