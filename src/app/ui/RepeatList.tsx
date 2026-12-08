import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import { Button } from "./Button";

/**
 * A short list the person can add to, such as other court cases or weapons. Each item is a small card with its
 * own Remove button. When the form runs out of rows, a note says where the rest are printed.
 */
export function RepeatList<T>({
  items,
  itemLabel,
  render,
  onChange,
  blank,
  addLabel,
  max,
  formRows,
  overflowNote,
  firstFieldId,
}: {
  items: readonly T[];
  /** "Case 2": the item's name, for its heading and its Remove button. */
  itemLabel: (index: number) => string;
  render: (item: T, index: number, set: (next: T) => void) => ReactNode;
  onChange: (items: T[]) => void;
  blank: () => T;
  addLabel: string;
  max: number;
  /** How many rows the printed form has. */
  formRows?: number;
  /** Where rows past formRows are printed, e.g. "an attached page, Attachment 4a". */
  overflowNote?: string;
  /** The id of an item's first field, so focus can follow an added or removed item. */
  firstFieldId: (index: number) => string;
}) {
  const focus = (index: number) => document.getElementById(firstFieldId(index))?.focus();
  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => (
        <div key={index} role="group" aria-label={itemLabel(index)} className="flex flex-col gap-4 rounded-card bg-surface-low px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 text-label font-bold">{itemLabel(index)}</p>
            {items.length > 1 ? (
              <Button
                variant="text"
                size="md"
                aria-label={`Remove ${itemLabel(index).toLowerCase()}`}
                onClick={() => {
                  flushSync(() => onChange(items.filter((_, at) => at !== index)));
                  focus(Math.min(index, items.length - 2));
                }}
              >
                Remove
              </Button>
            ) : null}
          </div>
          {render(item, index, (next) => onChange(items.map((old, at) => (at === index ? next : old))))}
        </div>
      ))}
      {items.length < max ? (
        <Button
          variant="tonal"
          size="md"
          className="self-start"
          onClick={() => {
            flushSync(() => onChange([...items, blank()]));
            focus(items.length);
          }}
        >
          {addLabel}
        </Button>
      ) : null}
      {formRows !== undefined && items.length > formRows && overflowNote ? (
        <p className="m-0 text-small text-surface-on-variant">
          The form has room for {formRows}. The rest go on {overflowNote}.
        </p>
      ) : null}
    </div>
  );
}
