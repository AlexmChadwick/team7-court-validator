import { defineConfig } from "vitest/config";

// Only runs scripts/eval-report.ts. From the repo root:
//   npx vitest run --config scripts/eval-report.config.ts
export default defineConfig({
  test: { environment: "node", include: ["scripts/eval-report.ts"] },
});
