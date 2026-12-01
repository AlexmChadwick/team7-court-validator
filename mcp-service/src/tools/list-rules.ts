import { z } from "zod";
import { RULE_CATALOG } from "../../../src/domain/catalog";
import type { Citation, Severity } from "../../../src/domain/types";
import { LEGAL_NOTICE } from "../legal";
import { ListRulesInputSchema, SeveritySchema } from "../schemas";

export const LIST_RULES_TOOL_NAME = "list_rules";
export const LIST_RULES_DESCRIPTION =
  "Lists every check that check_petition can run on a PO-0100 protection order petition: what each one looks for, how serious it is, why it matters, and the Indiana court instruction or form page it comes from. " +
  "This is legal information, not legal advice. It does not tell the user what to write. " +
  "It is meant for legal aid advocates, court staff, and developers helping a self-represented person understand a finding. " +
  "It sends and stores nothing about any person. Optional filter: severity (likely-denial, worth-checking, or info). Example: { \"severity\": \"likely-denial\" }.";

export const LIST_RULES_INPUT_SHAPE = {
  severity: z
    .string()
    .optional()
    .describe('Optional filter by severity. Allowed values: likely-denial, worth-checking, info. Example: "likely-denial".'),
};

export const LIST_RULES_OUTPUT_SHAPE = {
  rules: z.array(
    z.object({
      ruleId: z.string(),
      title: z.string(),
      severity: SeveritySchema,
      citations: z.array(
        z.object({
          document: z.string(),
          location: z.string(),
          quote: z.string(),
        }),
      ),
      formSection: z.string(),
      indianaRule: z.string(),
      when: z.string(),
      question: z.string(),
    }),
  ),
  count: z.number(),
  disclaimer: z.string(),
};

export interface RuleSummaryItem {
  ruleId: string;
  title: string;
  severity: Severity;
  citations: Citation[];
  formSection: string;
  indianaRule: string;
  when: string;
  question: string;
}

export interface ListRulesResult {
  rules: RuleSummaryItem[];
  count: number;
  disclaimer: string;
}

export function executeListRules(rawInput?: unknown): ListRulesResult {
  const parsed = rawInput ? ListRulesInputSchema.parse(rawInput) : {};
  let entries = RULE_CATALOG;

  if (parsed.severity) {
    entries = entries.filter((e) => e.severity === parsed.severity);
  }

  const rules: RuleSummaryItem[] = entries.map((entry) => ({
    ruleId: entry.ruleId,
    title: entry.title,
    severity: entry.severity,
    citations: entry.citations.map((c) => ({
      document: c.document,
      location: c.location,
      quote: c.quote,
    })),
    formSection: entry.formSection,
    indianaRule: entry.indianaRule,
    when: entry.when,
    question: entry.question,
  }));

  return {
    rules,
    count: rules.length,
    disclaimer: LEGAL_NOTICE,
  };
}
