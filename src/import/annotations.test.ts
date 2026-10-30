import { readFileSync } from "node:fs";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { annotationText } from "./pdf-read";
import { parseLooseAnchors } from "./fields";
import { readPdf } from "./pdf-read";

const BLANK = "test/fixtures/po0100/po0100-blank.pdf";

describe("text typed in Acrobat", () => {
  it("turns FreeText annotations and filled widgets into positioned text", () => {
    const items = annotationText([
      { subtype: "FreeText", rect: [100, 500, 300, 514], contentsObj: { str: "Monroe Circuit" } },
      { subtype: "FreeText", rect: [100, 400, 300, 430], textContent: ["line one", "line two"] },
      { subtype: "Widget", fieldType: "Tx", rect: [50, 300, 200, 314], fieldValue: "Jordan Example" },
      { subtype: "Widget", fieldType: "Btn", checkBox: true, rect: [40, 200, 50, 210], fieldValue: "Yes" },
      { subtype: "Widget", fieldType: "Btn", checkBox: true, rect: [40, 180, 50, 190], fieldValue: "Off" },
      { subtype: "Link", rect: [0, 0, 10, 10] },
    ]);
    expect(items.map((item) => item.str)).toEqual(["Monroe Circuit", "line one", "line two", "Jordan Example", "X"]);
    const [, first, second] = items;
    expect((first?.transform[5] ?? 0) > (second?.transform[5] ?? 0)).toBe(true);
  });

  it("reads FreeText typed onto the official blank form", async () => {
    const bytes = readFileSync(BLANK);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const source = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
    const doc = await PDFDocument.load(bytes);
    const targets: { label: RegExp; text: string; dx: number }[] = [
      { label: /^DATE:/, text: "10/30/2026", dx: 40 },
      { label: /motor vehicle described as:/, text: "2015 blue sedan", dx: 260 },
    ];
    const found: string[] = [];
    for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
      const page = await source.getPage(pageNumber);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!("str" in item)) continue;
        for (const target of targets) {
          if (!target.label.test(item.str) || found.includes(target.text)) continue;
          const x = (item.transform[4] ?? 0) + target.dx;
          const y = item.transform[5] ?? 0;
          const annotation = doc.context.obj({
            Type: "Annot",
            Subtype: "FreeText",
            Rect: [x, y - 1, x + 150, y + 11],
            Contents: PDFString.of(target.text),
            DA: PDFString.of("/Helv 10 Tf 0 g"),
          });
          const ref = doc.context.register(annotation);
          const pdfPage = doc.getPage(pageNumber - 1);
          const existing = pdfPage.node.Annots();
          if (existing) existing.push(ref);
          else pdfPage.node.set(PDFName.of("Annots"), doc.context.obj([ref]));
          found.push(target.text);
        }
      }
    }
    await source.cleanup();
    expect([...found].sort()).toEqual(["10/30/2026", "2015 blue sedan"]);
    const read = await readPdf(new Uint8Array(await doc.save()));
    expect(read.plainText).toContain("10/30/2026");
    const record = parseLooseAnchors(read.plainText);
    expect(record.values.SignDate).toContain("10/30/2026");
    expect(record.values.DetailVehicle).toBe("2015 blue sedan");
    expect(record.values.DetailPersonalItems).toBe("");
  }, 60000);
});

describe("form details on an upload", () => {
  const sample = [
    "STATE OF INDIANA ) IN THE MONROE CIRCUIT COURT",
    "COUNTY OF MONROE )",
    "___ Order the Respondent to give me the possession and use of the following:",
    "X An automobile/other motor vehicle described as: ___________________",
    "__________________________________________________________;",
    "X Other necessary personal items, described as: my laptop and work badge",
    "___ Prohibit Respondent from removing, transferring, injuring, concealing,",
    "DATE: October 30, 2026 ___________________________________",
    "PETITIONER (Signature)",
    "Morgan Ellis",
    "___________________________________",
    "PETITIONER (Type or print name)",
  ].join("\n");

  it("reads the court, date, printed name, and relief lines", () => {
    const record = parseLooseAnchors(sample);
    expect(record.values.CourtName).toBe("MONROE CIRCUIT");
    expect(record.values.SignDate).toBe("October 30, 2026");
    expect(record.values.SignName).toBe("Morgan Ellis");
    expect(record.values.DetailVehicle).toBe("");
    expect(record.values.DetailPersonalItems).toBe("my laptop and work badge");
  });

  it("treats underscores as blank and stops at the next form line", () => {
    const record = parseLooseAnchors(
      sample
        .replace("IN THE MONROE CIRCUIT COURT", "IN THE ______________ COURT_____")
        .replace("DATE: October 30, 2026", "DATE: ______________")
        .replace("Morgan Ellis\n", ""),
    );
    expect(record.values.CourtName).toBe("");
    expect(record.values.SignDate).toBe("");
    expect(record.values.SignName).toBe("");
    expect(record.present.has("CourtName")).toBe(true);
  });

  it("leaves a detail unread when its anchor is missing", () => {
    const record = parseLooseAnchors("STATE OF INDIANA ) IN THE LAKE SUPERIOR COURT\n");
    expect(record.present.has("SignDate")).toBe(false);
    expect(record.present.has("DetailVehicle")).toBe(false);
  });
});
