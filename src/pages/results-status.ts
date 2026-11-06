import type { Severity } from "../domain/types";

type Filter = "all" | Severity;

/**
 * How many cards the results list shows for a filter. Matches what the list hides with
 * .screen-filter-hidden: rule flags show when their severity matches, and AI suggestions
 * show under All and Worth checking.
 */
export function shownCount(severities: Severity[], aiCount: number, filter: Filter): number {
  const rules = filter === "all" ? severities.length : severities.filter((s) => s === filter).length;
  const ai = filter === "all" || filter === "worth-checking" ? aiCount : 0;
  return rules + ai;
}

/** Spoken by the results filter live region so filter changes are announced. */
export function shownCountText(count: number): string {
  return `Showing ${count} ${count === 1 ? "item" : "items"}.`;
}
