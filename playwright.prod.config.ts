import { defineConfig, devices } from "@playwright/test";

// Workers re-import this file. A fixed default (and writing it back to E2E_PORT)
// keeps every process on the same port as the preview server.
const port = process.env.E2E_PORT ?? "4173";
process.env.E2E_PORT = port;
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65_535) {
  throw new Error("E2E_PORT must be a TCP port number");
}
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["**/chat.spec.ts", "**/confirm-read.spec.ts", "**/handwriting-off.spec.ts"],
  // These optional chat checks share files with tests for the default site.
  grepInvert: /\bchat\b/i,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
