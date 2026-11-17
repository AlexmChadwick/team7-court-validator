import type { PDFCheckBox, PDFFont, PDFOperator, PDFPage, PDFWidgetAnnotation } from "pdf-lib";
import type { FormAnswers } from "./answers";
import { fieldInfo } from "./po0100-catalog";
import { measureHelveticaWidth } from "./po0100-metrics";
import { PO0100_LAYOUT, type LayoutField } from "./po0100-layout";
import { TEXT_GROUPS, formValues, ownPages, type AttachmentSection, type ContinuedLabel } from "./po0100-values";

/** Sizes tried for typed text, largest first. Below the last one, non-attachment fields clip and attachable fields continue. */
export const FONT_SIZES = [10, 9, 8, 7, 6] as const;
const PADDING = 2;
export const CONTINUED_NOTE = "(continued on attached page)";

/**
 * Fields that must NEVER be sent to an attachment page.
 * They shrink font down to 6pt and must not draw any note or exceed the field width.
 */
export const NON_ATTACHMENT_FIELDS: ReadonlySet<string> = new Set([
  "CourtName",
  "CourtNumber",
  "CourtDivision",
  "CourtRoom",
  "County",
  "CaseNumber",
  "PetitionerName",
  "RespondentName",
  "RespondentAge",
  "SignName",
  "Inc1Date",
  "Inc1Time",
  "Inc2Date",
  "Inc2Time",
  "Inc3Date",
  "Inc3Time",
  "OffenseConvictionDate",
  "OffenseCauseNumber",
  "OffenseCourt",
  "OffenseState",
  "ReimburseMedicalAmount",
  "ReimburseCounselingAmount",
  "ReimburseShelterAmount",
  "ReimburseRepairAmount",
  "OtherCostsAmount",
  "PagesAttached",
]);

/** Where each "Continued on Attachment" line is on the form, when it has one. */
const CONTINUED_FIELD: Partial<Record<ContinuedLabel, string>> = {
  "4a": "CasesAttachment4a",
  "8a": "IncidentsAttachment8a",
  "9(b)": "WeaponsAttachment9b",
};

export interface FillResult {
  bytes: Uint8Array;
  /** Pages this app added after page 8. */
  attachmentPages: number;
  /** Characters the PDF font cannot print. They were written as "?". */
  replaced: string[];
  /** Form lines whose text did not fit and went on an attachment page. */
  overflowed: string[];
}

type Measure = (text: string, size: number) => number;

/**
 * Splits text across lines of the given widths at one font size. Returns null when it does not fit.
 * A word longer than a line is broken inside the word.
 */
export function wrapLines(text: string, widths: readonly number[], size: number, measure: Measure): string[] | null {
  const queue = text.split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  while (queue.length > 0) {
    const width = widths[lines.length];
    if (width === undefined) return null;
    const word = queue[0] ?? "";
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate, size) <= width) {
      current = candidate;
      queue.shift();
    } else if (current) {
      lines.push(current);
      current = "";
    } else {
      let cut = word.length - 1;
      while (cut > 1 && measure(word.slice(0, cut), size) > width) cut -= 1;
      lines.push(word.slice(0, cut));
      queue[0] = word.slice(cut);
    }
  }
  if (current) {
    if (lines.length >= widths.length) return null;
    lines.push(current);
  }
  return lines;
}

export interface GroupLayout {
  lines: string[];
  size: number;
  overflow: boolean;
}

/** Picks the largest size that fits. If none fits, fills the lines at the smallest size and marks the overflow. */
export function layoutGroup(
  text: string,
  widths: readonly number[],
  measure: Measure,
  canAttach = true,
): GroupLayout {
  for (const size of FONT_SIZES) {
    const lines = wrapLines(text, widths, size, measure);
    if (lines) return { lines, size, overflow: false };
  }
  const size = FONT_SIZES[FONT_SIZES.length - 1];
  if (!canAttach) {
    const maxWidth = widths[0] ?? 0;
    let cut = text.length;
    while (cut > 0 && measure(text.slice(0, cut), size) > maxWidth) {
      cut -= 1;
    }
    return { lines: [text.slice(0, cut)], size, overflow: true };
  }

  const lastWidth = widths[widths.length - 1] ?? 0;
  let note = CONTINUED_NOTE;
  if (measure(note, size) > lastWidth) {
    note = "(continued)";
  }
  if (measure(note, size) > lastWidth) {
    note = "";
  }

  const words = text.split(" ").filter(Boolean);
  let keep = words.length - 1;
  const build = (count: number) => {
    const prefix = words.slice(0, count).join(" ");
    return note ? (prefix ? `${prefix} ${note}` : note) : prefix;
  };
  while (keep > 0 && !wrapLines(build(keep), widths, size, measure)) {
    keep -= 1;
  }
  let lines = wrapLines(build(keep).trim(), widths, size, measure);
  if (!lines) {
    if (note && measure(note, size) <= lastWidth) {
      lines = [note];
    } else {
      let cut = text.length;
      while (cut > 0 && measure(text.slice(0, cut), size) > lastWidth) {
        cut -= 1;
      }
      lines = [text.slice(0, cut)];
    }
  }
  return { lines, size, overflow: true };
}

/** Replaces characters the standard PDF font cannot print. */
export function printable(text: string, supported: ReadonlySet<number>, replaced: Set<string>): string {
  let out = "";
  for (const char of text.normalize("NFC")) {
    const code = char.codePointAt(0) ?? 0;
    if (supported.has(code)) {
      out += char;
      continue;
    }
    replaced.add(char);
    out += "?";
  }
  return out;
}

/** Drops raw blank lines (such as "____") from attachment section titles and headings. */
export function cleanAttachmentHeading(text: string): string {
  return text
    .replace(/\s*_{2,}\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,:;])/g, "$1")
    .replace(/:\s*$/, "")
    .trim();
}

function attachmentGroup(base: string): ContinuedLabel | null {
  if (/^Inc\d/.test(base)) return "8a";
  return null;
}

async function drawAttachments(
  doc: import("pdf-lib").PDFDocument,
  font: PDFFont,
  bold: PDFFont,
  sections: readonly AttachmentSection[],
  caption: string,
  clean: (text: string) => string,
): Promise<number> {
  if (sections.length === 0) return 0;
  const { rgb } = await import("pdf-lib");
  const left = 72;
  const right = 540;
  const size = 11;
  const lead = 15;
  const pages: PDFPage[] = [];
  let page = doc.addPage([612, 792]);
  pages.push(page);
  let y = 720;
  const newPage = () => {
    page = doc.addPage([612, 792]);
    pages.push(page);
    y = 720;
  };
  const write = (text: string, useBold = false) => {
    const face = useBold ? bold : font;
    const lines = wrapLines(clean(text), Array(400).fill(right - left), size, (value, at) => face.widthOfTextAtSize(value, at)) ?? [text];
    for (const line of lines) {
      if (y < 72) newPage();
      page.drawText(line, { x: left, y, size, font: face, color: rgb(0, 0, 0) });
      y -= lead;
    }
  };
  write("Attachment to Petition for an Order for Protection (PO-0100)", true);
  write(caption);
  y -= lead / 2;
  for (const section of sections) {
    if (y < 72 + lead * 3) newPage();
    write(cleanAttachmentHeading(section.title), true);
    for (const line of section.lines) write(line);
    y -= lead / 2;
  }
  pages.forEach((each, index) => {
    each.drawText(`Attachment page ${index + 1} of ${pages.length}`, { x: left, y: 40, size: 9, font, color: rgb(0, 0, 0) });
  });
  return pages.length;
}

/**
 * Fills a copy of the official PO-0100 with the answers, in the browser. The form's printed text is
 * not changed: fields are added on top of its blank lines, and extra rows go on pages added after it.
 */
export async function fillPo0100(blank: Uint8Array, answers: FormAnswers): Promise<FillResult> {
  const lib = await import("pdf-lib");
  const { PDFDocument, StandardFonts } = lib;
  // The instructions say to check a line with an "X" (PO-0102 p. 8). Unchecked lines draw nothing,
  // so only the form's own printed blank shows.
  const xMark = (_box: PDFCheckBox, widget: PDFWidgetAnnotation): { on: PDFOperator[]; off: PDFOperator[] } => {
    const { width, height } = widget.getRectangle();
    const half = Math.min(width, height) / 2 - 1.5;
    const cx = width / 2;
    const cy = height / 2;
    return {
      on: [
        lib.pushGraphicsState(),
        lib.setStrokingRgbColor(0, 0, 0),
        lib.setLineWidth(1.2),
        lib.moveTo(cx - half, cy - half),
        lib.lineTo(cx + half, cy + half),
        lib.moveTo(cx - half, cy + half),
        lib.lineTo(cx + half, cy - half),
        lib.stroke(),
        lib.popGraphicsState(),
      ],
      off: [],
    };
  };
  const doc = await PDFDocument.load(blank, { updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(font.getCharacterSet());
  const replaced = new Set<string>();
  const clean = (text: string) => printable(text, supported, replaced);
  // Viewers draw text without kerning, so fit by the plain glyph widths, the same as the checks do.
  const measure: Measure = (text, size) => measureHelveticaWidth(text, size);
  const values = formValues(answers);
  const form = doc.getForm();
  const pages = doc.getPages();
  const overflowed: string[] = [];
  const sections = [...values.attachments];
  const continued = new Set(values.continued);
  const byName = new Map<string, LayoutField>(PO0100_LAYOUT.map((field) => [field.name, field]));

  const lineText = new Map<string, { text: string; size: number }>();
  for (const [base, names] of TEXT_GROUPS) {
    if (base === "PagesAttached") continue;
    const value = clean(values.text[base] ?? "");
    if (!value) continue;
    const canAttach = !NON_ATTACHMENT_FIELDS.has(base);
    const widths = names.map((name) => (byName.get(name)?.w ?? 0) - PADDING * 2);
    const laid = layoutGroup(value, widths, measure, canAttach);
    names.forEach((name, index) => lineText.set(name, { text: laid.lines[index] ?? "", size: laid.size }));
    if (laid.overflow && canAttach) {
      const label = cleanAttachmentHeading(fieldInfo(base).paper);
      overflowed.push(label);
      sections.push({ title: `Continued: ${label}`, lines: [value] });
      const group = attachmentGroup(base);
      if (group) continued.add(group);
    }
  }

  const caption = [
    `Petitioner: ${answers.petition.petitionerName.trim() || "(blank)"}`,
    `Respondent: ${answers.petition.respondentName.trim() || "(blank)"}`,
    `County: ${answers.petition.county.trim() || "(blank)"}`,
  ].join("     ");
  const attachmentPages = await drawAttachments(doc, font, bold, sections, caption, clean);
  lineText.set("PagesAttached", { text: String(attachmentPages + ownPages(answers)), size: FONT_SIZES[0] });
  for (const label of continued) {
    const field = CONTINUED_FIELD[label];
    if (field) values.checks.add(field);
  }

  for (const field of PO0100_LAYOUT) {
    const page = pages[field.page];
    if (!page) continue;
    const rect = {
      x: field.x,
      y: field.y,
      width: field.w,
      height: field.h,
      borderWidth: 0,
      borderColor: undefined,
      backgroundColor: undefined,
      font,
    };
    if (field.kind === "check") {
      const box = form.createCheckBox(field.name);
      box.addToPage(page, rect);
      if (values.checks.has(field.name)) box.check();
      box.updateAppearances(xMark);
      continue;
    }
    const input = form.createTextField(field.name);
    const typed = lineText.get(field.name);
    input.setText(typed?.text ?? "");
    input.addToPage(page, rect);
    input.setFontSize(typed?.size ?? FONT_SIZES[0]);
    input.updateAppearances(font);
  }
  doc.setTitle("PO-0100 Petition for an Order for Protection (filled)");
  doc.setProducer("Petition Checker (filled in the browser)");
  const bytes = await doc.save({ updateFieldAppearances: false });
  return { bytes, attachmentPages, replaced: [...replaced], overflowed };
}
