import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PetitionProvider } from "../state/store";
import { HomePage } from "./HomePage";

describe("HomePage wording", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <HomePage />
      </PetitionProvider>
    </MemoryRouter>,
  );

  it("says who it is for, and that this is not an official court site", () => {
    const line = "For people filing for a protective order in Indiana.";
    expect(html).toContain(line);
    expect(html.indexOf(line)).toBeLessThan(html.indexOf('id="check-file"'));
    expect(html).toContain("Not an official court site.");
  });

  it("has one h1 and the file check beside step 1", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Check your petition before you file it.");
    expect(html).toContain("Where will you file?");
    expect(html).toContain(">Continue</button>");
    expect(html).toContain("xl:grid-cols-2");
  });

  it("puts the sections in order", () => {
    const ids = ["check-file", "word-list", "about", "get-help", "resource-map"];
    let at = -1;
    for (const id of ids) {
      const next = html.indexOf(`id="${id}"`);
      expect(next, id).toBeGreaterThan(at);
      at = next;
    }
    expect(html.indexOf("Where will you file?")).toBeLessThan(html.indexOf('id="word-list"'));
  });
});