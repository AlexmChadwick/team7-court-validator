import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PetitionProvider } from "../state/store";
import { AboutPage } from "./AboutPage";

describe("AboutPage wording", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <AboutPage />
      </PetitionProvider>
    </MemoryRouter>,
  );

  it("does not use the developer words heuristic, hand-off, or wrap the flow", () => {
    expect(html).not.toContain("heuristic");
    expect(html).not.toContain("hand-off");
    expect(html).not.toContain("wrap the flow");
  });

  it("replaces preponderance of the evidence with plain words", () => {
    expect(html).not.toContain("preponderance");
    expect(html).toContain("how strong the evidence is");
  });

  it("offers the built-in practice data through one quiet made-up example link", () => {
    const links = html.match(/<a[^>]*href="\/results\?sample=[^"]*"[^>]*>[^<]*<\/a>/g) ?? [];
    expect(links).toHaveLength(1);
    expect(links[0]).toContain("Try a made-up example");
  });

  it("explains why checks update as you type without modal pop-ups", () => {
    expect(html).toContain("updating quietly as you type");
    expect(html).not.toContain("Online Form Validation: Don’t Show Errors Right Away");
  });
});
