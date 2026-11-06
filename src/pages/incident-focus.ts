import type { Incident } from "../domain/types";

/**
 * Where focus should land after the incident at removedIndex is removed.
 * The previous incident's Remove button keeps the user inside the list; removing
 * the first incident lands focus on the add button instead.
 */
export function focusAfterRemove(incidents: Incident[], removedIndex: number): string | null {
  if (removedIndex <= 0) return null;
  return incidents[removedIndex - 1]?.id ?? null;
}
