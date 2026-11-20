import { z } from "zod";
import { RULE_CATALOG } from "../../../src/domain/catalog";
import type { Citation, Severity } from "../../../src/domain/types";
import { SafeToolError, toSafeError } from "../errors";
import { LEGAL_NOTICE } from "../legal";
import { ExplainRuleInputSchema } from "../schemas";

export const EXPLAIN_RULE_TOOL_NAME = "explain_rule";
export const EXPLAIN_RULE_DESCRIPTION =
  "Explains one Petition Checker rule by id: what it looks for, when it applies, how serious it is, and the Indiana court instruction or form page it comes from. " +
  "Use this after check_petition or list_rules when a finding needs more context. " +
  "This is legal information, not legal advice. It does not tell the user what to write. " +
  "It is meant for legal aid advocates, court staff, and developers helping a self-represented person understand a finding. " +
  "It sends and stores nothing about any person. Input: { ruleId }. Example: { \"ruleId\": \"no-ground\" }.";

export const EXPLAIN_RULE_INPUT_SHAPE = {
  ruleId: z
    .string()
    .min(1)
    .max(100)
    .describe('Catalog id of one check. Example: "no-ground".'),
};

export interface ExplainRuleResult {
  ruleId: string;
  title: string;
  severity: Severity;
  formSection: string;
  when: string;
  indianaRule: string;
  question: string;
  citations: Citation[];
  citation: string;
  disclaimer: string;
}

const CitationSchema = z.object({
  document: z.string(),
  location: z.string(),
  quote: z.string(),
});

export const EXPLAIN_RULE_OUTPUT_SHAPE = {
  ruleId: z.string(),
  title: z.string(),
  severity: z.enum(["likely-denial", "worth-checking", "info"]),
  formSection: z.string(),
  when: z.string(),
  indianaRule: z.string(),
  question: z.string(),
  citations: z.array(CitationSchema),
  citation: z.string(),
  disclaimer: z.string(),
};

export function executeExplainRule(rawInput?: unknown): ExplainRuleResult {
  try {
    const parsed = ExplainRuleInputSchema.parse(rawInput ?? {});
    const entry = RULE_CATALOG.find((rule) => rule.ruleId === parsed.ruleId);
    if (!entry) {
      throw new SafeToolError("Unknown rule id. Use list_rules or the po-checker://rules resource to see valid ids.");
    }
    const citations = entry.citations.map((c) => ({
      document: c.document,
      location: c.location,
      quote: c.quote,
    }));
    const first = citations[0];
    return {
      ruleId: entry.ruleId,
      title: entry.title,
      severity: entry.severity,
      formSection: entry.formSection,
      when: entry.when,
      indianaRule: entry.indianaRule,
      question: entry.question,
      citations,
      citation: first ? `${first.document} (${first.location})` : "",
      disclaimer: LEGAL_NOTICE,
    };
  } catch (err) {
    throw toSafeError(err);
  }
}
