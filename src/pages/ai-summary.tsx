import { AI_SOURCE_LINKS, AI_SUMMARY_LIMIT, LEGAL_INFO_NOTE, aiFixLine, aiRuleCitation, plainSentence } from "../clarity/findings";
import type { ClaritySuggestion } from "../clarity/review";
import { AI_SUGGESTION_LABEL } from "../domain/labels";
import { useRememberedOpen } from "./open-state";

/** Marks an AI item as its own kind. Never carries the rule-check tags ("Not an error", the yellow lead). */
function AiTags({ finding }: { finding: ClaritySuggestion }) {
  return (
    <p className="mb-1 flex flex-wrap gap-2 text-xs font-bold text-navy">
      <span className="rounded border border-navy px-1.5 py-0.5">{AI_SUGGESTION_LABEL}</span>
      {finding.severity === "likely-issue" ? <span className="rounded border border-navy px-1.5 py-0.5">Likely gap</span> : null}
    </p>
  );
}

/** Small string hash (FNV-1a), enough to tell two different suggestions apart. */
function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** Includes the suggestion text, so a re-run that puts different text at the same position starts closed. */
export function aiDetailsKey(finding: ClaritySuggestion, index: number): string {
  return `ai:${finding.incident}:${finding.category}:${index}:${textHash(JSON.stringify(finding))}`;
}

function IssueDetails({ finding, index }: { finding: ClaritySuggestion; index: number }) {
  const citation = aiRuleCitation(finding.category);
  const source = AI_SOURCE_LINKS[finding.source];
  const remembered = useRememberedOpen(aiDetailsKey(finding, index));
  return (
    <details {...remembered} className="review-details mt-2 border-t border-ink/10">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">
        Show details for issue {index + 1}
      </summary>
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

function IssueSummary({ finding, index }: { finding: ClaritySuggestion; index: number }) {
  const where = finding.incident > 0 ? `Incident ${finding.incident}. ` : "";
  return (
    <li className="rounded-lg border border-ink/10 bg-white px-4 py-3">
      <AiTags finding={finding} />
      <p className="leading-relaxed">
        {where}
        {plainSentence(finding.issue)}
      </p>
      <p className="mt-1 leading-relaxed">
        <span className="font-semibold text-navy">How to fix: </span>
        {aiFixLine(finding.category)}
      </p>
      <IssueDetails finding={finding} index={index} />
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
  const remainingOpen = useRememberedOpen("ai:remaining");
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
          : `Top ${top.length} of ${suggestions.length} issues. The rest are under Show the remaining issues.`}
        {duplicates > 0
          ? ` ${duplicates} ${duplicates === 1 ? "repeat was" : "repeats were"} left out because a rule check already covers ${duplicates === 1 ? "it" : "them"}.`
          : ""}
      </p>
      <ol className="grid gap-3">
        {top.map((finding, index) => (
          <IssueSummary key={`${finding.incident}-${finding.category}-${index}`} finding={finding} index={index} />
        ))}
      </ol>
      {rest.length > 0 ? (
        <details {...remainingOpen} className="review-details rounded-lg border border-ink/10 bg-white px-4 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-pine">
            Show the remaining issues
          </summary>
          <div className="grid gap-4 pb-3 pt-2">
            <ol className="grid gap-4">
              {rest.map((finding, index) => (
                <li key={`rest-${finding.incident}-${finding.category}-${index}`} className="text-sm leading-relaxed">
                  <AiTags finding={finding} />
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
            <p className="text-sm leading-relaxed text-[#3d4551]">{disclaimer}</p>
          </div>
        </details>
      ) : (
        <p className="text-sm leading-relaxed text-[#3d4551]">{disclaimer}</p>
      )}
    </div>
  );
}
