import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// QA-20261105-47 #3: a pushed in-app page stays in browser history, so Back after Quick exit could reopen it
// (for example /results?sample=...). Every in-app <Link> and <NavLink> must replace the history entry instead.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

describe("in-app links", () => {
  it("every Link and NavLink replaces history instead of pushing", () => {
    const offenders: string[] = [];
    for (const path of files("src")) {
      const source = readFileSync(path, "utf8");
      for (const m of source.matchAll(/<(?:Link|NavLink)\b[^>]*>/gs)) {
        if (!/\breplace\b/.test(m[0])) offenders.push(`${path}: ${m[0].replace(/\s+/g, " ").slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
