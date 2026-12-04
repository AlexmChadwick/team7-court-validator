import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CLARITY_NOTICE } from "./clarity/review";
import { AboutPage } from "./pages/AboutPage";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { UploadPage } from "./pages/UploadPage";
import { PetitionProvider } from "./state/store";
import { About } from "./app/screens/About";
import { Help } from "./app/screens/Help";
import { Home } from "./app/screens/Home";
import { WelcomeSafety, WelcomeStart, WelcomeWhat } from "./app/screens/Welcome";
import { Words } from "./app/screens/Words";
import { UploadResultsScreen } from "./app/upload/screens";
import { UploadFlow } from "./app/upload/UploadFlow";
import { Route, Routes } from "react-router-dom";

// No AI vendor, product or model name in anything a visitor sees. The one narrow exception (Alex, 3:51 PM ET
// Dec 1, 2026): the About MCP setup section (id="mcp") may name four client apps. Nothing else is allowed there.
const VENDOR = /Anthropic|Claude|ChatGPT|OpenAI|Gemini|Mistral/i;
const CLIENT_APPS = /Claude Desktop|ChatGPT|Cursor|VS Code/g;
const ALWAYS_FORBIDDEN = /Anthropic|Claude\.ai|claude-(opus|sonnet|haiku|\d)|claude_desktop_config|OpenAI|Gemini|Mistral/i;

function page(element: React.ReactElement, path = "/"): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(PetitionProvider, null, element)),
  );
}

const MCP_SECTION = /<section[^>]*id="mcp"[\s\S]*?<\/section>/;

/** Returns the page html with the MCP setup section split out, so the two can be checked by different rules. */
function split(html: string): { outside: string; mcp: string } {
  const match = html.match(MCP_SECTION);
  return { outside: match ? html.replace(MCP_SECTION, "") : html, mcp: match ? match[0] : "" };
}

const pages: [string, string][] = [
  ["Home", page(createElement(HomePage))],
  ["About", page(createElement(AboutPage), "/about")],
  ["Upload", page(createElement(UploadPage))],
  ["Results (sample)", page(createElement(ResultsPage), "/results?sample=dana")],
  ["Clarity notice", CLARITY_NOTICE],
  ["Redesign: About", page(createElement(About), "/about")],
  ["Redesign: Home", page(createElement(Home))],
  ["Redesign: Help", page(createElement(Help), "/help")],
  ["Redesign: Words", page(createElement(Words), "/words")],
  ["Redesign: intro, what this is", page(createElement(WelcomeWhat), "/welcome")],
  ["Redesign: intro, leaving fast", page(createElement(WelcomeSafety), "/welcome/safety")],
  ["Redesign: intro, where to start", page(createElement(WelcomeStart), "/welcome/start")],
  ["Redesign: upload, choose a file", page(createElement(Routes, null, createElement(Route, { path: "upload/*", element: createElement(UploadFlow) })), "/upload")],
  ["Redesign: upload results", page(createElement(UploadResultsScreen), "/upload/results")],
];

describe("no AI vendor names in user copy", () => {
  for (const [name, html] of pages) {
    it(`${name} names no vendor outside the MCP setup section`, () => {
      expect(split(html).outside).not.toMatch(VENDOR);
    });
  }

  it("the MCP setup section may name only the four client apps", () => {
    for (const about of [pages[1][1], pages.find(([name]) => name === "Redesign: About")![1]]) {
      const mcp = split(about).mcp;
      expect(mcp).not.toBe("");
      // Whatever the section holds, once the four app names are removed no vendor name may remain.
      expect(mcp.replace(CLIENT_APPS, "")).not.toMatch(VENDOR);
      expect(mcp).not.toMatch(ALWAYS_FORBIDDEN);
    }
  });

  it("the rule itself catches names outside the allowlist", () => {
    const sample = '<section id="mcp"><h3>Claude Desktop</h3><p>Anthropic claude_desktop_config.json</p></section><p>Cursor</p>';
    const { outside, mcp } = split(sample);
    expect(mcp.replace(CLIENT_APPS, "")).toMatch(VENDOR);
    expect(mcp).toMatch(ALWAYS_FORBIDDEN);
    expect(outside).not.toMatch(VENDOR);
    expect(split("<p>Do not paste into ChatGPT</p>").outside).toMatch(VENDOR);
  });
});
