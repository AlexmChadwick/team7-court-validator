import { H } from "../components/heading-level";
import { GLOSSARY } from "../domain/glossary";
import { SourceQuote } from "../components/SourceQuote";
import { usePageTitle } from "../lib/a11y";

export function GlossaryPage({ embedded = false }: { embedded?: boolean }) {
  usePageTitle("Word list", !embedded);
  return (
    <article className="grid max-w-3xl gap-5">
      <header>
        <H className="text-3xl font-semibold text-navy">Words on the form</H>
        <p className="mt-3 leading-relaxed">
          These are plain-language meanings for the words on the form. Each one quotes the court
          form, the instructions, or the protection-order deskbook. They are not legal advice.
        </p>
      </header>
      {GLOSSARY.map((term) => (
        <section key={term.id} id={term.id} className="rounded-lg bg-white p-5 shadow-card">
          <H levelOffset={1} className="text-xl font-semibold text-navy">{term.term}</H>
          <p className="mt-2 leading-relaxed">{term.plain}</p>
          <H levelOffset={2} className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#3d3832]">Source</H>
          <cite className="mt-1 block text-sm font-semibold not-italic">
            {term.citation.document}, {term.citation.location}
          </cite>
          <SourceQuote className="mt-1 block text-sm leading-relaxed text-[#3d3832]" quote={term.citation.quote} />
          {term.also ? (
            <>
              <cite className="mt-3 block text-sm font-semibold not-italic">
                {term.also.document}, {term.also.location}
              </cite>
              <SourceQuote
                className="mt-1 block text-sm leading-relaxed text-[#3d3832]"
                quote={term.also.quote}
              />
            </>
          ) : null}
        </section>
      ))}
    </article>
  );
}
