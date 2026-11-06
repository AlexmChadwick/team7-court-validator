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

/**
 * The date field of the last incident card under root, which is the one just added.
 * Without this, focus stays on the Add button below the new card, and on the eighth
 * incident that button turns disabled and focus is lost.
 */
export function newestIncidentField(root: ParentNode): HTMLElement | null {
  const fields = root.querySelectorAll<HTMLElement>('input[id$="-date"]');
  return fields[fields.length - 1] ?? null;
}
