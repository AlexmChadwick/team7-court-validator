import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { RESOURCES } from "../../content/resources";
import { usePageTitle } from "../../lib/a11y";
import { PATHS } from "../paths";
import { ChevronIcon, ExternalIcon } from "../ui/icons";
import { ReadingLayout } from "../ui/Layouts";

// US phone numbers like 1-800-332-7385 or (317) 232-4747.
const PHONE = /(1-\d{3}-\d{3}-\d{4}|\(\d{3}\) \d{3}-\d{4})/g;

/** Plain text where each phone number is a tap-to-call link. */
function WithPhoneLinks({ text }: { text: string }) {
  return text.split(PHONE).map((part, index) =>
    index % 2 === 1 ? (
      <a key={index} href={`tel:${part.replace(/[^0-9+]/g, "")}`} className="font-bold">
        {part}
      </a>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** Where the person came from, so they can go straight back. Set by the header's Get help link. */
function useCameFrom(): { to: string; state: unknown; label: string } | null {
  const state = useLocation().state as { from?: string; returnState?: unknown } | null;
  const from = state?.from;
  if (!from || from.startsWith(PATHS.help)) return null;
  const label =
    from === "/check" || from.startsWith("/check?")
      ? "Back to your petition"
      : from.startsWith("/results")
        ? "Back to your results"
        : "Back";
  return { to: from, state: state?.returnState ?? undefined, label };
}

export function Help() {
  usePageTitle("Get help");
  const back = useCameFrom();
  return (
    <ReadingLayout
      top={
        back ? (
          <Link replace to={back.to} state={back.state} className="inline-flex min-h-12 items-center gap-2 font-bold no-underline">
            <ChevronIcon size={20} className="rotate-180" />
            {back.label}
          </Link>
        ) : null
      }
      title="Get help from a person"
      lead="This site can’t tell you what to write, and it can’t keep you safe. An advocate can talk it through with you, and the deskbook says those conversations are confidential. Court staff can’t give legal advice."
    >
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {RESOURCES.map((resource) => (
          <li key={resource.name} className="flex flex-col gap-2 rounded-sheet bg-surface-low px-7 py-6">
            <h2 className="m-0 text-body font-bold">{resource.name}</h2>
            <p className="m-0 text-body">
              <WithPhoneLinks text={resource.detail} />
            </p>
            {resource.href ? (
              <a href={resource.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 self-start break-all font-bold">
                {resource.href.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                <ExternalIcon size={16} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
            <p className="m-0 text-caption text-surface-on-variant">{resource.source}</p>
          </li>
        ))}
      </ul>
      <p className="m-0 text-body">
        Looking for a court, legal aid office or advocacy group near you?{" "}
        <Link replace to={PATHS.map} className="font-bold">
          See them on a map
        </Link>
      </p>
    </ReadingLayout>
  );
}
