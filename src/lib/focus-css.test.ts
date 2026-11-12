import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

describe("focus ring on the Leaflet map", () => {
  it("restates the ring for the map container and pins, after Leaflet's own offset", () => {
    const rule = /\.leaflet-container:focus-visible,\s*\.leaflet-marker-icon:focus-visible\s*\{([^}]*)\}/.exec(css);
    expect(rule).not.toBeNull();
    expect(rule![1]).toContain("outline: 2px solid #1b1b1b");
    expect(rule![1]).toContain("outline-offset: 2px");
    expect(rule![1]).toContain("box-shadow: 0 0 0 2px #ffbe2e");
  });
});

describe("focus ring after a script moves focus", () => {
  it("hides the ring on elements focused for screen readers without a key press", () => {
    const rule = /\[data-focus-quiet\]:focus,\s*\[data-focus-quiet\]:focus-visible\s*\{([^}]*)\}/.exec(css);
    expect(rule).not.toBeNull();
    expect(rule![1]).toContain("outline: none");
    expect(rule![1]).toContain("box-shadow: none");
  });

  it("keeps the keyboard ring for everything else", () => {
    expect(css).toMatch(/^:focus-visible \{\s*outline: 2px solid #1b1b1b;/m);
  });
});
