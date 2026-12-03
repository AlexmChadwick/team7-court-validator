import { expect, test } from "./test";

const PREVIOUS = "https://previous.example/";

test("the home page is a short page: chooser first, then Get help", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Pick one way to start" })).toBeVisible();
  await expect(page.getByText("Not an official court site.").first()).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Quick exit" })).toBeVisible();
  // The word list, About and the map live on their own routes now.
  for (const id of ["word-list", "about", "resource-map"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(0);
  }
  const tops = await page.evaluate(() => {
    const choose = document.getElementById("choose-heading")!.getBoundingClientRect().top;
    const help = document.getElementById("get-help")!.getBoundingClientRect().top;
    return { choose, help };
  });
  expect(tops.choose).toBeLessThan(tops.help);
});

test("section anchors and routes land on the right page", async ({ page }) => {
  for (const [route, heading] of [
    ["/words", "Words on the form"],
    ["/about", "About Petition Checker"],
    ["/map", "Resource map"],
  ] as const) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
  }
  await page.goto("/help");
  await expect(page).toHaveURL(/#get-help$/);
  await expect(page.locator("#get-help")).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Get help from a person", exact: true })).toBeVisible();
  await page.goto("/upload");
  await expect(page).toHaveURL(/#check-file$/);
  await expect(page.getByRole("heading", { level: 2, name: "Upload a finished petition" })).toBeVisible();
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
  await page.getByRole("link", { name: /Fill out your petition/ }).first().click();
  await expect(page).toHaveURL(/\/check$/);
  await page.getByLabel("Name of the court").fill("Zorvath Practice");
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
  await expect(page.getByRole("heading", { level: 1, name: "Check or fill out your Indiana petition for an order for protection." })).toBeVisible();
});

test("Escape on the home page is Quick exit", async ({ page, context }) => {
  await context.route("https://www.weather.gov/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Weather</title>Weather" }),
  );
  await page.goto("/");
  await page.locator("h1").click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("https://www.weather.gov/");
});
