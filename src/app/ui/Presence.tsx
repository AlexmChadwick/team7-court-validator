import { useState, type ReactNode } from "react";
import { Collapse } from "./Collapse";

/** One thing in a PresenceList. The key says which thing it is, so a changed one is not mistaken for a new one. */
export interface PresenceItem {
  key: string;
  node: ReactNode;
}

export interface Shown extends PresenceItem {
  /** Taken out of the list, and shrinking away. Its node is the last one it had. */
  leaving: boolean;
  /** Added after the list was first shown, so it grows in. */
  appear: boolean;
}

/**
 * Lays the new list over the one on the page: things still in it take their new node, things taken out stay where
 * they were until they have shrunk away, and new things are put in their place in the new order.
 */
export function mergePresence(shown: readonly Shown[], items: readonly PresenceItem[]): Shown[] {
  const wanted = new Set(items.map((item) => item.key));
  const known = new Set(shown.map((entry) => entry.key));
  const fresh = (item: PresenceItem): Shown => ({ ...item, leaving: false, appear: !known.has(item.key) });
  const out: Shown[] = [];
  const placed = new Set<string>();
  let next = 0;
  for (const entry of shown) {
    if (!wanted.has(entry.key)) {
      out.push({ ...entry, leaving: true });
      continue;
    }
    if (placed.has(entry.key)) continue;
    while (next < items.length) {
      const item = items[next++]!;
      if (placed.has(item.key)) continue;
      placed.add(item.key);
      out.push(fresh(item));
      if (item.key === entry.key) break;
    }
  }
  for (; next < items.length; next++) {
    const item = items[next]!;
    if (!placed.has(item.key)) out.push(fresh(item));
  }
  return out;
}

/**
 * A list whose items grow in when they are added and shrink away when they are taken out, so the page around them
 * moves instead of jumping, and the person sees what changed. What is there when the list is first shown does not
 * move. Each item is a Collapse, so one on its way out is already hidden from Tab and screen readers.
 *
 * The new content is on the page from the start of its motion, so a live region around the list reads it out at
 * once, as it would without motion.
 */
export function PresenceList({ items, itemClassName }: { items: readonly PresenceItem[]; itemClassName?: string }) {
  const [state, setState] = useState(() => ({
    items,
    shown: items.map((item): Shown => ({ ...item, leaving: false, appear: false })),
  }));
  let shown = state.shown;
  // Worked out during render, so a check and the answer's border never disagree for a frame.
  if (state.items !== items) {
    shown = mergePresence(state.shown, items);
    setState({ items, shown });
  }
  const drop = (key: string) =>
    setState((current) => ({ ...current, shown: current.shown.filter((entry) => !(entry.leaving && entry.key === key)) }));
  return shown.map((entry) => (
    <Collapse key={entry.key} open={!entry.leaving} appear={entry.appear} onGone={() => drop(entry.key)} className={itemClassName}>
      {entry.node}
    </Collapse>
  ));
}
