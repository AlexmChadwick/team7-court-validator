import { describe, expect, it } from "vitest";
import { SERVER_INSTRUCTIONS } from "../src/legal";
import { CHECK_PETITION_DESCRIPTION } from "../src/tools/check-petition";
import { EXPLAIN_RULE_DESCRIPTION } from "../src/tools/explain-rule";
import { FIND_RESOURCES_DESCRIPTION } from "../src/tools/find-resources";
import { LIST_RULES_DESCRIPTION } from "../src/tools/list-rules";

const all = {
  check_petition: CHECK_PETITION_DESCRIPTION,
  list_rules: LIST_RULES_DESCRIPTION,
  explain_rule: EXPLAIN_RULE_DESCRIPTION,
  find_resources: FIND_RESOURCES_DESCRIPTION,
};

describe("tool descriptions", () => {
  for (const [name, text] of Object.entries(all)) {
    it(`${name} says this is legal information and not legal advice`, () => {
      expect(text.toLowerCase()).toContain("legal information");
      expect(text.toLowerCase()).toContain("not legal advice");
    });

    it(`${name} does not tell the user what to write`, () => {
      expect(text.toLowerCase()).toContain("does not tell the user what to write");
    });

    it(`${name} is meant for advocates, court staff, and developers helping a self-represented person`, () => {
      expect(text.toLowerCase()).toMatch(/legal aid advocates/);
      expect(text.toLowerCase()).toMatch(/court staff/);
      expect(text.toLowerCase()).toMatch(/developers/);
      expect(text.toLowerCase()).toMatch(/self-represented/);
    });

    it(`${name} has no em-dash or en-dash and no unexplained jargon words`, () => {
      expect(text).not.toContain("\u2014");
      expect(text).not.toContain("\u2013");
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
    expect(text).toContain("brief");
    expect(text).toContain("full");
  });

  it("check_petition and find_resources point to emergency help", () => {
    expect(CHECK_PETITION_DESCRIPTION).toContain("911");
    expect(FIND_RESOURCES_DESCRIPTION).toContain("911");
  });

  it("server instructions repeat the legal-information notice and the brief default", () => {
    expect(SERVER_INSTRUCTIONS.toLowerCase()).toContain("legal information");
    expect(SERVER_INSTRUCTIONS.toLowerCase()).toContain("not legal advice");
    expect(SERVER_INSTRUCTIONS).toContain("911");
    expect(SERVER_INSTRUCTIONS.toLowerCase()).toContain("brief");
    expect(SERVER_INSTRUCTIONS).not.toContain("\u2014");
    expect(SERVER_INSTRUCTIONS).not.toContain("\u2013");
  });
});
