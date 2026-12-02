import { TRUTH_NOTE } from "../../../src/domain/catalog";
import { INDIANA_COUNTIES } from "../../../src/domain/counties";
import { countyKey, review } from "../../../src/domain/engine";
import { blankIncident, emptyPetition } from "../../../src/domain/petition";
import type { Flag, Petition } from "../../../src/domain/types";
import { emptyExtras, type FormAnswers, type FormExtras } from "../../../src/form/answers";
import { checkedPetition } from "../../../src/form/po0100-check";
import { redactAnswers } from "../redact";
import { toSafeError } from "../errors";
import { LEGAL_NOTICE, ZERO_ISSUE_STATUS } from "../legal";
import { parseCheckPetitionInput, takeCheckPetitionDetail } from "../schemas";
import { z } from "zod";

export const CHECK_PETITION_TOOL_NAME = "check_petition";
export const CHECK_PETITION_DESCRIPTION =
  "Looks over a draft Indiana protection order petition (form PO-0100) for gaps and mismatches that a court might ask about. " +
  "By default it returns a short status plus at most 3 top issues, each as one plain sentence with a how to fix line and a rule or form citation with page. " +
  "Pass detail \"full\" to get every finding. " +
  "This is legal information, not legal advice. It does not tell the user what to write, and it cannot say whether a court will grant an order. " +
  "It is meant for legal aid advocates, court staff, and developers helping a self-represented person with their own petition. Connecting a client takes a technical setup. " +
  "Send only the petition answers. Names, phone numbers, emails, street addresses and similar details in free text are redacted before any check runs, " +
  "nothing you send is logged or stored, and no AI model reads it. " +
  "If anyone is in danger right now, call 911. " +
  "Input: { petition, extras?, detail? }, { answers: { petition, extras? }, detail? }, or a bare petition. detail is \"brief\" (default) or \"full\". " +
  "Field names match the Petition Checker web form. Example: { \"petition\": { \"county\": \"Monroe\", \"grounds\": [\"domestic\"] }, \"detail\": \"brief\" }.";

export const CHECK_PETITION_INPUT_SHAPE = {
  petition: z
    .any()
    .optional()
    .describe(
      'Petition answers using the same field names as the web form. Example: { "county": "Monroe", "grounds": ["domestic"], "incidents": [{ "id": "inc-1", "date": "2024-03-01", "place": "Bloomington", "description": "A short factual summary." }] }.',
    ),
  extras: z
    .any()
    .optional()
    .describe('Optional form extras such as other cases, weapons, or animals. Example: { "schoolName": "", "weapons": [] }.'),
  answers: z
    .any()
    .optional()
    .describe('Optional wrapped answers object { petition, extras }. Example: { "petition": { "county": "Monroe" }, "extras": {} }.'),
  detail: z
    .string()
    .optional()
    .describe('How much to return. Allowed values: brief (default, a status line plus at most 3 top issues) or full (every finding). Example: "brief".'),
};

export interface CheckPetitionOutputItem {
  /** Rule id, with a suffix when one rule fires more than once, such as once per incident. */
  id: string;
  ruleId: string;
  severity: "likely-denial" | "worth-checking" | "info";
  message: string;
  title: string;
  citation: string;
  citations: Array<{
    document: string;
    location: string;
    quote: string;
  }>;
  whatYouCanAdd: string;
  formSection: string;
  question: string;
}

export interface BriefIssue {
  ruleId: string;
  severity: "likely-denial" | "worth-checking" | "info";
  issue: string;
  howToFix: string;
  citation: string;
  formSection: string;
}

export interface CheckPetitionResult {
  status: string;
  issues: BriefIssue[];
  findings?: CheckPetitionOutputItem[];
  count: number;
  shown: number;
  more: number;
  detail: "brief" | "full";
  disclaimer: string;
}

const BriefIssueSchema = z.object({
  ruleId: z.string(),
  severity: z.enum(["likely-denial", "worth-checking", "info"]),
  issue: z.string(),
  howToFix: z.string(),
  citation: z.string(),
  formSection: z.string(),
});

const FindingSchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  severity: z.enum(["likely-denial", "worth-checking", "info"]),
  message: z.string(),
  title: z.string(),
  citation: z.string(),
  citations: z.array(
    z.object({
      document: z.string(),
      location: z.string(),
      quote: z.string(),
    }),
  ),
  whatYouCanAdd: z.string(),
  formSection: z.string(),
  question: z.string(),
});

export const CHECK_PETITION_OUTPUT_SHAPE = {
  status: z.string(),
  issues: z.array(BriefIssueSchema),
  findings: z.array(FindingSchema).optional(),
  count: z.number(),
  shown: z.number(),
  more: z.number(),
  detail: z.enum(["brief", "full"]),
  disclaimer: z.string(),
};

const SEVERITY_RANK: Record<CheckPetitionOutputItem["severity"], number> = {
  "likely-denial": 0,
  "worth-checking": 1,
  info: 2,
};

export function rankFindings<T extends { severity: CheckPetitionOutputItem["severity"] }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => SEVERITY_RANK[a.item.severity] - SEVERITY_RANK[b.item.severity] || a.index - b.index)
    .map((entry) => entry.item);
}

export function statusLine(findings: CheckPetitionOutputItem[]): string {
  if (findings.length === 0) return ZERO_ISSUE_STATUS;
  const counts = { "likely-denial": 0, "worth-checking": 0, info: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const listed = counts["likely-denial"];
  const worthChecking = counts["worth-checking"];
  const goodToKnow = counts.info;
  if (!listed) {
    return `No listed denial reasons found. ${worthChecking} worth checking (spots the court may ask about) and ${goodToKnow} good to know (${findings.length} total).`;
  }
  return `Needs attention: ${listed} listed denial reasons, ${worthChecking} worth checking, ${goodToKnow} good to know (${findings.length} total).`;
}

export const PAGED_LOCATION = /\bpp?\.\s*[1-9]\d*\b/;

export function isPagedLocation(location: string): boolean {
  return PAGED_LOCATION.test(location);
}

/** Pick a citation that names a page, falling back to the first citation. */
export function citationWithPage(citations: CheckPetitionOutputItem["citations"]): string {
  if (citations.length === 0) return "";
  const paged = citations.find((entry) => isPagedLocation(entry.location));
  const chosen = paged ?? citations[0];
  return `${chosen.document} (${chosen.location})`;
}

const ADVOCATE_FIX: Record<string, string> = {
  "respondent-name-missing":
    "On the real petition, fill in the respondent's correct legal name. Do not send a real name to this tool; it is only for checking a draft.",
  "petitioner-name-missing":
    "On the real petition, fill in the filer's name on the Petitioner line. Do not send a real name to this tool; it is only for checking a draft.",
  "correct-legal-name":
    "On the real petition, use the respondent's correct legal name. This checker does not need a real name, so do not send one.",
  "witnesses-blank":
    "On the real petition, list everyone who was present, including the filer if they were there. Do not send real names to this tool; it is only for checking a draft.",
  "self-not-listed":
    "On the real petition, if the filer was present, include them on the people-who-were-present line. Do not send real names to this tool; it is only for checking a draft.",
  "ex-parte-not-automatic":
    "Fill in dates, places, and what happened. Bring any evidence you have if a hearing is set. This checker is not that evidence.",
  "form-not-recognized":
    "This file was not recognized as form PO-0100. Check that it is the July 2026 petition and that the lines are readable.",
  "field-not-read":
    "Some lines could not be read. Check those answers on the real form.",
};

const BRIEF_ISSUE_TITLE: Record<string, string> = {
  "respondent-name-missing": "The respondent's name is blank",
  "petitioner-name-missing": "The petitioner's name is blank",
};

export function howToFix(flag: CheckPetitionOutputItem): string {
  const override = ADVOCATE_FIX[flag.ruleId];
  if (override) return override;
  let text = flag.whatYouCanAdd.trim();
  if (text.endsWith(TRUTH_NOTE)) {
    text = text.slice(0, -TRUTH_NOTE.length).trim();
  }
  return text || `Review the ${flag.formSection} section of the form.`;
}

export function toBriefIssue(flag: CheckPetitionOutputItem): BriefIssue {
  return {
    ruleId: flag.ruleId,
    severity: flag.severity,
    issue: BRIEF_ISSUE_TITLE[flag.ruleId] ?? flag.title,
    howToFix: howToFix(flag),
    citation: citationWithPage(flag.citations),
    formSection: flag.formSection,
  };
}

export function formatCheckPetitionText(result: CheckPetitionResult): string {
  if (result.detail === "full") {
    return JSON.stringify(result, null, 2);
  }
  const lines: string[] = [`Status: ${result.status}`];
  if (result.issues.length > 0) {
    lines.push("");
    lines.push(result.more > 0 ? "Top issues:" : "Issues:");
    result.issues.forEach((issue, index) => {
      lines.push(`${index + 1}. [${issue.severity}] ${issue.issue}`);
      lines.push(`   How to fix: ${issue.howToFix}`);
      if (issue.citation) lines.push(`   Source: ${issue.citation}`);
    });
  }
  if (result.more > 0) {
    lines.push("");
    const noun = result.more === 1 ? "issue" : "issues";
    lines.push(
      `${result.more} more ${noun} not shown. Call check_petition again with detail "full" to see every finding.`,
    );
  }
  lines.push("");
  lines.push(result.disclaimer);
  return lines.join("\n");
}

const INDIANA_EASTERN_ZONE = "America/Indiana/Indianapolis";
const INDIANA_CENTRAL_ZONE = "America/Chicago";

// Central-time counties are the ones 49 CFR 71.5(b) places on the central side of
// the Indiana-Illinois eastern/central boundary (eCFR current text): Lake, Porter,
// LaPorte, Newton, Jasper, and Starke in the northwest, and Gibson, Posey,
// Vanderburgh, Warrick, Spencer, and Perry in the southwest. The other Indiana
// counties are east of that line. 49 CFR 71.5(h) puts a municipality that sits on
// the line itself in central time; this check only has the county.
const CENTRAL_COUNTY_KEYS = new Set(
  ["Lake", "Porter", "LaPorte", "Newton", "Jasper", "Starke", "Gibson", "Posey", "Vanderburgh", "Warrick", "Spencer", "Perry"].map(
    countyKey,
  ),
);

function calendarNoon(now: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  // Local noon, because the engine reads this date back with local getters (startOfDayUtc).
  return new Date(value("year"), value("month") - 1, value("day"), 12);
}

/** Noon on the civil day for this county. A missing or unknown county uses the later of the two Indiana days. */
export function indianaCalendarToday(now = new Date(), county = ""): Date {
  const key = countyKey(county);
  if (CENTRAL_COUNTY_KEYS.has(key)) return calendarNoon(now, INDIANA_CENTRAL_ZONE);
  if (key && INDIANA_COUNTIES.some((name) => countyKey(name) === key)) return calendarNoon(now, INDIANA_EASTERN_ZONE);
  const eastern = calendarNoon(now, INDIANA_EASTERN_ZONE);
  const central = calendarNoon(now, INDIANA_CENTRAL_ZONE);
  return eastern.getTime() >= central.getTime() ? eastern : central;
}

export function withUniqueIncidentIds<T extends { id: string }>(incidents: T[]): T[] {
  // Reserve each explicit id that is the first use of its value, then fill the rest with generated ids.
  const taken = new Set<string>();
  const keeps = incidents.map((incident) => {
    if (!incident.id || taken.has(incident.id)) return false;
    taken.add(incident.id);
    return true;
  });
  let n = 1;
  return incidents.map((incident, index) => {
    if (keeps[index]) return incident;
    while (taken.has(`inc-${n}`)) n += 1;
    const id = `inc-${n}`;
    taken.add(id);
    return { ...incident, id };
  });
}

function withIncident(petition: Partial<Petition>): Petition {
  const incidents = petition.incidents && petition.incidents.length > 0 ? petition.incidents : [blankIncident()];
  return {
    ...emptyPetition(),
    ...petition,
    incidents: withUniqueIncidentIds(incidents),
  } as Petition;
}

function normalizeInput(rawInput: unknown): FormAnswers {
  const parsed = parseCheckPetitionInput(rawInput);
  if (parsed.kind === "wrapped") {
    const { petition, extras } = parsed.value.answers;
    return { petition: withIncident(petition), extras: (extras || emptyExtras()) as FormExtras };
  }
  if (parsed.kind === "split") {
    const { petition, extras } = parsed.value;
    return { petition: withIncident(petition), extras: (extras || emptyExtras()) as FormExtras };
  }
  return { petition: withIncident(parsed.value), extras: emptyExtras() };
}

export async function executeCheckPetition(rawInput: unknown): Promise<CheckPetitionResult> {
  try {
    return await runCheck(rawInput);
  } catch (err) {
    // Only fixed text leaves this function: the original error, its message and its stack can
    // hold pieces of the input, so none of them are carried along.
    throw toSafeError(err);
  }
}

async function runCheck(rawInput: unknown): Promise<CheckPetitionResult> {
  const { detail, rest } = takeCheckPetitionDetail(rawInput);

  // 1. Validate and normalize input shape (no logging of input content)
  const answers = normalizeInput(rest);

  // 2. Run all free text through redaction BEFORE rules are evaluated
  const redacted = await redactAnswers(answers);

  // 3. Build checked petition shape (same as app's checkAnswers)
  const petition = checkedPetition(redacted);

  // 4. Run deterministic rule engine (never calls AI clarity reviewer)
  const flags: Flag[] = review(petition, { today: indianaCalendarToday(new Date(), petition.county) });

  // 5. Map findings into output structure
  const findings: CheckPetitionOutputItem[] = flags.map((flag) => ({
    id: flag.id,
    ruleId: flag.ruleId,
    severity: flag.severity,
    message: flag.plainLanguage,
    title: flag.title,
    citation: citationWithPage(flag.citations),
    citations: flag.citations.map((c) => ({
      document: c.document,
      location: c.location,
      quote: c.quote,
    })),
    whatYouCanAdd: flag.whatYouCanAdd,
    formSection: flag.formSection,
    question: flag.question,
  }));

  const ranked = rankFindings(findings);
  const issues = (detail === "brief" ? ranked.slice(0, 3) : ranked).map(toBriefIssue);
  const result: CheckPetitionResult = {
    status: statusLine(findings),
    issues,
    count: findings.length,
    shown: issues.length,
    more: findings.length - issues.length,
    detail,
    disclaimer: LEGAL_NOTICE,
  };
  if (detail === "full") result.findings = findings;
  return result;
}
