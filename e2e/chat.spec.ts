import { expect, test } from "./test";
import type { Page } from "@playwright/test";

// The chat service is never reached in these tests: every /api call is answered or blocked here.
async function chatService(page: Page, reply: ((body: { messages: { content: string }[] }) => object) | null) {
  await page.route("**/api/**", async (route) => {
    if (!route.request().url().includes("/api/chat") || reply === null) {
      await route.abort("blockedbyclient");
      return;
    }
    const body = JSON.parse(route.request().postData() ?? "{}") as { messages: { content: string }[] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply(body)) });
  });
}

async function openChat(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ask a question" }).click();
  return page.getByRole("dialog", { name: "Virtual assistant" }).or(page.getByRole("region", { name: "Virtual assistant" }));
}

const ok = (answer: string, urgent = false) => ({ status: "ok", answer, links: [], in_scope: true, urgent });

test("gives the right saved answer when the assistant is offline", async ({ page }) => {
  await chatService(page, null);
  const chat = await openChat(page);
  await chat.getByRole("button", { name: "How do I find a local advocate?" }).click();
  const log = chat.getByRole("log", { name: "Conversation" });
  await expect(log).toContainText("A domestic violence advocate can help you find safe next steps");
  await expect(log).toContainText("1-800-332-7385");
  await expect(log).toContainText(/here is a saved answer/i);
});

test("shows the safety line for danger even when the service says it is not urgent", async ({ page }) => {
  await chatService(page, () => ok("A protection order is a court order."));
  const chat = await openChat(page);
  await chat.getByLabel("Your question").fill("he is outside my door right now");
  await chat.getByRole("button", { name: "Send" }).click();
  const log = chat.getByRole("log", { name: "Conversation" });
  await expect(log.getByRole("link", { name: "911" })).toHaveAttribute("href", "tel:911");
  await expect(log).toContainText("1-800-799-7233");
});

test("blocks personal details but lets a public hotline number through", async ({ page }) => {
  const sent: string[] = [];
  await chatService(page, (body) => {
    sent.push(body.messages.at(-1)?.content ?? "");
    return ok("Yes, that is the National Domestic Violence Hotline.");
  });
  const chat = await openChat(page);
  const input = chat.getByLabel("Your question");
  const send = chat.getByRole("button", { name: "Send" });
  await input.fill("my cell is 317-555-0100, can you call me?");
  await expect(send).toBeDisabled();
  await expect(chat).toContainText("Please remove it before you send.");
  await input.fill("Is 1-800-799-7233 the hotline?");
  await expect(send).toBeEnabled();
  await send.click();
  await expect(chat.getByRole("log")).toContainText("Yes, that is the National Domestic Violence Hotline.");
  expect(sent).toEqual(["Is 1-800-799-7233 the hotline?"]);
});

test("renders markup in an answer as plain text", async ({ page }) => {
  await chatService(page, () => ok('<img src=x onerror="window.pwned=1"> <b>bold</b>'));
  const chat = await openChat(page);
  await chat.getByLabel("Your question").fill("What is a protection order?");
  await chat.getByRole("button", { name: "Send" }).click();
  const log = chat.getByRole("log");
  await expect(log).toContainText('<img src=x onerror="window.pwned=1">');
  await expect(log.locator("img, b")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 360, height: 740 },
]) {
  test(`a very long unbroken message wraps inside the chat at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await chatService(page, () => ok("I can only help with Indiana protection orders."));
    const chat = await openChat(page);
    await chat.getByLabel("Your question").fill("x".repeat(700));
    await expect(chat.getByText("600/600")).toBeVisible();
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByRole("log")).toContainText("I can only help with Indiana protection orders.");
    const log = chat.getByRole("log");
    const wide = await log.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(wide).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}
