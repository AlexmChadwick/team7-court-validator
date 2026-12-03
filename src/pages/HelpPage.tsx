import { RESOURCES } from "../content/resources";
import { H } from "../components/heading-level";
import { usePageTitle } from "../lib/a11y";
import { Button } from "../components/ui/button";
import { PhoneText } from "../components/PhoneText";
import { usePetition } from "../state/store";

export function HelpPage({ embedded = false }: { embedded?: boolean }) {
  usePageTitle("Get help", !embedded);
  const { quickExit } = usePetition();
  return (
    <article className="grid max-w-3xl gap-6">
      <header>
        <H className="text-3xl font-semibold text-navy">Get help from a person</H>
        <p className="mt-3 leading-relaxed">
          This website cannot tell you what to write or turn in, and it cannot keep you safe. If you are not
          sure, talk with an advocate. The deskbook says that is the better practice, and that
          those conversations are confidential. The clerk, the court, and court staff cannot give
          legal advice.
        </p>
      </header>
      <div className="no-print">
        <Button variant="exit" onClick={quickExit}>
          Quick exit
        </Button>
        <p className="mt-2 text-sm text-[#3d3832]">
          Quick exit leaves this page right away and clears your answers in this tab. It
          opens the National Weather Service site. Press Esc to leave quickly.
        </p>
      </div>
      <ul className="grid gap-4">
        {RESOURCES.map((resource) => (
          <li key={resource.name} className="rounded-lg bg-white p-5 shadow-card">
            <H levelOffset={1} className="text-xl font-semibold text-navy">{resource.name}</H>
            <p className="mt-2 leading-relaxed">
              <PhoneText text={resource.detail} />
            </p>
            {resource.href ? (
              <a className="mt-2 inline-block break-all py-2 font-semibold text-pine underline" href={resource.href}>
                {resource.href}
              </a>
            ) : null}
            <p className="mt-2 text-xs text-[#3d3832]">{resource.source}</p>
          </li>
        ))}
      </ul>
      <section className="rounded-lg bg-white p-5 shadow-card">
        <H levelOffset={1} className="text-xl font-semibold text-navy">What this page will not do</H>
        <p className="mt-2">
          It will not message an advocate for you, store your story, or tell you the outcome of a
          case. If a link and a phone number disagree, use the number printed on the current court
          form or the program’s own site.
        </p>
      </section>
    </article>
  );
}
