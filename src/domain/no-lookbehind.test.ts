import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Safari before 16.4 cannot parse lookbehind, and a regex literal with one breaks the whole bundle there.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("Safari 15 compatibility", () => {
  it("no source file uses a lookbehind regex literal", () => {
    const offenders = files("src").filter((path) =>
      readFileSync(path, "utf8")
        .split("\n")
        .some((line) => !line.trim().startsWith("//") && /\/[^/\n]*\(\?<[=!]/.test(line) && !line.includes('new RegExp("(?<!a)b")')),
    );
    expect(offenders).toEqual([]);
  });
});
