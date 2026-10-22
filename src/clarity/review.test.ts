import { describe, expect, it } from "vitest";
import { clarityRequestBody, parseClaritySuggestions } from "./review";

describe("clarity review client", () => {
  it("posts only the narrative string it is given", () => {
    expect(clarityRequestBody("[REDACTED] followed me to the bus stop.")).toEqual({
      narrative: "[REDACTED] followed me to the bus stop.",
    });
  });

  it("reads string suggestions and titled suggestions", () => {
    expect(parseClaritySuggestions({ suggestions: ["Name the city."] })).toEqual([
      { title: "Suggestion", detail: "Name the city." },
    ]);
    expect(
      parseClaritySuggestions({
        suggestions: [{ title: "Place", text: "Add a landmark." }],
      }),
    ).toEqual([{ title: "Place", detail: "Add a landmark." }]);
    expect(parseClaritySuggestions({ review: "Say what you saw." })).toEqual([
      { title: "Suggestion", detail: "Say what you saw." },
    ]);
    expect(parseClaritySuggestions({ ok: true })).toEqual([]);
  });
});
