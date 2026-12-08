import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { review } from "../domain/engine";
import { ingestBytes } from "../import/ingest";
import { readPdf } from "../import/pdf-read";
import { fictionalAnswers } from "./fictional-answers";
import { checkAnswers } from "./po0100-check";
import { fillPo0100 } from "./po0100-fill";
import { PO0100_LAYOUT } from "./po0100-layout";
import { readerRecord } from "./po0100-read";
import { TEXT_GROUPS, formValues } from "./po0100-values";

const BLANK = new Uint8Array(readFileSync("test/fixtures/po0100/po0100-blank.pdf"));

describe("filled PO-0100 round trip", () => {
  it("reads back every mapped field with the existing PDF reader", async () => {
    const answers = fictionalAnswers();
    const filled = await fillPo0100(BLANK, answers);
    expect(filled.overflowed).toEqual([]);
    expect(filled.replaced).toEqual([]);
    const read = await readPdf(filled.bytes);
    expect(read.pages).toBe(8);

    for (const field of PO0100_LAYOUT) expect(read.fields.present.has(field.name), field.name).toBe(true);

    const expected = formValues(answers);
    for (const [base, names] of TEXT_GROUPS) {
      const want = base === "PagesAttached" ? "0" : (expected.text[base] ?? "");
      const got = names.map((name) => (read.fields.values[name] ?? "").trim()).filter(Boolean).join(" ");
      expect(got, base).toBe(want);
    }
    // The reader's own names come back too, for the parts the checks read.
    const joined = readerRecord(read.fields);
    expect(joined.values.RelationshipDetail).toBe(answers.petition.relationshipDetail);
    expect(joined.values.Knowledge).toBe("personal");
    expect(joined.values.OtherCase).toBe("yes");
    for (const field of PO0100_LAYOUT.filter((item) => item.kind === "check")) {
      expect(read.fields.values[field.name], field.name).toBe(expected.checks.has(field.name) ? "yes" : "no");
    }
    // Nearly every blank and line on the form carries a value in the sample.
    const written = PO0100_LAYOUT.filter((field) => (read.fields.values[field.name] ?? "") !== "" && read.fields.values[field.name] !== "no");
    expect(written.length).toBeGreaterThan(80);
  }, 30_000);

  it("gives the same findings after the filled PDF is uploaded again", async () => {
    const answers = fictionalAnswers();
    const filled = await fillPo0100(BLANK, answers);
    const uploaded = await ingestBytes("filled-po0100.pdf", filled.bytes);
    expect(uploaded.ok).toBe(true);
    if (!uploaded.ok) return;
    // Fillable fields carry the answers. The text layer only adds what the paper cannot hold.
    expect(["form-field", "mixed"]).toContain(uploaded.report.method);
    expect(uploaded.petition.formRecognized).toBe(true);
    const before = checkAnswers(answers).map((flag) => `${flag.severity} ${flag.id}`);
    const after = review(uploaded.petition).map((flag) => `${flag.severity} ${flag.id}`);
    expect(after).toEqual(before);
    expect(before.length).toBeGreaterThan(0);
  }, 30_000);

  it("reads the people, incidents, and requests back as the same answers", async () => {
    const answers = fictionalAnswers();
    const filled = await fillPo0100(BLANK, answers);
    const uploaded = await ingestBytes("filled-po0100.pdf", filled.bytes);
    if (!uploaded.ok) throw new Error(uploaded.message);
    const back = uploaded.petition;
    const { petition } = answers;
    expect(back.petitionerName).toBe(petition.petitionerName);
    expect(back.respondentName).toBe(petition.respondentName);
    expect(back.respondentAge).toBe(petition.respondentAge);
    expect(back.county).toBe(petition.county);
    expect(back.relationship).toBe(petition.relationship);
    expect(back.relationshipDetail).toBe(petition.relationshipDetail);
    expect(back.grounds.sort()).toEqual([...petition.grounds].sort());
    expect(back.acts.sort()).toEqual([...petition.acts].sort());
    expect(back.relief.sort()).toEqual([...petition.relief].sort());
    expect(back.knowledge).toBe(petition.knowledge);
    expect(back.incidents.map(({ date, timeOfDay, place, description, peoplePresent, presence }) => ({ date, timeOfDay, place, description, peoplePresent, presence }))).toEqual(
      petition.incidents.map(({ date, timeOfDay, place, description, peoplePresent, presence }) => ({ date, timeOfDay, place, description, peoplePresent, presence })),
    );
    expect(back.formDetails?.courtName).toBe(answers.extras.courtName);
    expect(back.formDetails?.signName).toBe(petition.petitionerName);
  }, 30_000);
});
