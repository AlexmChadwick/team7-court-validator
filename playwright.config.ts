import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets a second checkout run e2e while another dev server holds 4179.
const PORT = process.env.E2E_PORT ?? "4179";
// A second server turns the handwriting reader on for the specs that exercise it.
const HW_PORT = String(Number(PORT) + 1);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      // The product hides the chat unless VITE_HIDE_CHAT=false. These tests set it so the assistant
      // specs still run. The hidden default is covered by src/chat/flag.test.ts.
      command: `VITE_E2E=1 VITE_HIDE_CHAT=false npx vite --host 0.0.0.0 --port ${PORT} --strictPort`,
      url: `http://127.0.0.1:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `VITE_E2E=1 VITE_HIDE_CHAT=false VITE_HANDWRITING_READER=1 npx vite --host 0.0.0.0 --port ${HW_PORT} --strictPort`,
      url: `http://127.0.0.1:${HW_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
