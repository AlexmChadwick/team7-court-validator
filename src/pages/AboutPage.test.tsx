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

  it("says a redacted copy goes to an outside AI service that may keep it, with no vendor and no retention promise", () => {
    expect(html).toContain("Only a redacted copy of the answers is sent to an outside");
    expect(html).toContain("An outside AI service may keep the redacted text under its standard");
    expect(html).not.toMatch(/Anthropic|zero data retention|limited time/);
  });

  it("has one MCP setup section with the four named apps, the address, and no desktop config file name", () => {
    expect(html.match(/id="mcp"/g)).toHaveLength(1);
    expect(html).toContain("For advocates and developers");
    for (const name of ["Claude Desktop", "ChatGPT", "Cursor", "VS Code"]) expect(html).toContain(`>${name}</h3>`);
    expect(html).toContain("https://po-checker.chadwicklabs.com/mcp");
    expect(html).toContain("Some apps only allow custom connectors on certain paid or work plans.");
    expect(html).toContain("The AI app has its own privacy terms. This site does not control them.");
    expect(html).not.toContain("claude_desktop_config");
  });

  it("replaces preponderance of the evidence with plain words", () => {
    expect(html).not.toContain("preponderance");
    expect(html).toContain("how strong the evidence is");
  });

  it("offers the built-in sample data through one quiet sample example link", () => {
    const links = html.match(/<a[^>]*href="\/results\?sample=[^"]*"[^>]*>[^<]*<\/a>/g) ?? [];
    expect(links).toHaveLength(1);
    expect(links[0]).toContain("Try a fictional example");
  });

  it("keeps class, build, and developer notes off the page a petitioner reads", () => {
    for (const cut of ["AI for Impact", "Team 7", "Why the checks never pop up", "AcroForm", "/api/review", "sample field names", "word list"]) {
      expect(html).not.toContain(cut);
    }
    expect(html).not.toContain("Online Form Validation: Don’t Show Errors Right Away");
  });

  it("keeps the safety, privacy, source, and limits sections", () => {
    for (const heading of ["What a flag means", "Privacy", "Hiding personal details", "Sources", "Rules in this check", "Limits"]) {
      expect(html).toContain(`>${heading}</h2>`);
    }
    expect(html).toContain("PO-0101");
    expect(html).toContain("It is not an official court site.");
  });
});
