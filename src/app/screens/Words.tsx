import type { Citation } from "../../domain/types";
import { GLOSSARY } from "../../domain/glossary";
import { usePageTitle } from "../../lib/a11y";
import { ReadingLayout } from "../ui/Layouts";

function Source({ citation }: { citation: Citation }) {
  return (
    <figure className="m-0 flex flex-col gap-1.5">
      <blockquote className="m-0 border-l-4 border-line-soft pl-4 text-small text-surface-on-variant">{citation.quote}</blockquote>
      <figcaption className="pl-5 text-caption font-bold text-surface-on-variant">
        {citation.document}, {citation.location}
      </figcaption>
    </figure>
  );
}

export function Words() {
  usePageTitle("Words on the form");
  return (
    <ReadingLayout
      title="What the form’s words mean"
      lead="Plain meanings for the legal words on the petition. Each one quotes the court’s form, its instructions or the protection order deskbook."
    >
      <dl className="m-0 flex flex-col gap-4">
        {GLOSSARY.map((term) => (
          <div key={term.id} id={term.id} className="flex scroll-mt-32 flex-col gap-3 rounded-sheet bg-surface-low px-7 py-6">
            <dt className="text-title">{term.term}</dt>
            <dd className="m-0 flex flex-col gap-4">
              <p className="m-0 text-body">{term.plain}</p>
              <Source citation={term.citation} />
              {term.also ? <Source citation={term.also} /> : null}
            </dd>
          </div>
        ))}
      </dl>
    </ReadingLayout>
  );
}
