import { expect, test } from "./test";
import path from "node:path";

const hardToRead = path.resolve("e2e/fixtures/hard-to-read-page.png");

test("the default build never offers the AI handwriting reader for a handwritten-looking sample", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  await context.route("**/api/read-handwriting", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ status: 503, body: "{}" });
  });
  await page.goto("/upload");
  await expect(page.getByText("sent to an outside AI service to read the handwriting")).toHaveCount(0);
  await page.getByLabel("Petition file").setInputFiles(hardToRead);
  await expect(page.getByRole("button", { name: "Run the check" })).toBeVisible({ timeout: 150_000 });
  await expect(page.getByText("Read it with AI")).toHaveCount(0);
  await expect(page.getByText("This looks handwritten")).toHaveCount(0);
  expect(requests).toEqual([]);
});
