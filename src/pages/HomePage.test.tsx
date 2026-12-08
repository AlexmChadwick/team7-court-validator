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

  it("says what the tool is and that this is not an official court site", () => {
    expect(html).toContain("Check or fill out your Indiana petition for an order for protection.");
    expect(html).toContain("checks form PO-0100 before the court sees it and lists missing or unclear answers.");
    expect(html).toContain("Not an official court site or the court&#x27;s filing tool. Legal information, not legal advice.");
    expect(html).toContain("You turn it in yourself");
    expect(html).toContain('href="https://www.in.gov/courts/help/efiling/protection-orders/"');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("offers an either/or choice and no form field before one is made", () => {
    expect(html).toContain("Pick one way to start");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="path-upload"');
    expect(html).toContain("Upload a finished petition");
    expect(html).toMatch(/<a[^>]*href="\/check"/);
    expect(html).toContain("Fill out your petition");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("You and the respondent");
  });

  it("no longer embeds the word list, about or the map", () => {
    for (const id of ["word-list", "about", "resource-map", "check-file", "get-help"]) expect(html).not.toContain(`id="${id}"`);
    expect(html).toMatch(/<a[^>]*href="\/help"/);
  });
});
