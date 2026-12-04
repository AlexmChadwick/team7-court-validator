import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The form takes real details, so no user-facing copy may ask for practice or made-up names.
const FILES = [
  "src/domain/engine.ts",
  "src/domain/catalog.ts",
  "src/pages/form-steps.tsx",
  "src/pages/form-finish.tsx",
  "src/pages/AboutPage.tsx",
  "src/pages/ResultsPage.tsx",
  "src/components/Shell.tsx",
  "src/app/screens/Welcome.tsx",
  "src/app/screens/Home.tsx",
  "src/app/screens/Help.tsx",
  "src/app/screens/About.tsx",
  "index.html",
  "README.md",
];

describe("real-details copy", () => {
  for (const file of FILES) {
    it(`${file} has no practice-tool or made-up-name wording`, () => {
      const text = readFileSync(file, "utf8").replace(/practiceLabel/g, "");
      expect(text).not.toMatch(/practice (tool|check|petition|name|copy|screen|checklist)|made-up (name|example|stor)/i);
    });
  }
  it("the footer still says this is not an official court site", () => {
    expect(readFileSync("src/components/Shell.tsx", "utf8")).toContain("Not an official court site");
  });
});
