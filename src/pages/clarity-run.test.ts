import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { maskKnownNames } from "../redact/narrative";
import { knownNames } from "./clarity-run";

describe("names masked before the AI review", () => {
  it("masks witness first names the person typed in the people present answer", () => {
    const { petition, extras } = fictionalAnswers();
    petition.incidents[0].peoplePresent = "my son Mateo Alvarez";
    petition.incidents[0].description = "Mateo hid in his room while it happened.";
    const masked = maskKnownNames(petition.incidents[0].description, knownNames(petition, extras));
    expect(masked).not.toContain("Mateo");
  });

  it("includes family, case, animal and phone holder names", () => {
    const { petition, extras } = fictionalAnswers();
    extras.familyNames = "Odalys Brandt";
    const names = knownNames(petition, extras);
    expect(names).toContain("Odalys Brandt");
    expect(names.length).toBeGreaterThanOrEqual(2);
  });
});
