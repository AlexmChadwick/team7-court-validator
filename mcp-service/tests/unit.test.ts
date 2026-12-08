import { ZodError } from "zod";
import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { describeZodError } from "../src/errors";
import { executeCheckPetition } from "../src/tools/check-petition";
import { executeFindResources } from "../src/tools/find-resources";
import { executeListRules } from "../src/tools/list-rules";

describe("unit tests: check_petition", () => {
  it("runs checks on fictional answers and outputs findings with severity, message, and citations", async () => {
    const answers = fictionalAnswers();
    const result = await executeCheckPetition({ ...answers, detail: "full" });

    expect(result.count).toBeGreaterThan(0);
    expect(result.findings?.length).toBe(result.count);
    expect(result.disclaimer).toContain("not legal advice");
    expect(result.disclaimer).toContain("legal information");

    for (const finding of result.findings ?? []) {
      expect(finding.ruleId).toBeDefined();
      expect(["likely-denial", "worth-checking", "info"]).toContain(finding.severity);
      expect(finding.message).toBeTypeOf("string");
      expect(finding.message.length).toBeGreaterThan(0);
      expect(Array.isArray(finding.citations)).toBe(true);
      expect(finding.title).toBeTypeOf("string");
    }
  });

  it("defaults to a brief summary of at most 3 top issues and omits the full findings list", async () => {
    const result = await executeCheckPetition(fictionalAnswers());
    expect(result.detail).toBe("brief");
    expect(result.count).toBeGreaterThan(3);
    expect(result.issues.length).toBe(3);
    expect(result.shown).toBe(3);
    expect(result.more).toBe(result.count - 3);
    expect(result.findings).toBeUndefined();
    expect(result.status).toBe(
      "No listed denial reasons found. 2 worth checking (spots the court may ask about) and 6 good to know (8 total).",
    );
    expect(result.disclaimer).toContain("not legal advice");
    for (const issue of result.issues) {
      expect(issue.issue.length).toBeGreaterThan(0);
      expect(issue.howToFix.length).toBeGreaterThan(0);
      expect(issue.citation).toMatch(/\(pp?\.\s*[1-9]\d*\b/);
    }
  });

  it("ranks an empty petition as the three likely-denial rules, then the rest", async () => {
    const result = await executeCheckPetition({});
    expect(result.count).toBe(11);
    expect(result.shown).toBe(3);
    expect(result.more).toBe(8);
    expect(result.status).toBe(
      "Needs attention: 3 listed denial reasons, 7 worth checking, 1 good to know (11 total).",
    );
    expect(result.issues.map((issue) => issue.ruleId)).toEqual([
      "no-ground",
      "no-incident-facts",
      "venue-not-met",
    ]);
    expect(result.issues.every((issue) => issue.severity === "likely-denial")).toBe(true);
  });

  it("proves redaction runs before the rules: phone, SSN, and address in free text never reach rule layer or output unredacted", async () => {
    const answers = fictionalAnswers();

    // Inject fictional PII into various free text fields
    const sensitivePhone = "317-555-0199";
    const sensitiveSSN = "000-11-2222";
    const sensitiveAddress = "789 Fictional Boulevard";
    const sensitiveEmail = "petitioner.confidential@example.org";

    answers.petition.incidents[0].description =
      `The respondent called me at ${sensitivePhone} and said he knows my SSN is ${sensitiveSSN}.`;
    answers.petition.incidents[0].place =
      `Near ${sensitiveAddress} after leaving work.`;
    answers.petition.otherCaseNote =
      `Case note mentioning email ${sensitiveEmail} for records.`;

    // 1. Verify redaction runs on the petition answers directly before rule evaluation
    const { redactAnswers } = await import("../src/redact");
    const redactedAnswers = await redactAnswers(answers);

    // Free text reaching the rule layer is redacted
    expect(redactedAnswers.petition.incidents[0].description).toContain("[REDACTED]");
    expect(redactedAnswers.petition.incidents[0].description).not.toContain(sensitivePhone);
    expect(redactedAnswers.petition.incidents[0].description).not.toContain(sensitiveSSN);
    expect(redactedAnswers.petition.incidents[0].place).toContain("[REDACTED]");
    expect(redactedAnswers.petition.incidents[0].place).not.toContain(sensitiveAddress);
    expect(redactedAnswers.petition.otherCaseNote).toContain("[REDACTED]");
    expect(redactedAnswers.petition.otherCaseNote).not.toContain(sensitiveEmail);

    // 2. Verify executeCheckPetition output never contains the unredacted sensitive values
    const result = await executeCheckPetition(answers);
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(sensitivePhone);
    expect(serialized).not.toContain(sensitiveSSN);
    expect(serialized).not.toContain(sensitiveAddress);
    expect(serialized).not.toContain(sensitiveEmail);
  });

  it("accepts a top-level bare petition object", async () => {
    const answers = fictionalAnswers();
    const result = await executeCheckPetition(answers.petition);
    expect(result.count).toBeGreaterThan(0);
    expect(result.disclaimer).toContain("not legal advice");
  });
});

describe("unit tests: list_rules", () => {
  it("lists all catalog rules with ids, titles, severities, and citations", () => {
    const result = executeListRules();

    expect(result.count).toBeGreaterThan(50);
    expect(result.disclaimer).toContain("not legal advice");

    for (const rule of result.rules) {
      expect(rule.ruleId).toBeDefined();
      expect(rule.title).toBeDefined();
      expect(["likely-denial", "worth-checking", "info"]).toContain(rule.severity);
      expect(Array.isArray(rule.citations)).toBe(true);
    }
  });

  it("filters rules by severity when requested", () => {
    const denials = executeListRules({ severity: "likely-denial" });
    expect(denials.count).toBeGreaterThan(0);
    for (const rule of denials.rules) {
      expect(rule.severity).toBe("likely-denial");
    }

    const checks = executeListRules({ severity: "worth-checking" });
    expect(checks.count).toBeGreaterThan(0);
    for (const rule of checks.rules) {
      expect(rule.severity).toBe("worth-checking");
    }
  });
});

describe("unit tests: find_resources", () => {
  const mockGeoJson = {
    type: "FeatureCollection",
    features: [
      {
        id: "court-1",
        geometry: { type: "Point", coordinates: [-86.53, 39.16] },
        properties: {
          name: "Monroe Circuit Court",
          category: "court",
          city: "Bloomington",
          address: "301 N College Ave, Bloomington, IN",
          website: "https://www.co.monroe.in.us",
          phone: "812-349-2615",
          notes: "Monroe County courthouse",
          source: "verified",
        },
      },
      {
        id: "advocacy-1",
        geometry: { type: "Point", coordinates: [-86.15, 39.76] },
        properties: {
          name: "Marion County Victim Assistance",
          category: "advocacy",
          city: "Indianapolis",
          address: "251 E Ohio St",
          website: "https://indy.gov",
          phone: "317-327-5600",
          notes: "Advocacy for domestic violence victims in Marion County",
          source: "verified",
        },
      },
      {
        id: "legalaid-1",
        geometry: { type: "Point", coordinates: [-86.15, 39.75] },
        properties: {
          name: "Indiana Legal Services",
          category: "legal_aid",
          city: "Indianapolis",
          address: "1200 Madison Ave",
          website: "https://www.indianalegalservices.org",
          phone: "317-631-9410",
          notes: "Free civil legal help statewide",
          source: "verified",
        },
      },
    ],
  };

  const mockFetch = async () =>
    new Response(JSON.stringify(mockGeoJson), {
      status: 200,
      headers: { "Content-Type": "application/geo+json" },
    });

  it("fetches and parses resources correctly", async () => {
    const result = await executeFindResources({}, { fetchFn: mockFetch });
    expect(result.count).toBe(3);
    expect(result.disclaimer).toContain("not legal advice");
    expect(result.error).toBeUndefined();
  });

  it("filters resources by county", async () => {
    const result = await executeFindResources({ county: "Monroe" }, { fetchFn: mockFetch });
    expect(result.count).toBe(1);
    expect(result.resources[0].name).toBe("Monroe Circuit Court");
  });

  it("filters resources by category", async () => {
    const result = await executeFindResources({ category: "advocacy" }, { fetchFn: mockFetch });
    expect(result.count).toBe(1);
    expect(result.resources[0].name).toBe("Marion County Victim Assistance");
  });

  it("reports a clear error with short timeout when map-service is unreachable", async () => {
    const failingFetch = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:8788");
    };

    const result = await executeFindResources(
      { county: "Monroe" },
      {
        mapServiceUrl: "http://127.0.0.1:8788",
        timeoutMs: 100,
        fetchFn: failingFetch,
      },
    );

    expect(result.count).toBe(0);
    expect(result.error).toBeDefined();
    expect(result.error).toContain("Unable to reach map-service");
    expect(result.error).toContain("ECONNREFUSED");
    expect(result.disclaimer).toContain("not legal advice");
  });
});

describe("unit tests: explain_rule", () => {
  it("explains a known rule with a citation and the legal-information notice", async () => {
    const { executeExplainRule } = await import("../src/tools/explain-rule");
    const result = executeExplainRule({ ruleId: "no-ground" });
    expect(result.ruleId).toBe("no-ground");
    expect(result.title.length).toBeGreaterThan(0);
    expect(result.citation).toMatch(/\(p\. /);
    expect(result.indianaRule.length).toBeGreaterThan(0);
    expect(result.disclaimer).toContain("not legal advice");
    expect(result.disclaimer).toContain("legal information");
  });

  it("rejects an unknown rule id with a fixed message that does not echo the value", async () => {
    const { executeExplainRule } = await import("../src/tools/explain-rule");
    const { SafeToolError } = await import("../src/errors");
    const err = (() => {
      try {
        executeExplainRule({ ruleId: "SECRET-not-a-rule-317" });
      } catch (e) {
        return e as Error;
      }
      return new Error("did not throw");
    })();
    expect(err).toBeInstanceOf(SafeToolError);
    expect(err.message).toContain("Unknown rule id");
    expect(err.message).not.toContain("SECRET");
    expect(err.message).not.toContain("317");
  });
});

describe("describeZodError path allowlist", () => {
  it("names known fields and array indexes, and replaces unknown or symbol path keys with ?", () => {
    const err = new ZodError([
      { code: "invalid_type", expected: "string", path: ["petition", "SECRET317-555-0199"], message: "SECRET317-555-0199 value" },
      { code: "custom", path: [Symbol("SECRETSYM"), "incidents", 3, "description"], message: "bad" },
      { code: "custom", path: ["SECRETKEY555"], message: "bad" },
    ] as never);
    const text = describeZodError(err);
    expect(text).toBe(
      "Invalid input: petition.? (invalid_type), ?.incidents[3].description (custom), ? (custom). Check the field names and allowed values against the check_petition description.",
    );
    expect(text).not.toContain("SECRET");
    expect(text).not.toContain("555");
  });

  it("returns (input) when an issue has no path", () => {
    const err = new ZodError([{ code: "custom", path: [], message: "SECRET317" }] as never);
    expect(describeZodError(err)).toBe(
      "Invalid input: (input) (custom). Check the field names and allowed values against the check_petition description.",
    );
  });
});
