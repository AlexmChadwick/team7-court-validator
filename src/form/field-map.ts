import { NOT_A_FIELD, fieldInfo } from "./po0100-catalog";
import { PO0100_LAYOUT } from "./po0100-layout";
import { FORM_STEPS } from "./steps";

function cell(text: string): string {
  return text.replace(/\|/g, "\\|");
}

/** docs/po0100-field-map.md, built from the layout and the catalog so the two cannot drift apart. */
export function fieldMapMarkdown(): string {
  const stepTitle = new Map<string, string>(FORM_STEPS.map((step, index) => [step.id, `${index + 1}. ${step.title}`]));
  const mapped = PO0100_LAYOUT.filter((field) => fieldInfo(field.name).step !== null).length;
  const lines = [
    "# PO-0100 field map",
    "",
    "Generated from `src/form/po0100-layout.ts` and `src/form/po0100-catalog.ts` by `src/form/field-map.ts`.",
    "Run `UPDATE_FIELD_MAP=1 npx vitest run src/form/field-map.test.ts` after changing either one.",
    "",
    "The official blank PO-0100 (rev. 07/2026, `test/fixtures/po0100/po0100-blank.pdf`) has no AcroForm fields.",
    "It is a flat PDF exported from Word. So this app adds its own named fields on top of the printed blank",
    "lines and check lines (positions measured by `scripts/measure-po0100.mjs`), fills them, and leaves the",
    "printed text of the form untouched. Answers that do not fit go on attachment pages added after page 8.",
    "",
    `Fields: ${PO0100_LAYOUT.length}. Filled by a guided-form question: ${mapped}. Left blank on purpose, with a reason: ${PO0100_LAYOUT.length - mapped}.`,
    `Printed parts with no field, each with a reason: ${NOT_A_FIELD.length}.`,
    "",
    "Page numbers count from 1. A name ending in `Line2`, `Line3`, and so on continues the line group named before it;",
    "the filler wraps one answer across the group.",
    "",
    "| Field name | Kind | Page | On the paper form | Filled by (step: question) |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const field of PO0100_LAYOUT) {
    const info = fieldInfo(field.name);
    const source = info.step && info.question ? `${stepTitle.get(info.step) ?? info.step}: ${info.question}` : `Not asked. ${info.reason ?? ""}`;
    lines.push(`| \`${field.name}\` | ${field.kind === "check" ? "check line" : "text"} | ${field.page + 1} | ${cell(info.paper)} | ${cell(source)} |`);
  }
  lines.push("", "## Printed parts with no field", "", "| On the paper form | Reason |", "| --- | --- |");
  for (const item of NOT_A_FIELD) lines.push(`| ${cell(item.paper)} | ${cell(item.reason)} |`);
  lines.push(
    "",
    "## Answers that are not on the paper form",
    "",
    "These guided questions feed the existing checks only. They are never printed:",
    "\"I am not sure\" for the county, \"This is the respondent's correct legal name\", the public-address comfort question,",
    "how many people besides you to protect, \"Did you see this yourself?\" and the affidavit line for each incident,",
    "and \"Not sure\" for other cases and school.",
    "",
  );
  return lines.join("\n");
}
