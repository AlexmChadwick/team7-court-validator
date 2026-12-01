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

  it("says what the tool is, who it is for, and that this is not an official court site", () => {
    expect(html).toContain("Check your protection order petition before you file it.");
    expect(html).toContain("Petition Checker looks over Indiana form PO-0100, the Petition for an Order for Protection");
    expect(html).toContain("It is for people filing on their own. An advocate or court helper can use it too.");
    expect(html).toContain("Not an official court site.");
    expect(html).not.toContain("protective order");
    expect(html.indexOf("It is for people filing on their own")).toBeLessThan(html.indexOf("Pick one way to start"));
  });

  it("has one h1 and an either/or chooser with no form fields or file input yet", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Pick one way to start");
    expect(html).toContain("Upload a finished petition");
    expect(html).toContain("Fill out your petition");
    expect(html).toContain("You only need one. You can come back and pick the other way later.");
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(html).toContain('aria-controls="path-upload"');
    expect(html).toContain('aria-controls="path-form"');
    expect(html).not.toContain("Where will you file?");
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('id="path-upload"');
  });

  it("puts the sections in order", () => {
    const ids = ["start-chooser", "word-list", "about", "get-help", "resource-map"];
    let at = -1;
    for (const id of ids) {
      const next = html.indexOf(`id="${id}"`);
      expect(next, id).toBeGreaterThan(at);
      at = next;
    }
    expect(html.indexOf("Pick one way to start")).toBeLessThan(html.indexOf('id="word-list"'));
  });
});