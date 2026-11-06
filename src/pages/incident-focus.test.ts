import { describe, expect, it } from "vitest";
import { focusAfterRemove, newestIncidentField } from "./incident-focus";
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

describe("newestIncidentField", () => {
  function root(ids: string[]) {
    const fields = ids.map((id) => ({ id }));
    return {
      querySelectorAll: (selector: string) => {
        expect(selector).toBe('input[id$="-date"]');
        return fields;
      },
    } as unknown as ParentNode;
  }

  it("picks the date field of the last incident card", () => {
    expect(newestIncidentField(root(["inc-a-date", "inc-b-date"]))).toEqual({ id: "inc-b-date" });
  });

  it("returns null when there is no incident card", () => {
    expect(newestIncidentField(root([]))).toBeNull();
  });
});
