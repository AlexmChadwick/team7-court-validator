import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SourceQuote } from "./SourceQuote";

describe("SourceQuote", () => {
  it("renders verbatim text without wrapping curly quotes", () => {
    const quote = "The term “course of conduct” means two (2) or more incidents.";
    const html = renderToStaticMarkup(<SourceQuote quote={quote} />);
    expect(html).toContain(quote);
    expect(html).not.toMatch(/[“”]\s*The term/);
    expect(html.startsWith("<blockquote")).toBe(true);
  });
});
