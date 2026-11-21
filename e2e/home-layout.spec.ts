import { expect, test } from "./test";

const PREVIOUS = "https://previous.example/";

test("the home page is one scroll with the file check, step 1, then the sections", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByLabel("Petition file")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where will you file?" })).toBeVisible();
  await expect(page.getByText("Not an official court site.").first()).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();

  const tops = await page.evaluate(() => {
    const ids = ["check-file", "file-where", "word-list", "about", "get-help", "resource-map"];
    return ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return -1;
      return el.getBoundingClientRect().top + window.scrollY;
    });
  });
  expect(tops.every((top) => top >= 0)).toBe(true);
  const [fileTop, stepTop, wordTop, aboutTop, helpTop, mapTop] = tops;
  // The file check and step 1 sit together at the top. On a wide screen they are side by side.
  expect(Math.max(fileTop, stepTop)).toBeLessThan(wordTop);
  expect(wordTop).toBeLessThan(aboutTop);
  expect(aboutTop).toBeLessThan(helpTop);
  expect(helpTop).toBeLessThan(mapTop);
});

test("section anchors and old routes land on the right section", async ({ page }) => {
  await page.goto("/#about");
  await expect(page.locator("#about")).toBeInViewport();
  await expect(page.getByRole("heading", { name: "About Petition Checker" })).toBeVisible();

  for (const [route, hash, heading, exact] of [
    ["/words", "#word-list", "Words on the form", true],
    ["/about", "#about", "About Petition Checker", true],
    ["/help", "#get-help", "Get help from a person", true],
    ["/map", "#resource-map", "Resource map", true],
    ["/upload", "#check-file", "Check your petition", true],
  ] as const) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(`${hash.replace("#", "\\#")}$`));
    await expect(page.locator(hash)).toBeInViewport();
    await expect(page.getByRole("heading", { name: heading, exact })).toBeVisible();
  }
});

test("Quick exit on the home page cannot be undone with Back", async ({ page, context }) => {
  await context.route(PREVIOUS, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Previous</title><p>Previous site</p>" }),
  );
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title><p>Weather</p>" }),
  );
  await page.goto(PREVIOUS);
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("po-checker:draft", "Zorvath secret");
    sessionStorage.setItem("po-checker:step", "2");
  });
  await page.getByLabel("Name of the court").fill("Zorvath Circuit");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/check$/);
  await page.getByLabel("Your full name").fill("Zorvath Practice");
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expect(page).toHaveURL("https://www.weather.gov/");
  await page.goBack();
  await expect(page).toHaveURL(PREVIOUS);
  await expect(page.locator("body")).not.toContainText("Zorvath");
  await page.goForward();
  await expect(page).toHaveURL("https://www.weather.gov/");
  await expect(page.locator("body")).not.toContainText("Zorvath");
});

test("Quick exit deletes localStorage, sessionStorage, IndexedDB, and CacheStorage", async ({
  page,
  context,
  browserName,
}) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title><p>Weather</p>" }),
  );
  await page.goto("/");
  const seeded = await page.evaluate(async () => {
    localStorage.setItem("po-checker:draft", "Zorvath secret");
    sessionStorage.setItem("po-checker:step", "2");
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("po-checker-probe", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("s");
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
    const cache = await caches.open("po-checker-probe");
    await cache.put("/probe", new Response("cached-secret"));
    const dbs = (await indexedDB.databases()).map((entry) => entry.name);
    return { dbs, caches: await caches.keys() };
  });
  expect(seeded.dbs).toContain("po-checker-probe");
  expect(seeded.caches).toContain("po-checker-probe");
  await page.getByRole("banner").getByRole("button", { name: "Quick exit" }).click();
  await expect(page).toHaveURL("https://www.weather.gov/");
  await page.goto("/");
  const leftover = await page.evaluate(async () => ({
    local: Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)),
    session: Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)),
    dbs: (await indexedDB.databases()).map((entry) => entry.name),
    caches: await caches.keys(),
  }));
  expect(leftover.local.filter(Boolean)).toEqual([]);
  expect(leftover.session.filter(Boolean)).toEqual([]);
  expect(leftover.dbs.filter((name) => name === "po-checker-probe")).toEqual([]);
  expect(leftover.caches.filter((name) => name === "po-checker-probe")).toEqual([]);
  expect(browserName === "chromium" || browserName === "webkit").toBeTruthy();
});

test("an unknown path is replaced with the home page URL", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/no-such-page/);
  await expect(page.getByRole("heading", { level: 1, name: "Check your petition before you file it." })).toBeVisible();
});

test("Escape on the home page is Quick exit", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.goto("/");
  await page.getByLabel("Name of the court").fill("Zorvath Circuit");
  await page.locator("h1").click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
});
