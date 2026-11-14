import { review } from "../../../src/domain/engine";
import { blankIncident, emptyPetition } from "../../../src/domain/petition";
import type { Flag, Petition } from "../../../src/domain/types";
import { emptyExtras, type FormAnswers, type FormExtras } from "../../../src/form/answers";
import { checkedPetition } from "../../../src/form/po0100-check";
import { redactAnswers } from "../redact";
import { CheckPetitionInputSchema } from "../schemas";

export const CHECK_PETITION_TOOL_NAME = "check_petition";
export const CHECK_PETITION_DESCRIPTION =
  "Checks an Indiana PO-0100 protection order petition against deterministic legal consistency and completion rules from the domain catalog. Runs all free text through redaction before evaluating rules. Never logs or stores input. This tool provides legal information and rule-based consistency checks, not legal advice.";

export interface CheckPetitionOutputItem {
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

export interface CheckPetitionResult {
  findings: CheckPetitionOutputItem[];
  count: number;
  disclaimer: string;
}

function normalizeInput(rawInput: unknown): FormAnswers {
  const parsed = CheckPetitionInputSchema.parse(rawInput);

  if ("answers" in parsed && parsed.answers) {
    return {
      petition: {
        ...emptyPetition(),
        ...parsed.answers.petition,
        incidents: (parsed.answers.petition.incidents && parsed.answers.petition.incidents.length > 0)
          ? parsed.answers.petition.incidents
          : [blankIncident()],
      } as Petition,
      extras: (parsed.answers.extras || emptyExtras()) as FormExtras,
    };
  }

  if ("petition" in parsed && parsed.petition) {
    return {
      petition: {
        ...emptyPetition(),
        ...parsed.petition,
        incidents: (parsed.petition.incidents && parsed.petition.incidents.length > 0)
          ? parsed.petition.incidents
          : [blankIncident()],
      } as Petition,
      extras: (parsed.extras || emptyExtras()) as FormExtras,
    };
  }

  // Bare petition object at top-level
  const petitionData = parsed as Partial<Petition>;
  return {
    petition: {
      ...emptyPetition(),
      ...petitionData,
      incidents: (petitionData.incidents && petitionData.incidents.length > 0)
        ? petitionData.incidents
        : [blankIncident()],
    } as Petition,
    extras: emptyExtras(),
  };
}

export async function executeCheckPetition(rawInput: unknown): Promise<CheckPetitionResult> {
  // 1. Validate and normalize input shape (no logging of input content)
  const answers = normalizeInput(rawInput);

  // 2. Run all free text through redaction BEFORE rules are evaluated
  const redacted = await redactAnswers(answers);

  // 3. Build checked petition shape (same as app's checkAnswers)
  const petition = checkedPetition(redacted);

  // 4. Run deterministic rule engine (never calls AI clarity reviewer)
  const flags: Flag[] = review(petition);

  // 5. Map findings into output structure
  const findings: CheckPetitionOutputItem[] = flags.map((flag) => ({
    ruleId: flag.ruleId,
    severity: flag.severity,
    message: flag.plainLanguage,
    title: flag.title,
    citation: flag.citations.length > 0
      ? `${flag.citations[0].document} (${flag.citations[0].location}): "${flag.citations[0].quote}"`
      : "",
    citations: flag.citations.map((c) => ({
      document: c.document,
      location: c.location,
      quote: c.quote,
    })),
    whatYouCanAdd: flag.whatYouCanAdd,
    formSection: flag.formSection,
    question: flag.question,
  }));

  return {
    findings,
    count: findings.length,
    disclaimer:
      "This check provides legal information and automated document consistency checks based on Indiana PO-0100 rules, not legal advice.",
  };
}
