import type { Petition } from "../domain/types";
import { requestClarityReview, type ClaritySuggestion } from "../clarity/review";
import { aiReviewText } from "../clarity/findings";
import { maskKnownNames, scrubLeftovers } from "../redact/narrative";
import type { RedactionMode } from "../redact/client";
import { MODEL_NOT_LOADED } from "./results-status";

export type ClarityState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; suggestions: ClaritySuggestion[]; disclaimer: string }
  | { status: "unavailable"; retryAfterSeconds: number | null }
  | { status: "skipped"; message: string };

export const NOT_ENOUGH_TEXT = "Clarity review was not sent. There is not enough incident text to review.";

/**
 * Sends the AI clarity review for a petition, given its narrative already redacted on this device.
 * Nothing is sent unless the on-device name finder ran, and names the person typed are masked again.
 */
export async function sendClarityReview(
  petition: Petition,
  narrative: { text: string; mode: RedactionMode },
): Promise<ClarityState> {
  const incidentText = petition.incidents
    .map((incident) => incident.description.trim())
    .filter((description) => description.length > 0)
    .join(" ");
  if (incidentText.length < 20 || incidentText === "Uploaded petition") return { status: "skipped", message: NOT_ENOUGH_TEXT };
  if (narrative.mode !== "model") return { status: "skipped", message: MODEL_NOT_LOADED };
  const safeNarrative = scrubLeftovers(maskKnownNames(narrative.text, [petition.petitionerName, petition.respondentName]));
  const review = await requestClarityReview(aiReviewText(petition, safeNarrative), { cache: true });
  return review.status === "ok"
    ? { status: "ready", suggestions: review.suggestions, disclaimer: review.disclaimer }
    : { status: "unavailable", retryAfterSeconds: review.retryAfterSeconds };
}
