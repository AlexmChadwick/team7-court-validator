import { review } from "../../../src/domain/engine";
import { blankIncident, emptyPetition } from "../../../src/domain/petition";
import type { Flag, Petition } from "../../../src/domain/types";
import { emptyExtras, type FormAnswers, type FormExtras } from "../../../src/form/answers";
import { checkedPetition } from "../../../src/form/po0100-check";
import { redactAnswers } from "../redact";
import { toSafeError } from "../errors";
import { parseCheckPetitionInput } from "../schemas";

export const CHECK_PETITION_TOOL_NAME = "check_petition";
export const CHECK_PETITION_DESCRIPTION =
  "Looks over a draft Indiana protection order petition (form PO-0100) for gaps and mismatches that a court might ask about, " +
  "and explains each one in plain words with a citation to the court's own instructions. " +
  "It is written for someone helping a self-represented person fill out their own petition (a friend, family member, advocate, or assistant), not for court staff. " +
  "This is not legal advice, and it cannot say whether a court will grant an order. A lawyer or a local advocate can. " +
  "Send only the petition answers. Names, phone numbers, emails, street addresses and similar details in free text are redacted before any check runs, " +
  "nothing you send is logged or stored, and no AI model reads it. " +
  "If anyone is in danger right now, call 911. " +
  "Input: { petition, extras? }, with the same field names the Petition Checker web form uses.";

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

export interface CheckPetitionResult {
  findings: CheckPetitionOutputItem[];
  count: number;
  disclaimer: string;
}

function withIncident(petition: Partial<Petition>): Petition {
  return {
    ...emptyPetition(),
    ...petition,
    incidents: petition.incidents && petition.incidents.length > 0 ? petition.incidents : [blankIncident()],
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
    id: flag.id,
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
