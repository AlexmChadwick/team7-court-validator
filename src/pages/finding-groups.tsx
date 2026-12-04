import type { ReactNode } from "react";
import { severityLabel } from "../domain/labels";
import type { Flag, Severity } from "../domain/types";

export const GROUP_ORDER: readonly Severity[] = [
  "likely-denial",
  "worth-checking",
  "info",
];

const GROUP_TITLES: Record<Severity, string> = {
  "likely-denial": `${severityLabel("likely-denial")}s`,
  "worth-checking": severityLabel("worth-checking"),
  info: severityLabel("info"),
};

/** Findings in three headed groups, in the order the summary counts them. Empty groups are left out. */
export function GroupedFindings({
  flags,
  renderCard,
  hiddenGroups = [],
}: {
  flags: readonly Flag[];
  renderCard: (flag: Flag) => ReactNode;
  hiddenGroups?: readonly Severity[];
}) {
  return (
    <div className="grid gap-6">
      {GROUP_ORDER.map((severity) => {
        const items = flags.filter((flag) => flag.severity === severity);
        if (items.length === 0) return null;
        const id = `group-${severity}`;
        return (
          <section
            key={severity}
            aria-labelledby={id}
            className="grid gap-3"
            hidden={hiddenGroups.includes(severity)}
            data-testid={id}
          >
            <h3 id={id} className="text-lg font-semibold text-navy">
              {GROUP_TITLES[severity]} ({items.length})
            </h3>
            <ol className="grid gap-3 sm:gap-4">{items.map(renderCard)}</ol>
          </section>
        );
      })}
    </div>
  );
}
