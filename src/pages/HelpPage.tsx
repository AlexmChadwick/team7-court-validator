import { RESOURCES } from "../content/resources";
import { H } from "../components/heading-level";
import { useFocusHeading, usePageTitle } from "../lib/a11y";
import { Button } from "../components/ui/button";
import { PhoneText } from "../components/PhoneText";
import { usePetition } from "../state/store";
import { Link, useLocation } from "react-router-dom";

export function HelpPage({ embedded = false }: { embedded?: boolean }) {
  usePageTitle("Get help", !embedded);
  const { quickExit } = usePetition();
  const helpState = useLocation().state as { from?: string; returnState?: unknown } | null;
  const from = helpState?.from;
  const heading = useFocusHeading("help", !embedded, !embedded);
  const back = from === "/check" || from?.startsWith("/check?") ? "Back to your petition" : from?.startsWith("/results") ? "Back to your results" : null;
  return (
    <article id="get-help" className="grid max-w-3xl gap-6">
      <header>
        {back && from && !embedded ? (
          <p className="no-print mb-3">
            <Link to={from} replace state={helpState?.returnState ?? undefined} className="inline-flex min-h-11 items-center font-semibold text-pine underline">
              {back}
            </Link>
          </p>
        ) : null}
        <H ref={heading} tabIndex={embedded ? undefined : -1} className="text-3xl font-semibold text-navy">Get help from a person</H>
        <p className="mt-3 leading-relaxed">
          This website cannot tell you what to write, and it cannot keep you safe. If you are not sure, talk with an
          advocate. The deskbook says those conversations are confidential. Court staff cannot give legal advice.
        </p>
      </header>
      <div className="no-print">
        <Button variant="exit" onClick={quickExit}>
          Quick exit
        </Button>
        <p className="mt-2 text-sm text-[#3d3832]">
          Leaves right away, clears your answers, and opens a weather site. You can also press Esc.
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
    </article>
  );
}
