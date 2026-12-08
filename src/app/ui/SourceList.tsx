import { FOOTER_SOURCES } from "../../content/sources";

export function SourceList() {
  return (
    <ul className="m-0 grid max-w-3xl list-none gap-3 p-0">
      {FOOTER_SOURCES.map(({ citation, title, details, url }) => (
        <li key={citation}>
          <div className="font-bold">{url ? <a href={url}>{title}</a> : title}</div>
          {details ? <div className="text-small text-surface-on-variant">{details}</div> : null}
        </li>
      ))}
    </ul>
  );
}
