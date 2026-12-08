import { describe, expect, it } from "vitest";
import { formChoicesBlock, REVIEW_MAX_CHARS } from "../clarity/findings";
import { SAMPLES } from "../domain/samples";
import { emptyPetition } from "../domain/petition";
import type { Petition } from "../domain/types";
import { emptyExtras, type FormExtras } from "../form/answers";
import { reviewFields, reviewNarrative } from "../pages/clarity-run";
import cases from "./fixtures/qa476/cases.json";
import honest from "./fixtures/qa470/fixtures-honest.json";
import { prepareReviewBody, scrubBeforeSend } from "./scrub";

/**
 * QA-476: how often the inverted gate holds back honest text. "Honest" means narratives that carry no name, address
 * or plate beyond what the form fields already mask: the 4 sample petitions and the 24 QA-470 honest fixtures.
 * The rate is printed so a run reports it, and capped so a change that over-blocks fails here.
 */
function pipeline(petition: Petition, extras: FormExtras) {
  const fields = reviewFields(petition, extras);
  const stageOne = prepareReviewBody(reviewNarrative(petition), fields);
  const final = prepareReviewBody(`${formChoicesBlock(petition)}\n\n${stageOne.body}`, fields, REVIEW_MAX_CHARS);
  const detail = scrubBeforeSend(`${formChoicesBlock(petition)}\n\n${stageOne.body}`, fields, REVIEW_MAX_CHARS);
  return { send: stageOne.send && final.send, unsafe: detail.unsafe };
}

describe("QA-476 over-block rate on honest sentences", () => {
  it("holds back few ordinary sentences", () => {
    const rows = [...cases.honest, ...cases.sent].map((text) => ({ ...scrubBeforeSend(text, []), text }));
    const held = rows.filter((row) => row.holdBack);
    const rate = held.length / rows.length;
    console.info(`sentence over-block ${held.length}/${rows.length} = ${(rate * 100).toFixed(1)}%`);
    for (const row of held) console.info(`  held "${row.text.slice(0, 50)}": ${row.unsafe.slice(0, 6).join(" | ")} ${row.suspects.join(",")}`);
    expect(rate).toBeLessThanOrEqual(0.2);
  });
});

describe("QA-476 over-block rate on honest fixtures and samples", () => {
  it("holds back few honest narratives", () => {
    const rows: { id: string; send: boolean; unsafe: string[] }[] = [];
    for (const sample of SAMPLES) rows.push({ id: `sample:${sample.id}`, ...pipeline(sample.petition, emptyExtras()) });
    for (const { id, saved } of honest) {
      const petition = { ...emptyPetition(), ...saved.petition } as Petition;
      const extras = { ...emptyExtras(), ...saved.extras } as FormExtras;
      rows.push({ id: `honest:${id}`, ...pipeline(petition, extras) });
    }
    const held = rows.filter((row) => !row.send);
    const rate = held.length / rows.length;
    console.info(`over-block ${held.length}/${rows.length} = ${(rate * 100).toFixed(1)}%`);
    for (const row of held) console.info(`  held ${row.id}: ${row.unsafe.slice(0, 8).join(" | ")}`);
    expect(rate).toBeLessThanOrEqual(0.3);
  });
});
