import { expect, test } from "./test";

const MCP_URL = "https://po-checker.chadwicklabs.com/mcp";

test("/about#mcp shows the setup section with the four named apps and the live address", async ({ page }) => {
  await page.goto("/about#mcp");
  const section = page.locator("section#mcp");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2, name: "For advocates and developers" })).toBeVisible();
  for (const name of ["Claude Desktop", "ChatGPT", "Cursor", "VS Code"]) {
    await expect(section.getByRole("heading", { level: 3, name, exact: true })).toBeVisible();
  }
  await expect(section.getByTestId("mcp-address")).toHaveText(MCP_URL);
  await expect(section).not.toContainText("claude_desktop_config");
  await expect(section).toBeInViewport();
});

test("copy buttons copy the address and the snippets and say Copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/about#mcp");
  const section = page.locator("section#mcp");
  await section.getByRole("button", { name: "Copy address" }).click();
  await expect(section.getByText("Copied", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(MCP_URL);
  await section.getByRole("button", { name: "Copy Cursor snippet" }).click();
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual({
    mcpServers: { "po-checker": { url: MCP_URL } },
  });
  await section.getByRole("button", { name: "Copy VS Code snippet" }).click();
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual({
    servers: { "po-checker": { type: "http", url: MCP_URL } },
  });
});

test("the section is not on the home page and the footer link goes to it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#mcp")).toHaveCount(0);
  await expect(page.getByText("Claude Desktop")).toHaveCount(0);
  const link = page.getByRole("contentinfo").getByRole("link", { name: "For advocates and developers", exact: true });
  await expect(link).toHaveAttribute("href", "/about#mcp");
  await link.click();
  await expect(page).toHaveURL(/\/about#mcp$/);
  await expect(page.locator("section#mcp")).toBeVisible();
});

test("client app names appear nowhere outside the MCP section", async ({ page }) => {
  await page.goto("/about");
  const outside = await page.evaluate(() => {
    const clone = document.body.cloneNode(true) as HTMLElement;
    clone.querySelector("#mcp")?.remove();
    return clone.innerText ?? clone.textContent ?? "";
  });
  expect(outside).not.toMatch(/Claude|ChatGPT|Cursor|VS Code|Anthropic|OpenAI/);
});
