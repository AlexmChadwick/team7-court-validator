import { catalogById } from "../domain/catalog";
import { ACT_OPTIONS, GROUND_OPTIONS, RELIEF_LABELS, relationshipLabel } from "../domain/labels";
import type { Flag, Petition } from "../domain/types";
import type { AiCategory, AiSource, ClaritySuggestion } from "./review";

/** The review service rejects anything longer. */
export const REVIEW_MAX_CHARS = 8000;

export const KNOWLEDGE_LABELS: Record<string, string> = {
  personal: "What I saw or heard myself",
  "information-belief": "What other people told me",
  both: "Both",
};

/**
 * The checked boxes as fixed app labels. Nothing typed by the filer goes in
 * this block, so it needs no redaction.
 */
export function formChoicesBlock(petition: Petition): string {
  const lines = ["Checked on the form:"];
  for (const id of petition.grounds) {
    lines.push(`- Ground: ${GROUND_OPTIONS.find((option) => option.id === id)?.label ?? id}`);
  }
  for (const id of petition.acts) {
    lines.push(`- Act: ${ACT_OPTIONS.find((option) => option.id === id)?.label ?? id}`);
  }
  if (petition.relationship) lines.push(`- Relationship: ${relationshipLabel(petition.relationship)}`);
  for (const id of petition.relief) lines.push(`- Relief: ${RELIEF_LABELS[id] ?? id}`);
  if (KNOWLEDGE_LABELS[petition.knowledge]) {
    lines.push(`- Based on: ${KNOWLEDGE_LABELS[petition.knowledge]}`);
  }
  if (lines.length === 1) lines.push("- (nothing checked)");
  lines.push(`Number of incidents listed: ${petition.incidents.length}`);
  return lines.join("\n");
}

/** The text sent for AI review: checked boxes, then the redacted narrative, capped at the service limit. */
export function aiReviewText(petition: Petition, redactedNarrative: string): string {
  const head = `${formChoicesBlock(petition)}\n\n`;
  const room = Math.max(0, REVIEW_MAX_CHARS - head.length);
  return head + redactedNarrative.slice(0, room);
}

/** Rule ids that already cover each AI category. */
export const CATEGORY_RULES: Record<AiCategory, readonly string[]> = {
  when: ["vague-time", "partial-date", "invalid-date", "clock-time", "future-date"],
  where: ["vague-place", "thin-place"],
  what: ["vague-acts", "thin-acts", "no-incident-facts", "acts-not-described", "generic-wording"],
  vague: ["vague-acts", "thin-acts", "generic-wording", "repeated-text"],
  witness: ["witnesses-blank", "self-not-listed", "secondhand-no-affidavit", "secondhand-unsure"],
  inconsistency: ["name-mismatch", "party-names-same", "relief-children-mismatch", "duplicate-incident", "same-day-incidents"],
  "boxes-mismatch": [
    "acts-unchecked",
    "acts-not-described",
    "dv-acts-unclear",
    "family-acts-nonfamily",
    "missing-family-relationship",
    "relief-children-mismatch",
    "relief-detail-unchecked",
    "stalking-under-two",
    "harassment-not-repeated",
  ],
};

export const AI_SOURCE_LINKS: Record<AiSource, { label: string; url: string } | null> = {
  "PO-0102": {
    label: "PO-0102, Indiana instructions for the petition",
    url: "https://www.in.gov/dA/94811f5351/center-bb-po-form-po-0102.pdf?language_id=1",
  },
  "e-filing tutorial": {
    label: "Indiana protection order e-filing tutorial",
    url: "https://www.in.gov/courts/help/efiling/protection-orders/",
  },
  clarity: null,
};

function coveredByRule(finding: ClaritySuggestion, flags: Flag[], petition: Petition): boolean {
  const rules = CATEGORY_RULES[finding.category];
  const incidentId = finding.incident > 0 ? petition.incidents[finding.incident - 1]?.id : undefined;
  return flags.some((flag) => {
    if (!rules.includes(flag.ruleId)) return false;
    if (flag.id === flag.ruleId) return true;
    if (finding.incident === 0) return true;
    return incidentId !== undefined && flag.id === `${flag.ruleId}:${incidentId}`;
  });
}

export interface MergedAi {
  shown: ClaritySuggestion[];
  /** How many AI findings were dropped because a rule card already says the same thing. */
  duplicates: number;
}

/** Drops AI findings a rule card already covers, and repeats of the same incident and category. */
export function mergeAiFindings(
  flags: Flag[],
  suggestions: ClaritySuggestion[],
  petition: Petition,
): MergedAi {
  const seen = new Set<string>();
  const shown: ClaritySuggestion[] = [];
  let duplicates = 0;
  for (const finding of suggestions) {
    const key = `${finding.incident}|${finding.category}`;
    if (seen.has(key) || coveredByRule(finding, flags, petition)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    shown.push(finding);
  }
  const rank = (item: ClaritySuggestion) => (item.severity === "likely-issue" ? 0 : 1);
  shown.sort((a, b) => rank(a) - rank(b));
  return { shown, duplicates };
}

/** How many AI issues the review shows before the rest is folded away. */
export const AI_SUMMARY_LIMIT = 3;

export const LEGAL_INFO_NOTE = "This is legal information, not legal advice.";

/** The first sentence, so a long model reply does not fill the page. */
export function plainSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^[\s\S]*?[.!](?:\s|$)/.exec(trimmed);
  return (match ? match[0] : trimmed).trim();
}

/** A short fix line for the summary. The model's longer explanation stays behind Show details. */
export function aiFixLine(category: AiCategory): string {
  switch (category) {
    case "when":
      return "Add the date of this incident.";
    case "where":
      return "Add the place where this happened.";
    case "what":
      return "Say what the person did, in your own words.";
    case "witness":
      return "Say who was there.";
    case "vague":
      return "Replace general words with what happened.";
    case "inconsistency":
      return "Make the details match each other.";
    case "boxes-mismatch":
      return "Check the boxes that match what you wrote.";
    default: {
      const never: never = category;
      return never;
    }
  }
}

/** The rule citation for this kind of issue, from the catalog the checker already uses. */
export function aiRuleCitation(category: AiCategory): { label: string; location: string } {
  const ruleId = CATEGORY_RULES[category][0];
  const citation = catalogById(ruleId).citations[0];
  return { label: citation.document.split(",")[0] ?? citation.document, location: citation.location };
}
