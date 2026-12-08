import { describe, expect, it } from "vitest";
import { emptyPetition } from "./petition";

describe("petition label", () => {
  it("defaults to the same wording the results page uses when details are hidden", () => {
    expect(emptyPetition().practiceLabel).toBe("Your petition");
  });
});
