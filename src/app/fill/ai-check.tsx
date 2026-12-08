import { useMemo } from "react";
import { mergeAiFindings, plainSentence } from "../../clarity/findings";
import type { Flag, Petition } from "../../domain/types";
import type { FormExtras } from "../../form/answers";
import { NOT_ENOUGH_TEXT, REVIEW_HELD_BACK, useClarityReview } from "../../pages/clarity-run";
import { Button } from "../ui/Button";
import { PresenceList } from "../ui/Presence";

/**
 * The AI check of what the person wrote about each incident, with names, addresses and phone numbers taken out
 * first (src/pages/clarity-run.tsx). Findings a rule check already covers are left out.
 */
export function AiCheck({
  petition,
  extras,
  flags,
  onGoToIncident,
}: {
  petition: Petition;
  extras: FormExtras;
  flags: readonly Flag[];
  /** Offers a way to each incident the AI check mentions. Left out when the answers can't be changed here. */
  onGoToIncident?: (incidentId: string) => void;
}) {
  const clarity = useClarityReview(petition, extras);
  const ai = useMemo(
    () => (clarity.status === "ready" ? mergeAiFindings([...flags], clarity.suggestions, petition).shown : []),
    [clarity, flags, petition],
  );
  const shownKey = clarity.status === "ready" ? (ai.length > 0 ? "found" : "nothing") : clarity.status;
  const shown = (
    <>
      {clarity.status === "loading" ? <p className="m-0 text-label text-surface-on-variant">Reading what you wrote. This can take up to 3 minutes.</p> : null}
      {clarity.status === "unavailable" ? (
        <p className="m-0 text-label text-surface-on-variant">The AI check isn’t working right now. The other checks are complete.</p>
      ) : null}
      {clarity.status === "skipped" ? (
        <p className="m-0 text-label text-surface-on-variant">
          {clarity.message === NOT_ENOUGH_TEXT
            ? "It runs once you’ve written what happened."
            : clarity.message === REVIEW_HELD_BACK
              ? "It didn’t run, because we couldn’t be sure every name and address was taken out of what you wrote. The other checks are complete."
              : "It didn’t run, because the tool that takes out personal details couldn’t start in this browser."}
        </p>
      ) : null}
      {clarity.status === "ready" && ai.length === 0 ? <p className="m-0 text-label text-surface-on-variant">Nothing more to add.</p> : null}
      {ai.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {ai.map((suggestion, index) => {
            const incident = suggestion.incident > 0 ? petition.incidents[suggestion.incident - 1] : undefined;
            return (
              <li key={index} className="flex flex-wrap items-start gap-4 rounded-card bg-surface-low px-6 py-5">
                <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-1.5">
                  <p className="m-0 text-caption text-surface-on-variant">{incident ? `Incident ${suggestion.incident}` : "Your whole petition"}</p>
                  <p className="m-0 text-body font-bold">{plainSentence(suggestion.issue)}</p>
                  <p className="m-0 text-label text-surface-on-variant">{suggestion.questionToAskYourself}</p>
                </div>
                {incident && onGoToIncident ? (
                  <Button variant="tonal" size="md" className="self-center" onClick={() => onGoToIncident(incident.id)}>
                    Go to incident {suggestion.incident}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {clarity.status === "ready" ? <p className="m-0 text-caption text-surface-on-variant">{clarity.disclaimer}</p> : null}
    </>
  );
  return (
    <section aria-labelledby="ai-heading" className="flex flex-col gap-3">
      <h2 id="ai-heading" className="m-0 text-body font-bold">
        What the AI check noticed
      </h2>
      {/* What it says now grows in while what it said before shrinks away, for example when the review comes back. */}
      <div role="status" aria-live="polite" className="flex flex-col">
        <PresenceList items={[{ key: shownKey, node: shown }]} itemClassName="flex flex-col gap-3" />
      </div>
    </section>
  );
}
