import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRUTH_NOTE } from "../../domain/catalog";
import { danaPetition } from "../../domain/samples";
import { emptyExtras } from "../../form/answers";
import { PetitionProvider } from "../../state/store";
import { ChooseFileScreen, UploadResultsScreen, kindOf, wordsFor } from "./screens";
import { UploadFlow } from "./UploadFlow";

function html(element: ReactElement, path = "/upload", petition = danaPetition): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <PetitionProvider initial={{ petition, extras: emptyExtras() }}>{element}</PetitionProvider>
    </MemoryRouter>,
  );
}

/** The flow's own routes are relative, as App.tsx mounts it at upload/*. */
const flow = (
  <Routes>
    <Route path="upload/*" element={<UploadFlow />} />
  </Routes>
);

describe("choosing a file", () => {
  const markup = html(flow);

  it("asks one question and takes the file kinds the reader can read", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(markup).toContain('accept="application/pdf,.pdf,image/png,image/jpeg,.jpg,.jpeg"');
    expect(markup).not.toMatch(/HEIC/i);
  });

  it("offers the camera on a phone", () => {
    expect(markup).toContain('capture="environment"');
  });

  it("says what leaves the browser", () => {
    expect(markup).toContain("checked by AI");
  });

  it("renders on its own too", () => {
    expect(() => html(<ChooseFileScreen />)).toThrow(/inside UploadFlow/);
  });
});

describe("a screen that needs a file", () => {
  it("goes back to choosing one after a reload, instead of showing nothing", () => {
    expect(html(flow, "/upload/confirm")).not.toContain("to check");
  });
});

describe("results", () => {
  const markup = html(<UploadResultsScreen />, "/upload/results");

  it("say what to change on the person's own form", () => {
    expect(markup).toContain("To fix it:");
    expect(markup).toContain("to look at in your petition");
  });

  it("remind about the truth once, not under every check", () => {
    expect(markup.split(TRUTH_NOTE).length - 1).toBe(1);
  });

  it("offer to fix the answers here, print for an advocate, or check another file", () => {
    expect(markup).toContain("Fix them here");
    expect(markup).toContain('href="/results"');
    expect(markup).toContain('href="/upload"');
  });
});

describe("read answers", () => {
  it("are asked with the right kind of control", () => {
    expect(kindOf("GroundDomestic").kind).toBe("box");
    expect(kindOf("RelSpouse").kind).toBe("box");
    expect(kindOf("RelationshipDetail").kind).toBe("text");
    expect(kindOf("Knowledge").kind).toBe("choice");
    expect(kindOf("Inc2Presence").kind).toBe("choice");
    expect(kindOf("Inc2What").kind).toBe("long");
    expect(kindOf("RespondentName").kind).toBe("text");
  });

  it("are named in the person's words", () => {
    expect(wordsFor({ name: "Inc2Date", label: "Date of Incident 2" })).toBe("the date for incident 2");
    expect(wordsFor({ name: "RespondentName", label: "Respondent (Person to be Restrained)" })).toBe("their name");
    expect(wordsFor({ name: "ReliefRent", label: "Request rent" })).toBe("Request rent");
  });
});

describe("sample files", () => {
  it("links one sample petition with made-up details, for people who want to try it first", () => {
    const markup = html(flow);
    expect(markup.match(/\/samples\/[^"]+/g)).toEqual(["/samples/sample-petition-casey.pdf"]);
  });

  it("ships only the two fictional tester files in public/", () => {
    const pdfs = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? pdfs(join(dir, entry.name)) : entry.name.endsWith(".pdf") ? [join(dir, entry.name)] : [],
      );
    expect(existsSync("public/samples")).toBe(true);
    expect(pdfs("public").sort()).toEqual([
      join("public", "samples", "sample-petition-casey.pdf"),
      join("public", "samples", "wrong-document-garden-flyer.pdf"),
    ]);
  });
});
