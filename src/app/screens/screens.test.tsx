import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PetitionProvider } from "../../state/store";
import KitPage from "../kit/KitPage";
import { EFILING_URL, PATHS } from "../paths";
import { About } from "./About";
import { Help } from "./Help";
import { Home } from "./Home";
import { WelcomeSafety, WelcomeStart, WelcomeWhat } from "./Welcome";
import { Words } from "./Words";

const PRIVACY_COPY = "Your answers stay in this browser tab until you press Quick exit or Esc, or until 20 minutes pass without a change. A copy of what you wrote about what happened, with names, addresses and other details we can find taken out, goes to an automated review, which may keep it. If we can't be sure the details are out, nothing is sent.";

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
  const steps = [html(<WelcomeWhat />), html(<WelcomeSafety />, "/welcome/safety"), html(<WelcomeStart />)];

  it("numbers its three steps in words", () => {
    steps.forEach((markup, index) => expect(markup).toContain(`Step ${index + 1} of 3`));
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

  it("offers both ways in at the end", () => {
    expect(steps[2]).toContain(`href="${PATHS.upload}"`);
    expect(steps[2]).toContain(`href="${PATHS.fill}"`);
  });
});

describe("Home", () => {
  const markup = html(<Home />);

  it("shows the blank form and offers check, fill and upload in order", () => {
    expect(h1Count(markup)).toBe(1);
    expect(markup).toContain("What do you want to do?");
    expect(markup).toContain('alt="First page of the blank PO-0100 petition form"');
    const links = Array.from(markup.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g));
    expect(links.slice(0, 2).map(([, url, label]) => [url, label])).toEqual([
      [PATHS.upload, "Check a petition you filled out"],
      [PATHS.fill, "Fill out your petition"],
    ]);
    expect(links.filter(([, url]) => url === PATHS.upload)).toHaveLength(1);
  });

  it("keeps the form introduction and privacy notice beside the site disclaimer", () => {
    const summary = markup.match(/<p data-testid="home-summary"[^>]*>([^<]+)<\/p>/)?.[1];
    expect(summary?.replaceAll("&#x27;", "'")).toBe(
      `If you’re in Indiana, use this tool to check or fill out form PO-0100 before you turn it in. ${PRIVACY_COPY}`,
    );
    expect(markup).toMatch(/<\/p><p[^>]*>It does not give legal advice and is not a court site.<\/p>/);
  });

  it("links to help, words, the intro and About", () => {
    for (const path of [PATHS.help, PATHS.words, PATHS.welcome, PATHS.about]) expect(markup).toContain(`href="${path}"`);
  });
});

describe("privacy notice", () => {
  it.each([
    ["Home", <Home />, "/"],
    ["About", <About />, "/about"],
    ["Kit", <KitPage />, "/split"],
  ] as const)("appears exactly once on %s", (_screen, element, path) => {
    const markup = html(element, path).replaceAll("&#x27;", "'");
    expect(markup.split(PRIVACY_COPY)).toHaveLength(2);
    expect(markup.match(/may keep/g)).toHaveLength(1);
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
