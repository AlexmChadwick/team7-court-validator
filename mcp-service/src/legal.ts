/** Shared legal-information notice, server instructions, and tool annotations. */

export const LEGAL_NOTICE =
  "This is legal information, not legal advice. It does not tell anyone what to write, and it cannot say what a court will do.";

export const ZERO_ISSUE_STATUS =
  "No listed denial reasons found. 0 worth checking (spots the court may ask about) and 0 good to know (0 total).";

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

export const FIND_RESOURCES_ANNOTATIONS = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export const REVIEW_NO_DRAFTING =
  "Do not write or rewrite petition text, and do not tell the filer what facts to add.";

export const REVIEW_NOTICE_STEP_PREFIX = "End with this notice: ";

/** Optional county for the review_petition prompt: at most 100 letters, spaces, periods, apostrophes, or hyphens. */
export const REVIEW_COUNTY_PATTERN = /^[A-Za-z][A-Za-z .'-]{0,99}$/;

export function parseReviewCounty(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new Error("COUNTY_INVALID_TYPE");
  }
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length > 100 || !REVIEW_COUNTY_PATTERN.test(trimmed)) {
    throw new Error("COUNTY_INVALID_VALUE");
  }
  return trimmed;
}

export const COUNTY_INVALID_TYPE = "Invalid input: county (invalid_type).";
export const COUNTY_INVALID_VALUE = "Invalid input: county (invalid_value).";

export function buildReviewPetitionPrompt(county?: string): string {
  const resourceStep = county
    ? `If useful, call find_resources with county "${county}".`
    : "If useful, call find_resources with the county where the person may file.";
  return (
    "Review this draft Indiana PO-0100 protection order petition as legal information, not legal advice. " +
    `${REVIEW_NO_DRAFTING}\n\n` +
    "1. Call check_petition (detail defaults to brief). If more than three issues matter, call again with detail \"full\".\n" +
    "2. For any finding the helper does not understand, call explain_rule or read po-checker://rules/{ruleId}.\n" +
    `3. ${resourceStep}\n` +
    `4. ${REVIEW_NOTICE_STEP_PREFIX}${LEGAL_NOTICE}\n` +
    "If anyone is in danger right now, tell them to call 911."
  );
}
