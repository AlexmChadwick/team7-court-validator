import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutPage } from "./AboutPage";

describe("AboutPage wording", () => {
  const html = renderToStaticMarkup(<AboutPage />);

  it("does not use the developer words heuristic, hand-off, or wrap the flow", () => {
    expect(html).not.toContain("heuristic");
    expect(html).not.toContain("hand-off");
    expect(html).not.toContain("wrap the flow");
  });

  it("replaces preponderance of the evidence with plain words", () => {
    expect(html).not.toContain("preponderance");
    expect(html).toContain("how strong the evidence is");
  });
});
