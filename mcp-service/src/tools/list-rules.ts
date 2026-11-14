import { RULE_CATALOG } from "../../../src/domain/catalog";
import type { Citation, Severity } from "../../../src/domain/types";
import { ListRulesInputSchema } from "../schemas";

export const LIST_RULES_TOOL_NAME = "list_rules";
export const LIST_RULES_DESCRIPTION =
  "Lists every check that check_petition can run on a PO-0100 protection order petition: what each one looks for, how serious it is, why it matters, and the Indiana court instruction it comes from. " +
  "It is written for someone helping a self-represented person understand a finding, not for court staff. " +
  "This is not legal advice. It sends and stores nothing about any person. Optional filter: severity.";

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
    disclaimer:
      "This catalog provides legal information and automated document consistency rules based on Indiana PO-0100 instructions, not legal advice.",
  };
}
