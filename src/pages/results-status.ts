import type { Severity } from "../domain/types";

type Filter = "all" | Severity;

/**
 * How many cards the results list shows for a filter. Matches what the list hides with
 * .screen-filter-hidden: rule flags show when their severity matches, and AI suggestions
 * show under All only, so the Worth checking count never includes them.
 */
export function shownCount(severities: Severity[], aiCount: number, filter: Filter): number {
  const rules = filter === "all" ? severities.length : severities.filter((s) => s === filter).length;
  const ai = filter === "all" ? aiCount : 0;
  return rules + ai;
}

/** Shown when the AI review is not sent because the name finder did not start. */
export const MODEL_NOT_LOADED =
  "Clarity review was not sent. The tool that hides personal details did not start on this device.";

/** Shown when only the pattern checks hid details, without the name finder. */
export const PATTERNS_ONLY =
  "Only the basic checks for numbers and addresses ran. The name finder did not start on this device, so some names may still show.";

/** Spoken by the results filter live region so filter changes are announced. */
export function shownCountText(count: number): string {
  return `Showing ${count} ${count === 1 ? "item" : "items"}.`;
}
