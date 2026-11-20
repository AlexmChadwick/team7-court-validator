/** Shared legal-information notice, server instructions, and tool annotations. */

export const LEGAL_NOTICE =
  "This is legal information, not legal advice. It does not tell anyone what to write, and it cannot say what a court will do.";

export const SERVER_INSTRUCTIONS =
  "Petition Checker MCP helps legal aid advocates, court staff, and developers review a draft Indiana PO-0100 protection order petition. " +
  "This server gives legal information, not legal advice. It does not tell anyone what to write on a petition, and it cannot say whether a court will grant an order. " +
  "If anyone is in danger right now, call 911. " +
  "Tools: check_petition runs a consistency check. By default, detail is brief (a status line plus at most 3 top issues, each with a how to fix line and a citation). Pass detail \"full\" for every finding. " +
  "list_rules lists every check. explain_rule explains one check and its citation. find_resources searches the public directory of courts, legal aid offices, and advocacy programs. " +
  "Resources: po-checker://rules lists every rule and citation. po-checker://rules/{ruleId} is one rule. " +
  "There is no login. Send only petition answers to check_petition. Names and similar details in free text are redacted before the check. Nothing is logged or stored, and no AI model reads the petition.";

export const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: false,
} as const;
