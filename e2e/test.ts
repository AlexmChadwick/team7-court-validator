import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

import { QUICK_EXIT_URL } from "../src/lib/safety";

export { expect };

export const EXIT_URL = QUICK_EXIT_URL;

/**
 * Same as Playwright's test, with two safety nets:
 *  - Every /api/** request is aborted unless a spec routes it itself (later routes win), so no spec reaches a
 *    real service by accident.
 *  - The Quick exit site is answered locally, so a spec can leave and come back without the network.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route("**/api/**", (route) => route.abort("blockedbyclient"));
    await context.route(`${QUICK_EXIT_URL}**`, (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>weather.gov</title><p>weather.gov</p>" }),
    );
    await use(context);
  },
});

/** Opens a page as someone who has already seen the intro in this tab. */
export async function openPastIntro(page: Page, path: string) {
  await page.goto("/about");
  await page.evaluate(() => sessionStorage.setItem("po-checker:intro", "1"));
  await page.goto(path);
}

/** Moves on from a fill-out screen. */
export async function next(page: Page) {
  await page.getByRole("navigation", { name: "Step navigation, top", exact: true }).getByRole("button", { name: /^(Next|Continue)/ }).click();
}

/** Ten days ago, written out, so an incident is neither old nor in the future whenever the tests run. */
export function recentDate(): string {
  return new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export const CLEAR_STORY =
  "He grabbed my arm, pushed me against my car, and said he would kill me if I called the police. My arm was bruised for a week and I was afraid to go home.";

/** Chooses a file on the upload screen and waits until it has been read. */
export async function uploadFile(page: Page, file: string, timeout = 150_000) {
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await expect(page).toHaveURL(/\/upload\/confirm$/, { timeout });
}

/** Answers every fill-out screen with a complete petition, ending on Check and print. */
export async function fillCompletePetition(page: Page) {
  await openPastIntro(page, "/fill");
  await page.getByLabel("County").selectOption("Monroe");
  await page.getByLabel("Name of the court").fill("Monroe Circuit");
  await next(page);
  await page.getByLabel("I live in this county").check();
  await next(page);
  await page.getByLabel("Your full name").fill("Jordan Ellis");
  await page.getByLabel("Their full legal name").fill("Riley Morgan");
  await page.getByLabel("Their age").fill("34");
  await next(page);
  await page.getByLabel("No", { exact: true }).check();
  await page.getByLabel("Mailing address").fill("PO Box 12");
  await page.getByLabel("City, state and ZIP code").fill("Bloomington, IN 47401");
  await next(page);
  await page.getByLabel("No", { exact: true }).check();
  await next(page);
  await page.getByLabel("No", { exact: true }).check();
  await next(page);
  await page.getByLabel("Domestic or family violence").check();
  await next(page);
  await page.getByLabel("Threatened to cause physical harm to me").check();
  await page.getByLabel("Did cause physical harm to me").check();
  await next(page);
  await page.getByLabel("We date, or used to").check();
  await next(page);
  await next(page); // lifetime offense: no
  await next(page); // incidents overview
  await page.getByLabel("Date").fill(recentDate());
  await page.getByLabel("Time of day").fill("about 9 p.m.");
  await page.getByLabel("Place").fill("the parking lot outside my apartment in Bloomington");
  await next(page);
  await page.getByLabel("What did they do or say?").fill(CLEAR_STORY);
  await next(page);
  await page.getByLabel("People who were there").fill("Me and my neighbor");
  await page.getByLabel("Yes, I was there").check();
  await next(page);
  await page.getByLabel("I saw it or went through it myself").check();
  await next(page);
  await page.getByLabel("Not hurt, threaten, stalk or sexually assault me").check();
  await page.getByLabel("Not contact, call, bother or harass me").check();
  await next(page);
  await next(page); // family
  await next(page); // topics: none
  await next(page); // sign
  await expect(page).toHaveURL(/\/fill\/check$/);
}
