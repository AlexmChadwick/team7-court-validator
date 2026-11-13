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

  it("says who it is for in a plain line near the top", () => {
    const line = "For people filing for a protective order in Indiana. Check your PO-0100 before you file.";
    expect(html).toContain(line);
    expect(html.indexOf(line)).toBeLessThan(html.indexOf("Pick a way to start"));
  });

  it("uses plain button words and the new name", () => {
    expect(html).toContain(">Check your petition</a>");
    expect(html).not.toContain("Check my finished petition");
    expect(html).not.toContain("Court Document Validator");
  });

  it("keeps the six checks inside a closed Details", () => {
    expect(html).toMatch(/<details class="mt-2"><summary[^>]*>See the six things<\/summary>/);
    expect(html).not.toContain("<details class=\"mt-2\" open");
  });

  it("says no legal advice only for court staff, and does not repeat the judge line", () => {
    expect(html.match(/legal advice/g)).toHaveLength(1);
    expect(html.match(/judge/g)).toHaveLength(1);
  });
});
