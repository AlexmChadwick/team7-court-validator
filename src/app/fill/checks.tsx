import type { ReactNode } from "react";
import type { Flag } from "../../domain/types";
import { checksAt, type AnswerId, type PlacedCheck } from "../../form/placement";
import { CheckCard, CheckNote, type CheckSource } from "../ui/Check";
import type { FieldTone } from "../ui/Field";
import { useFill } from "./FillShell";

export function whyOf(flag: Flag): CheckSource {
  const source = flag.citations[0];
  return {
    explanation: flag.indianaRule,
    quote: source?.quote,
    source: source ? `${source.document}, ${source.location}` : undefined,
  };
}

/** A card for what a judge may deny, then one line for each thing worth a look. */
export function CheckStack({ checks }: { checks: readonly PlacedCheck[] }) {
  return (
    <div className="flex flex-col gap-2.5">
      {checks.map(({ flag, display }) =>
        display === "card" ? (
          <CheckCard key={flag.id} title={flag.title} why={flag.citations.length ? whyOf(flag) : undefined}>
            {flag.plainLanguage}
          </CheckCard>
        ) : (
          <CheckNote key={flag.id} title={flag.title}>
            {flag.question}
          </CheckNote>
        ),
      )}
    </div>
  );
}

/** Words in a text, for deciding when a long answer is far enough along to check while typing. */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * The checks under one answer, and what the answer's border should say. Checks wait until the person leaves the
 * answer or comes back to the screen, so nothing is flagged before they had a chance to answer. `live` shows them
 * while typing, for a long answer such as what happened.
 */
export function useAnswerChecks(
  answer: AnswerId,
  incidentId?: string,
  { live = false }: { live?: boolean } = {},
): { check?: ReactNode; tone?: FieldTone; onBlur: () => void; shown: boolean; count: number } {
  const { checks, ready, touch } = useFill();
  const key = incidentId ? `${answer}:${incidentId}` : answer;
  const shown = live || ready(key);
  const found = shown ? checksAt(checks, answer, incidentId) : [];
  const tone: FieldTone | undefined = found.some((check) => check.display === "card") ? "problem" : found.length ? "attention" : undefined;
  return {
    check: found.length ? <CheckStack checks={found} /> : undefined,
    tone,
    onBlur: () => touch(key),
    shown,
    count: found.length,
  };
}
