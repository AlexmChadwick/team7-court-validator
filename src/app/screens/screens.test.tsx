import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PetitionProvider } from "../../state/store";
import { EFILING_URL, PATHS } from "../paths";
import { About } from "./About";
import { Help } from "./Help";
import { Home } from "./Home";
import { WelcomeStart, WelcomeWhat } from "./Welcome";
import { Words } from "./Words";

function html(element: ReactElement, path = "/"): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <PetitionProvider>{element}</PetitionProvider>
    </MemoryRouter>,
  );
}

function h1Count(markup: string) {
  return markup.match(/<h1[\s>]/g)?.length ?? 0;
}

describe("intro", () => {
  const steps = [html(<WelcomeWhat />), html(<WelcomeStart />)];

  it("numbers its two steps in words", () => {
    steps.forEach((markup, index) => expect(markup).toContain(`Step ${index + 1} of 2`));
  });

  it("has one heading per step and a way to skip on every step", () => {
    for (const markup of steps) {
      expect(h1Count(markup)).toBe(1);
      expect(markup).toContain("Skip intro");
    }
  });

  it("says this is not the court and links to e-filing in a new tab", () => {
    expect(steps[0]).toContain("isn’t run by the court");
    expect(steps[0]).toContain(`href="${EFILING_URL}"`);
    expect(steps[0]).toContain('target="_blank"');
  });

  it("tells people what the site and outside service may keep", () => {
    expect(steps[0]).toContain("Nothing you enter is kept by this site or sent to the court. A redacted copy goes to an outside review service, which may keep it.");
  });

  it("offers both ways in at the end", () => {
    expect(steps[1]).toContain(`href="${PATHS.upload}"`);
    expect(steps[1]).toContain(`href="${PATHS.fill}"`);
  });
});

describe("Home", () => {
  const markup = html(<Home />);

  it("asks one question and offers both ways in", () => {
    expect(h1Count(markup)).toBe(1);
    expect(markup).toContain("What do you want to do?");
    expect(markup).toContain(`href="${PATHS.fill}"`);
    expect(markup).toContain(`href="${PATHS.upload}"`);
  });

  it("links to help, words, the intro and About", () => {
    for (const path of [PATHS.help, PATHS.words, PATHS.welcome, PATHS.about]) expect(markup).toContain(`href="${path}"`);
  });
});

describe("Help", () => {
  it("makes hotline numbers tap to call", () => {
    expect(html(<Help />, "/help")).toContain('href="tel:18003327385"');
  });

  it("offers a way back to the petition when opened from it", () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter initialEntries={[{ pathname: "/help", state: { from: "/fill/names", returnState: null } }]}>
        <PetitionProvider>
          <Help />
        </PetitionProvider>
      </MemoryRouter>,
    );
    expect(markup).toContain("Back to your petition");
  });
});

describe("reading pages", () => {
  it("Words and About each have one page heading", () => {
    expect(h1Count(html(<Words />, "/words"))).toBe(1);
    expect(h1Count(html(<About />, "/about"))).toBe(1);
  });

  it("About no longer mentions the removed chat", () => {
    expect(html(<About />, "/about")).not.toMatch(/\bchat\b/i);
  });
});
