import { AI_SOURCE_LINKS, AI_SUMMARY_LIMIT, LEGAL_INFO_NOTE, aiFixLine, aiRuleCitation, plainSentence } from "../clarity/findings";
import type { ClaritySuggestion } from "../clarity/review";

function IssueDetails({ finding }: { finding: ClaritySuggestion }) {
  const citation = aiRuleCitation(finding.category);
  const source = AI_SOURCE_LINKS[finding.source];
  return (
    <details className="review-details mt-2 border-t border-ink/10">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">Show details</summary>
      <div className="grid gap-2 pb-1 pt-2 text-sm leading-relaxed">
        <p>
          <span className="font-semibold text-navy">Why this was flagged: </span>
          {finding.why} Source: {citation.label}, {citation.location}.
        </p>
        {source ? (
          <p>
            <a className="font-semibold text-pine underline" href={source.url} target="_blank" rel="noopener noreferrer">
              {source.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
        <p>
          <span className="font-semibold text-navy">A question to ask yourself: </span>
          {finding.questionToAskYourself}
        </p>
      </div>
    </details>
  );
}

function IssueSummary({ finding }: { finding: ClaritySuggestion }) {
  const where = finding.incident > 0 ? `Incident ${finding.incident}. ` : "";
  return (
    <li className="rounded-lg border border-ink/10 bg-white px-4 py-3">
      <p className="leading-relaxed">
        {where}
        {plainSentence(finding.issue)}
      </p>
      <p className="mt-1 leading-relaxed">
        <span className="font-semibold text-navy">How to fix: </span>
        {aiFixLine(finding.category)}
      </p>
      <IssueDetails finding={finding} />
    </li>
  );
}

export function AiSummary({
  suggestions,
  duplicates,
  disclaimer,
}: {
  suggestions: readonly ClaritySuggestion[];
  duplicates: number;
  disclaimer: string;
}) {
  const top = suggestions.slice(0, AI_SUMMARY_LIMIT);
  const rest = suggestions.slice(AI_SUMMARY_LIMIT);
  if (suggestions.length === 0) {
    return (
      <div className="grid gap-2">
        <p>{LEGAL_INFO_NOTE}</p>
        <p>No AI suggestions beyond the rule checks.</p>
        <p className="text-sm leading-relaxed text-[#3d4551]">{disclaimer}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <p>{LEGAL_INFO_NOTE}</p>
      <p className="text-sm leading-relaxed text-[#3d4551]">
        {top.length === suggestions.length
          ? `${suggestions.length} ${suggestions.length === 1 ? "issue" : "issues"} to look at.`
          : `Top ${top.length} of ${suggestions.length} issues. The rest are under Show details.`}
        {duplicates > 0
          ? ` ${duplicates} ${duplicates === 1 ? "repeat was" : "repeats were"} left out because a rule check already covers ${duplicates === 1 ? "it" : "them"}.`
          : ""}
      </p>
      <ol className="grid gap-3">
        {top.map((finding, index) => (
          <IssueSummary key={`${finding.incident}-${finding.category}-${index}`} finding={finding} />
        ))}
      </ol>
      <details className="review-details rounded-lg border border-ink/10 bg-white px-4 py-1">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">Show details</summary>
        <div className="grid gap-4 pb-3 pt-2">
          <ol className="grid gap-4">
            {suggestions.map((finding, index) => (
              <li key={`full-${finding.incident}-${finding.category}-${index}`} className="text-sm leading-relaxed">
                <p className="font-semibold text-navy">
                  {finding.incident > 0 ? `Incident ${finding.incident}. ` : ""}
                  {finding.issue}
                </p>
                <p className="mt-1">{finding.why}</p>
                <p className="mt-1">
                  Source: {aiRuleCitation(finding.category).label}, {aiRuleCitation(finding.category).location}.
                </p>
                <p className="mt-1">How to fix: {aiFixLine(finding.category)}</p>
              </li>
            ))}
          </ol>
          {rest.length > 0 ? <p className="text-sm">{rest.length} more {rest.length === 1 ? "issue is" : "issues are"} in the list above.</p> : null}
          <p className="text-sm leading-relaxed text-[#3d4551]">{disclaimer}</p>
        </div>
      </details>
    </div>
  );
}
