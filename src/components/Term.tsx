import { useId, useState } from "react";
import { getTerm } from "../domain/glossary";
import { SourceQuote } from "./SourceQuote";

export function Term({ id, children }: { id: string; children: string }) {
  const term = getTerm(id);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (!term) return <span>{children}</span>;
  return (
    <span className="inline">
      <button
        type="button"
        className="rounded-sm font-semibold text-pine underline decoration-dotted underline-offset-4"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {children}
        <span className="sr-only">{open ? ", hide definition" : ", show definition"}</span>
      </button>
      {open ? (
        <span id={panelId} role="note" className="my-2 block rounded-xl border border-ink/10 bg-wheat/60 p-3 text-sm not-italic text-ink">
          <strong className="mb-1 block font-serif text-base">{term.term}</strong>
          <span className="block leading-relaxed">{term.plain}</span>
          <cite className="mt-2 block text-xs not-italic text-[#3d3832]">
            {term.citation.document}, {term.citation.location}
          </cite>
          <SourceQuote className="mt-1 block text-xs leading-relaxed text-[#3d3832]" quote={term.citation.quote} />
        </span>
      ) : null}
    </span>
  );
}
