import { describe, expect, it } from "vitest";
import { CHECK_PETITION_DESCRIPTION } from "../src/tools/check-petition";
import { FIND_RESOURCES_DESCRIPTION } from "../src/tools/find-resources";
import { LIST_RULES_DESCRIPTION } from "../src/tools/list-rules";

const all = {
  check_petition: CHECK_PETITION_DESCRIPTION,
  list_rules: LIST_RULES_DESCRIPTION,
  find_resources: FIND_RESOURCES_DESCRIPTION,
};

describe("tool descriptions", () => {
  for (const [name, text] of Object.entries(all)) {
    it(`${name} says plainly that it is not legal advice`, () => {
      expect(text.toLowerCase()).toContain("not legal advice");
    });

    it(`${name} is written for someone helping a self-represented person, not court staff`, () => {
      expect(text.toLowerCase()).toMatch(/self-represented|someone (who is )?(helping|filing)|helper/);
      expect(text.toLowerCase()).toMatch(/not for (court|clerk)/);
    });

    it(`${name} has no em-dash and no unexplained jargon words`, () => {
      expect(text).not.toContain("\u2014");
      for (const jargon of ["deterministic", "rule-based consistency", "domain catalog", "ex parte"]) {
        expect(text.toLowerCase()).not.toContain(jargon);
      }
    });
  }

  it("check_petition tells the helper what it does with the text", () => {
    const text = CHECK_PETITION_DESCRIPTION.toLowerCase();
    expect(text).toContain("logged or stored");
    expect(text).toContain("redact");
    expect(text).toContain("no ai");
  });

  it("check_petition and find_resources point to emergency help", () => {
    expect(CHECK_PETITION_DESCRIPTION).toContain("911");
    expect(FIND_RESOURCES_DESCRIPTION).toContain("911");
  });
});
