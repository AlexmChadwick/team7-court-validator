import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ImportReport } from "../import/report";
import { ReadPanel } from "./read-panel";

const report = {
  fileName: "x.pdf",
  warnings: [],
  missing: ["Respondent name"],
  readings: [{ name: "a", label: "Field A", value: "v", source: "text", confidence: "high" }],
} as unknown as ImportReport;

describe("read panel", () => {
  const html = renderToStaticMarkup(<ReadPanel report={report} />);
  it("keeps the column headers pinned and opaque inside the scroll box", () => {
    const headers = html.match(/<th scope="col"[^>]*>/g) ?? [];
    expect(headers).toHaveLength(4);
    for (const th of headers) {
      expect(th).toContain("sticky");
      expect(th).toContain("top-0");
      expect(th).toContain("bg-sand");
    }
  });
  it("gives the scroll box its own stacking context so the pinned header stays under the page header", () => {
    expect(html).toMatch(/class="[^"]*\bisolate\b[^"]*overflow-auto/);
  });
});
