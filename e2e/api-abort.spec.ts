import { expect, test } from "./test";

test("the shared e2e fixture aborts /api/review and /api/map so they never reach the origin", async ({
  page,
  browserName,
}) => {
  const failures: { url: string; error: string }[] = [];
  page.on("requestfailed", (request) => {
    const error = request.failure()?.errorText ?? "";
    if (request.url().includes("/api/")) failures.push({ url: request.url(), error });
  });
  await page.goto("/");
  const review = await page.evaluate(async () => {
    try {
      await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "x".repeat(40) }),
      });
      return "ok";
    } catch (error) {
      return String(error);
    }
  });
  const map = await page.evaluate(async () => {
    try {
      await fetch("/api/map/x");
      return "ok";
    } catch (error) {
      return String(error);
    }
  });
  expect(review).not.toBe("ok");
  expect(map).not.toBe("ok");
  const reviewFail = failures.find((item) => item.url.includes("/api/review"));
  const mapFail = failures.find((item) => item.url.includes("/api/map/"));
  expect(reviewFail, "fetch(/api/review) should be aborted by the shared fixture").toBeTruthy();
  expect(mapFail, "fetch(/api/map/x) should be aborted by the shared fixture").toBeTruthy();
  if (browserName === "chromium") {
    expect(reviewFail?.error).toMatch(/ERR_BLOCKED_BY_CLIENT/);
    expect(mapFail?.error).toMatch(/ERR_BLOCKED_BY_CLIENT/);
  } else {
    expect(`${reviewFail?.error} ${mapFail?.error}`).toMatch(/BLOCKED_BY_CLIENT|Blocked by client|Blocked by Web Inspector|cancelled|Abort/i);
  }
});
