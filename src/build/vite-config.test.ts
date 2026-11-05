import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { devFsAllow } from "../../vite.config";

describe("dev server fs.allow", () => {
  let base = "";
  afterEach(() => rmSync(base, { recursive: true, force: true }));
  const setup = () => {
    base = realpathSync(mkdtempSync(join(tmpdir(), "po-vite-")));
    const root = join(base, "checkout");
    mkdirSync(root);
    return root;
  };

  it("does not throw when node_modules is missing", () => {
    const root = setup();
    expect(devFsAllow(root)).toEqual([root]);
  });

  it("allows the real location of a symlinked node_modules", () => {
    const root = setup();
    const shared = join(base, "shared-node_modules");
    mkdirSync(shared);
    symlinkSync(shared, join(root, "node_modules"), "dir");
    expect(devFsAllow(root)).toEqual([root, shared]);
  });

  it("allows the real path of a checkout reached through a symlink", () => {
    const root = setup();
    mkdirSync(join(root, "node_modules"));
    const link = join(base, "link");
    symlinkSync(root, link, "dir");
    expect(devFsAllow(link)).toEqual([link, root, join(root, "node_modules")]);
  });

  it("lists a plain checkout once", () => {
    const root = setup();
    mkdirSync(join(root, "node_modules"));
    expect(devFsAllow(root)).toEqual([root, join(root, "node_modules")]);
  });
});
