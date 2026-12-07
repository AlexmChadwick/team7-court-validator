import type { ReactNode } from "react";
import type { Flag } from "../../domain/types";
import { checkFix, checkTitle } from "../../domain/wording";
import { checksAt, type AnswerId, type PlacedCheck } from "../../form/placement";
import { CheckCard, CheckNote, type CheckSource } from "../ui/Check";
import type { FieldTone } from "../ui/Field";
import { PresenceList } from "../ui/Presence";
import { useFill } from "./FillShell";

/** Behind "Why this matters": what this check found, the rule behind it, and the court's own words. */
export function whyOf(flag: Flag): CheckSource {
  const source = flag.citations[0];
  return {
    explanation: (
      <div className="flex flex-col gap-2">
        <p className="m-0">{flag.plainLanguage}</p>
        <p className="m-0">{flag.indianaRule}</p>
      </div>
    ),
    quote: source?.quote,
    source: source ? `${source.document}, ${source.location}` : undefined,
  };
}

/**
 * A card for what a judge may deny, then one line for each thing worth a look. Each grows in and shrinks away on
 * its own as the answer changes. The room between them is above each one, so it moves with it.
 */
export function CheckStack({ checks }: { checks: readonly PlacedCheck[] }) {
  return (
    <div className="-mt-2.5 flex flex-col">
      <PresenceList
        itemClassName="pt-2.5"
        items={checks.map(({ flag, display }) => ({
          key: flag.id,
          node:
            display === "card" ? (
              <CheckCard title={checkTitle(flag, "fill")} why={whyOf(flag)}>
                {checkFix(flag)}
              </CheckCard>
            ) : (
              <CheckNote title={checkTitle(flag, "fill")}>{checkFix(flag)}</CheckNote>
            ),
        }))}
      />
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
