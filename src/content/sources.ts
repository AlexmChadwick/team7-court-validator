import { C, DESK, IC926, PO0100, PO0102, PO0104, TUTORIAL } from "../domain/citations";

function citedUrl(text: string): string {
  const url = text.match(/https:\/\/[^\s)]+/)?.[0];
  if (!url) throw new Error("Expected a URL in the source citation.");
  return url.replace(/\.$/, "");
}

export const formsUrl = citedUrl(C.formsSite.quote);

interface FooterSource {
  citation: string;
  title: string;
  details?: string;
  url?: string;
}

function source(citation: string, url?: string): FooterSource {
  const [title, details] = citation.slice(0, -1).split(" (");
  return { citation, title, details, url };
}

export const FOOTER_SOURCES: readonly FooterSource[] = [
  source(PO0100, formsUrl),
  source(PO0102, formsUrl),
  source(PO0104, formsUrl),
  source(DESK),
  {
    citation: TUTORIAL,
    title: TUTORIAL.split(" (")[0],
    url: citedUrl(TUTORIAL),
  },
  {
    ...source(IC926),
    title: IC926.split(" (")[0].replace("Indiana Code", "Ind. Code"),
  },
];
