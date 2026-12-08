import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { C, DESK, IC926, PO0100, PO0102, PO0104, TUTORIAL } from "../../domain/citations";
import { SourceList } from "./SourceList";

it("renders only the court documents and URLs in the citations", () => {
  const html = renderToStaticMarkup(<SourceList />);
  const documents = [PO0100, PO0102, PO0104, DESK, TUTORIAL, IC926];
  const entries = [...html.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]);
  expect(entries).toHaveLength(documents.length);
  for (const [index, entry] of entries.entries()) {
    const [title, details] = documents[index].slice(0, -1).split(" (");
    const text = entry.replace(/<\/div><div[^>]*>/g, " | ").replace(/<[^>]*>/g, "").replaceAll("&amp;", "&");
    expect(text).toBe([
      title.replace("Indiana Code", "Ind. Code"),
      index === 4 ? undefined : details,
    ].filter(Boolean).join(" | "));
    const urls = [...entry.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    const urlsFrom = index < 3 ? C.formsSite.quote : index === 4 ? TUTORIAL : "";
    expect(urls).toEqual(urlsFrom.match(/https:\/\/[^\s)]+/g)?.map((url) => url.replace(/\.$/, "")) ?? []);
  }
});
