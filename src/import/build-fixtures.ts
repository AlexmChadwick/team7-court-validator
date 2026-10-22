import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { danaPetition, rileyPetition, caseyPetition, morganPetition } from "../domain/samples";
import type { Petition } from "../domain/types";
import { petitionToRecord, transcriptFromPetition } from "./fields";

const here = dirname(fileURLToPath(import.meta.url));
export const SAMPLE_DIR = resolve(here, "../../public/samples");

async function drawTranscript(pdf: PDFDocument, transcript: string) {
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([1600, 2200]);
  const lines = transcript.split("\n");
  let y = 2140;
  for (const line of lines) {
    const safe = line.replace(/[^\x20-\x7e]/g, " ");
    page.drawText(safe.slice(0, 220), { x: 36, y, size: 12, font });
    y -= 18;
    if (y < 40) break;
  }
}

async function fillablePdf(petition: Petition): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([1600, 2200]);
  const form = pdf.getForm();
  const record = petitionToRecord(petition);
  let y = 2140;
  for (const [name, value] of Object.entries(record.values)) {
    const field = form.createTextField(name);
    field.setText(value);
    field.addToPage(page, { x: 36, y: y - 4, width: 280, height: 14 });
    field.setFontSize(8);
    y -= 16;
    if (y < 40) break;
  }
  form.updateFieldAppearances(font);
  await drawTranscript(pdf, transcriptFromPetition(petition));
  return pdf.save();
}

async function flatPdf(petition: Petition): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  await drawTranscript(pdf, transcriptFromPetition(petition));
  return pdf.save();
}

export async function writeSampleFixtures(dir = SAMPLE_DIR): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const personas: { id: string; petition: Petition }[] = [
    { id: "dana", petition: danaPetition },
    { id: "riley", petition: rileyPetition },
    { id: "casey", petition: caseyPetition },
    { id: "morgan", petition: morganPetition },
  ];
  for (const persona of personas) {
    const bytes = await fillablePdf(persona.petition);
    writeFileSync(resolve(dir, `${persona.id}.pdf`), bytes);
  }
  const flat = await flatPdf(danaPetition);
  writeFileSync(resolve(dir, "dana-flat.pdf"), flat);
  const transcriptPath = resolve(dir, "dana-transcript.txt");
  writeFileSync(transcriptPath, transcriptFromPetition(danaPetition));
  const pngPath = resolve(dir, "dana-scan.png");
  const rendered = spawnSync("python3", [resolve(here, "../../scripts/render-scan.py"), transcriptPath, pngPath], {
    encoding: "utf8",
  });
  if (rendered.status !== 0) {
    throw new Error(rendered.stderr || "Could not render the Dana scan fixture.");
  }
}
