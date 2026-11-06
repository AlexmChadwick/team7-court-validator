import { describe, expect, it } from "vitest";
import { focusAfterRemove } from "./incident-focus";
import { blankIncident } from "../domain/petition";

function incidents(...ids: string[]) {
  return ids.map((id) => blankIncident(id));
}

describe("focusAfterRemove", () => {
  it("sends focus to the Add button when the first incident is removed", () => {
    expect(focusAfterRemove(incidents("a", "b", "c"), 0)).toBeNull();
  });

  it("sends focus to the previous incident's Remove button", () => {
    expect(focusAfterRemove(incidents("a", "b", "c"), 1)).toBe("a");
    expect(focusAfterRemove(incidents("a", "b", "c"), 2)).toBe("b");
  });

  it("falls back to the Add button for anything out of range", () => {
    expect(focusAfterRemove(incidents("a"), -1)).toBeNull();
    expect(focusAfterRemove([], 0)).toBeNull();
  });
});
