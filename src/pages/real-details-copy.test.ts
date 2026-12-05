import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The form takes real details, so no user-facing copy may ask for practice or made-up names.
const FILES = [
  "src/domain/engine.ts",
  "src/domain/catalog.ts",
  "src/pages/ResultsPage.tsx",
  "src/app/screens/Welcome.tsx",
  "src/app/screens/Home.tsx",
  "src/app/screens/Help.tsx",
  "src/app/screens/About.tsx",
  "src/app/fill/screens-basics.tsx",
  "src/app/fill/screens-incidents.tsx",
  "src/app/fill/screens-asking.tsx",
  "src/app/fill/screens-finish.tsx",
  "src/app/upload/screens.tsx",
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
  it("the intro and About still say this is not run by the court", () => {
    expect(readFileSync("src/app/screens/Welcome.tsx", "utf8")).toContain("it isn’t run by the court");
    expect(readFileSync("src/app/screens/About.tsx", "utf8")).toContain("It isn’t an official court site");
  });
});
