import { useId, type ReactNode } from "react";
import { TRUTH_NOTE } from "../domain/catalog";
import { severityLabel } from "../domain/labels";
import type { Citation, Flag } from "../domain/types";
import { SourceQuote } from "../components/SourceQuote";
import { cn } from "../lib/cn";
import { useRememberedOpen } from "./open-state";

/**
 * The engine ends every "what you can add" with the same truth reminder. The results page shows
 * that reminder once above the list, so each card drops its copy.
 */
export function withoutTruthNote(text: string): string {
  const trimmed = text.trimEnd();
  return trimmed.endsWith(TRUTH_NOTE) ? trimmed.slice(0, -TRUTH_NOTE.length).trimEnd() : text;
}

const label = "text-sm font-semibold uppercase tracking-wide text-[#3d4551]";

function CitationItem({ citation }: { citation: Citation }) {
  return (
    <div>
      <cite className="block font-semibold not-italic [overflow-wrap:anywhere]">
        {citation.document}, {citation.location}
      </cite>
      <SourceQuote className="mt-1 block leading-relaxed text-[#3d4551]" quote={citation.quote} />
    </div>
  );
}

function CitationList({ citations, id }: { citations: Citation[]; id: string }) {
  const [first, ...rest] = citations;
  const remembered = useRememberedOpen(`${id}:sources`);
  if (!first) return null;
  return (
    <div className="mt-1 grid gap-3 text-sm">
      <CitationItem citation={first} />
      {rest.length > 0 ? (
        <details {...remembered} className="more-sources rounded border border-ink/10 bg-paper px-3 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-navy">
            More sources ({rest.length})
          </summary>
          <ul className="mb-2 mt-1 grid gap-3">
            {rest.map((citation) => (
              <li key={`${citation.location}-${citation.quote.slice(0, 40)}`}>
                <CitationItem citation={citation} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** A native disclosure, closed by default. The results page opens it for printing. */
function FindingDetails({ id, titleId, children }: { id: string; titleId: string; children: ReactNode }) {
  const remembered = useRememberedOpen(`${id}:details`);
  return (
    <details {...remembered} className="flag-details mt-2 border-t border-ink/10">
      {/* Every card has a Details toggle, so each one is described by its own card title. */}
      <summary aria-describedby={titleId} className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">
        Details
      </summary>
      <div className="grid gap-4 pb-1 pt-2">{children}</div>
    </details>
  );
}

const severityStyles = {
  "likely-denial": { edge: "border-l-clay", text: "text-clay" },
  "worth-checking": { edge: "border-l-gold", text: "text-[#6b4a12]" },
  info: { edge: "border-l-pine", text: "text-pine" },
} as const;

const LEADS = {
  "likely-denial": "What to change:",
  "worth-checking": "What to look at:",
  info: "",
} as const;

interface FlagCardProps {
  flag: Flag;
  /** The one-line problem, possibly with personal details hidden. */
  problem: string;
  /** What to change, possibly with personal details hidden. */
  change: string;
  hidden: boolean;
  /** Where the question for this finding is. When set, a "Go to this question" link is shown. */
  question?: { href: string; go: () => void };
  /** 4 when the card sits under a group heading. */
  headingLevel?: 3 | 4;
}

export function FlagCard({ flag, problem, change, hidden, question, headingLevel = 3 }: FlagCardProps) {
  const style = severityStyles[flag.severity];
  const Title = headingLevel === 4 ? "h4" : "h3";
  const titleId = useId();
  return (
    <li
      id={`flag-${flag.id}`}
      className={cn(
        "flag-card rounded-lg border-l-4 bg-white px-4 py-3 shadow-card sm:p-5",
        style.edge,
        hidden && "screen-filter-hidden",
      )}
    >
      <p className={cn("text-xs font-bold uppercase tracking-wide", style.text)}>
        {severityLabel(flag.severity)} · {flag.formSection}
        {flag.severity === "worth-checking" ? (
          <span className="ml-2 rounded border border-current px-1.5 py-0.5 text-[0.7rem] normal-case tracking-normal">
            Not an error
          </span>
        ) : null}
      </p>
      <Title id={titleId} className="mt-1 text-lg font-semibold leading-snug text-navy sm:text-xl">
        {flag.title}
      </Title>
      <p className="mt-2 leading-relaxed">
        {LEADS[flag.severity] ? <strong className="font-semibold text-navy">{LEADS[flag.severity]} </strong> : null}
        {withoutTruthNote(change)}
      </p>
      {question ? (
        <div className="mt-3">
          <a
            href={question.href}
            aria-describedby={titleId}
            onClick={(event) => {
              event.preventDefault();
              question.go();
            }}
            className="inline-flex min-h-11 items-center font-semibold text-pine underline"
          >
            Go to this question
          </a>
        </div>
      ) : null}
      <FindingDetails id={flag.id} titleId={titleId}>
        <div>
          <h4 className={label}>What we found</h4>
          <p className="mt-1 text-sm leading-relaxed">{problem}</p>
        </div>
        <div>
          <h4 className={label}>The Indiana rule in plain words</h4>
          <p className="mt-1 text-sm leading-relaxed">{flag.indianaRule}</p>
        </div>
        <div>
          <h4 className={label}>A question to ask yourself</h4>
          <p className="mt-1 text-sm leading-relaxed">{flag.question}</p>
        </div>
        <div>
          <h4 className={label}>Source</h4>
          <CitationList citations={flag.citations} id={flag.id} />
        </div>
      </FindingDetails>
    </li>
  );
}

