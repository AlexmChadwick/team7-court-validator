import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { FormExtras } from "../form/answers";
import type { Petition } from "../domain/types";
import { CLARITY_UNAVAILABLE, clarityRetryNote, requestClarityReview, reviewStateCache, type ClaritySuggestion } from "../clarity/review";
import { aiReviewText } from "../clarity/findings";
import { maskKnownNames, scrubLeftovers } from "../redact/narrative";
import { scrubBeforeSend, withoutRoleWords } from "../review/scrub";
import { MODEL_NOT_LOADED } from "./results-status";

type ClarityState =
  | { status: "loading" }
  | { status: "ready"; suggestions: ClaritySuggestion[]; disclaimer: string }
  | { status: "unavailable"; retryAfterSeconds: number | null; expiresAt?: number }
  | { status: "skipped"; message: string };

export const NOT_ENOUGH_TEXT = "Clarity review was not sent. There is not enough incident text to review.";

/** Every name the form collected. They are masked on the device before the model sees the text. */
export function knownNames(petition: Petition, extras: FormExtras): string[] {
  return [
    petition.petitionerName,
    petition.respondentName,
    ...petition.incidents.map(({ peoplePresent }) => peoplePresent),
    extras.familyNames,
    extras.residenceOwners,
    extras.schoolName,
    extras.signName ?? "",
    ...extras.cases.map(({ name }) => name),
    ...extras.protectAnimals.map(({ name }) => name),
    ...extras.exclusiveAnimals.map(({ name }) => name),
    ...extras.phones.map(({ accountHolder }) => accountHolder),
  ];
}

async function reviewIncidents(petition: Petition, extras: FormExtras, signal: AbortSignal): Promise<ClarityState> {
  const incidentText = petition.incidents.map(({ description }) => description.trim()).filter(Boolean).join(" ");
  if (incidentText.length < 20 || incidentText === "Uploaded petition") {
    return { status: "skipped", message: NOT_ENOUGH_TEXT };
  }

  const { redactText } = await import("../redact/client");
  if (signal.aborted) throw new DOMException("Review cancelled", "AbortError");

  // Review needs the story and whether witnesses were listed. The structured identities, labels,
  // case notes and witness names can stay in the browser even if the model would redact them.
  const narrative = petition.incidents.map((incident, index) => [
    `Incident ${index + 1}`,
    `Date: ${incident.date}`,
    `Time: ${incident.timeOfDay}`,
    `Place: ${incident.place}`,
    `Description: ${incident.description}`,
    `People present: ${incident.peoplePresent.trim() ? "listed" : "blank"}`,
  ].join("\n")).join("\n\n");
  // Relationship words ("my son", "neighbor") are not names; masking them hides ordinary sentences (QA-464 minor 18).
  const names = withoutRoleWords(knownNames(petition, extras));
  const redacted = await redactText(maskKnownNames(narrative, names));
  if (signal.aborted) throw new DOMException("Review cancelled", "AbortError");
  if (redacted.mode !== "model") return { status: "skipped", message: MODEL_NOT_LOADED };
  const safeNarrative = scrubLeftovers(maskKnownNames(redacted.text, names));

  // A second pass outside src/redact/: short and accented names from the form, Spanish street addresses,
  // licence plates, and names after a kinship word or a nickname cue (QA-464 findings 1 to 3).
  const body = scrubBeforeSend(aiReviewText(petition, safeNarrative), names).text;

  const result = await requestClarityReview(body, { cache: true, signal });
  return result.status === "ok"
    ? { status: "ready", suggestions: result.suggestions, disclaimer: result.disclaimer }
    : { status: "unavailable", retryAfterSeconds: result.retryAfterSeconds };
}

/** A finished review is kept for good. An "unavailable" answer is kept only until its retry time (30s when none was given). */
const UNAVAILABLE_KEEP_MS = 30_000;

export function cachedReviewState(key: string, nowMs: number = Date.now()): ClarityState | undefined {
  const cached = reviewStateCache.get(key) as ClarityState | undefined;
  if (cached?.status === "unavailable" && cached.expiresAt !== undefined && cached.expiresAt <= nowMs) {
    reviewStateCache.delete(key);
    return undefined;
  }
  return cached;
}

export function rememberReviewState(key: string, state: ClarityState, nowMs: number = Date.now()): ClarityState {
  const kept =
    state.status === "unavailable"
      ? { ...state, expiresAt: nowMs + (state.retryAfterSeconds === null ? UNAVAILABLE_KEEP_MS : state.retryAfterSeconds * 1000) }
      : state;
  reviewStateCache.set(key, kept);
  return kept;
}

export function useClarityReview(petition: Petition, extras: FormExtras): ClarityState {
  const noticeOpen = useOutletContext<boolean | null>();
  const key = JSON.stringify([petition, extras]);
  const [state, setState] = useState<ClarityState>(() => cachedReviewState(key) ?? { status: "loading" });
  useEffect(() => {
    if (noticeOpen) return;
    const cached = cachedReviewState(key);
    if (cached) {
      setState(cached);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState({ status: "loading" });
    const finish = (result: ClarityState) => {
      if (signal.aborted) return;
      setState(rememberReviewState(key, result));
    };
    void reviewIncidents(petition, extras, signal).then(finish, () => finish({ status: "unavailable", retryAfterSeconds: null }));
    return () => controller.abort();
  }, [noticeOpen, petition, extras, key]);
  return state;
}

export function UnavailableReview({ retryAfterSeconds }: { retryAfterSeconds: number | null }) {
  const retry = retryAfterSeconds === null ? null : clarityRetryNote(retryAfterSeconds);
  return (
    <div className="grid gap-2">
      <p className="text-sm">{CLARITY_UNAVAILABLE}</p>
      {retry ? <p className="text-sm">{retry}</p> : null}
    </div>
  );
}
