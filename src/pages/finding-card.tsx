import { useId, type ReactNode } from "react";
import { TRUTH_NOTE } from "../domain/catalog";
import { severityLabel } from "../domain/labels";
import type { Citation, Flag } from "../domain/types";
import { SourceQuote } from "../components/SourceQuote";
import { cn } from "../lib/cn";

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

function CitationList({ citations }: { citations: Citation[] }) {
  const [first, ...rest] = citations;
  if (!first) return null;
  return (
    <div className="mt-1 grid gap-3 text-sm">
      <CitationItem citation={first} />
      {rest.length > 0 ? (
        <details className="more-sources rounded border border-ink/10 bg-paper px-3 py-1">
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
function FindingDetails({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <details className="flag-details mt-2 border-t border-ink/10">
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

interface FlagCardProps {
  flag: Flag;
  /** The one-line problem, possibly with personal details hidden. */
  problem: string;
  /** What to change, possibly with personal details hidden. */
  change: string;
  hidden: boolean;
  /** Where the question for this finding is. When set, a "Go to this question" link is shown. */
  question?: { href: string; go: () => void };
}

export function FlagCard({ flag, problem, change, hidden, question }: FlagCardProps) {
  const style = severityStyles[flag.severity];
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
      </p>
      <h3 id={titleId} className="mt-1 text-lg font-semibold leading-snug text-navy sm:text-xl">
        {flag.title}
      </h3>
      <p className="mt-2 leading-relaxed">
        <strong className="font-semibold text-navy">What to change: </strong>
        {withoutTruthNote(change)}
      </p>
      {question ? (
        <div className="mt-3">
          <a
            href={question.href}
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
      <FindingDetails titleId={titleId}>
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
          <CitationList citations={flag.citations} />
        </div>
      </FindingDetails>
    </li>
  );
}

interface AiCardProps {
  eyebrow: string;
  issue: string;
  why: string;
  question: string;
  source: { label: string; url: string } | null;
  hidden: boolean;
}

export function AiCard({ eyebrow, issue, why, question, source, hidden }: AiCardProps) {
  const titleId = useId();
  return (
    <li
      className={cn(
        "flag-card rounded-lg border border-dashed border-ink/30 border-l-4 border-l-navy bg-white p-5",
        hidden && "screen-filter-hidden",
      )}
    >
      <p className="text-xs font-bold uppercase tracking-wide text-navy">{eyebrow}</p>
      <h3 id={titleId} className="mt-1 text-xl font-semibold text-navy">
        {issue}
      </h3>
      <p className="mt-2 leading-relaxed">{why}</p>
      <p className="mt-3 text-sm text-[#3d4551]">
        {source ? (
          <>
            Based on:{" "}
            <a className="underline" href={source.url} target="_blank" rel="noopener noreferrer">
              {source.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .{" "}
          </>
        ) : null}
        An AI wrote this from the redacted text. It can be wrong, and it is not legal advice.
      </p>
      <FindingDetails titleId={titleId}>
        <div>
          <h4 className={label}>A question to ask yourself</h4>
          <p className="mt-1 text-sm leading-relaxed">{question}</p>
        </div>
      </FindingDetails>
    </li>
  );
}
