import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { danaPetition, rileyPetition, caseyPetition, morganPetition } from "../domain/samples";
import type { ActType, Ground, Petition, Relationship, ReliefId } from "../domain/types";
import { petitionToRecord, transcriptFromPetition } from "./fields";

const here = dirname(fileURLToPath(import.meta.url));
export const SAMPLE_DIR = resolve(here, "../../public/samples");

function mark(on: boolean): string {
  return on ? "_X_" : "___";
}

function wrapWords(text: string, max = 90): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  if (words.length === 1 && words[0] === "") return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > max && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Visible text in the official July 2026 PO-0100 layout. Lines are not cut off. */
export function officialFormText(petition: Petition): string {
  const ground = (id: Ground) => petition.grounds.includes(id);
  const act = (id: ActType) => petition.acts.includes(id);
  const relief = (id: ReliefId) => petition.relief.includes(id);
  const rel = petition.relationship;
  const family: [Relationship, string][] = [
    ["spouse", "the Respondent is my spouse;"],
    ["former-spouse", "the Respondent used to be my spouse;"],
    ["resided-intimate", "the Respondent and I resided together in an intimate relationship;"],
    ["child-in-common", "the Respondent and I have a child in common;"],
    ["dating", "the Respondent and I are dating, or have dated, each other;"],
    ["sexual", "the Respondent and I are, or have been, engaged in a sexual relationship;"],
    ["blood-adoption", "the Respondent and I are related by blood or adoption."],
    ["marriage", "the Respondent and I are, or used to be, related by marriage."],
    ["guardian", "the Respondent is, or used to be, my guardian;"],
    ["ward", "the Respondent is, or used to be, my ward;"],
    ["custodian", "the Respondent is, or used to be, my custodian;"],
    ["foster", "the Respondent is, or used to be, my foster parent;"],
    ["minor-child-of", "I am a minor child of a person in one of the types of relationships described above."],
    ["adopted-child", "I have adopted the child of the respondent."],
  ];
  const lines = [
    "OJA-PO-0100 Approved 07/02",
    "Rev. by OJA. 07/2026",
    `STATE OF INDIANA ) IN THE ${(petition.county || "____").toUpperCase()} SUPERIOR COURT`,
    `COUNTY OF ${petition.county ? petition.county.toUpperCase() : "____"}`,
    `${petition.petitionerName || "____"},`,
    "Petitioner (Your Name)",
    "vs.",
    `${petition.respondentName || "____"},`,
    "Respondent (Person to be Restrained)",
    "PETITION FOR AN ORDER FOR PROTECTION AND REQUEST FOR A HEARING",
    "1. I am filing this Petition for myself:",
    `${mark(ground("domestic"))} a. I am or have been a victim of domestic or family violence;`,
    `${mark(ground("sex-offense"))} b. I am or have been a victim of a sex offense;`,
    `${mark(ground("stalking"))} c. I am or have been a victim of stalking;`,
    `${mark(ground("harassment"))} d. I am or have been a victim of repeated acts of harassment.`,
    "2. The Respondent relationship to me is:",
    ...family.map(([id, phrase]) => `${mark(rel === id)} ${phrase}`),
  ];
  if (rel === "not-family") {
    lines.push("None of these. The respondent is not a family or household member: yes");
  }
  lines.push(
    "If Respondent is not a family or household member as indicated above, check the line which best applies:",
    `${mark(rel === "not-family" && ground("stalking"))} b. the Respondent has committed stalking against me.`,
    `${mark(rel === "not-family" && ground("sex-offense"))} c. the Respondent has committed a sex offense against me.`,
    `${mark(rel === "not-family" && ground("harassment"))} d. the Respondent has committed repeated acts of harassment against me.`,
    `3. How old is the Respondent? ${petition.respondentAge || "____"} years old.`,
    "4. Please list all cases involving the Respondent or yourself.",
    "Case Name Case Number County and State",
    petition.otherCase === "yes" ? petition.otherCaseNote || "A related case is open." : "None",
    "If you and Respondent attend the same school, please list the school and school corporation.",
    petition.sameSchool === "yes" ? "Same school listed on the form." : "____",
    "5. This case is filed in this county because:",
    `${mark(petition.venueRespondentLives)} a. the Respondent lives in this county.`,
    `${mark(petition.venueActHappened)} b. the incident(s) of domestic or family violence, stalking, sex offense, or harassment happened in this county.`,
    `${mark(petition.venuePetitionerLives)} c. I live in this county.`,
    "6. If you are not represented by an attorney, fill in your public mailing address:",
    petition.publicAddressComfort === "yes"
      ? "PO Box 100, Indianapolis, IN 46204"
      : petition.publicAddressComfort === "no"
        ? "not comfortable sharing a public address"
        : "____",
    "This address will not be kept secret, so you should use a mailing address that you feel comfortable having public.",
    "7. The Respondent has committed the following act(s) of domestic or family violence, stalking, sex offense, or harassment (check those which apply):",
    `${mark(act("attempted-harm"))} the Respondent attempted to cause physical harm to me;`,
    `${mark(act("threatened-harm"))} the Respondent threatened to cause physical harm to me;`,
    `${mark(act("caused-harm"))} the Respondent did cause physical harm to me;`,
    `${mark(act("fear-of-harm"))} the Respondent placed me in fear of physical harm;`,
    `${mark(act("forced-sex"))} the Respondent caused me to involuntarily engage in sexual activity by force, threat of force, or duress;`,
    `${mark(act("stalking"))} the Respondent committed stalking against me;`,
    `${mark(act("sex-offense"))} the Respondent committed a sex offense against me;`,
    `${mark(act("animal-cruelty"))} the Respondent committed an act of animal cruelty by beating a vertebrate animal;`,
    `${mark(act("repeated-harassment"))} the Respondent committed repeated acts of harassment against me.`,
    "8. Describe what happened in each of the above incidents including the date, place, and witnesses:",
  );
  for (let index = 0; index < 3; index += 1) {
    const incident = petition.incidents[index];
    const date = incident?.date.trim() ?? "";
    const time = incident?.timeOfDay.trim() ?? "";
    const dated = date ? (time ? `${date}, about ${time}` : date) : "____";
    lines.push(`Date of Incident #${index + 1}: ${dated}`);
    lines.push(`Place of Incident: ${incident?.place.trim() || "____"}`);
    lines.push(`Description of Incident: ${incident?.description.trim() || ""}`);
    lines.push("List the names of all of the people who were present during the incident.");
    lines.push(`must include your own name if you were present: ${incident?.peoplePresent.trim() || "____"}`);
  }
  lines.push(
    "9. I am asking the Court to order the following relief (check all which apply):",
    `${mark(relief("no-violence-me"))} Prohibit the Respondent from committing, or threatening to commit, acts of domestic or family violence, stalking, or sex offenses against me;`,
    `${mark(relief("no-violence-family"))} Prohibit the Respondent from committing, or threatening to commit, acts of domestic or family violence, stalking, or sex offenses against my family or household members, whose names are:`,
    `${mark(relief("no-tracking"))} Prohibit a Respondent from using a tracking device to determine the location of the Petitioner.`,
    `${mark(relief("no-contact"))} Prohibit the Respondent from harassing, annoying, telephoning, contacting, or directly or indirectly communicating with me;`,
    `${mark(relief("stay-away-me"))} Order the Respondent to stay away from my residence, school, or place of employment.`,
    `${mark(relief("stay-away-family"))} Order the Respondent to stay away from the following location frequented by a family or household member.`,
    `${mark(relief("indefinite"))} Order that this Order of Protection be effective indefinitely.`,
    `${mark(relief("evict"))} Evict the Respondent from my residence, which is located at the address given to the court.`,
    `${mark(relief("possession-home"))} The residence located at the address given to the court.`,
    `${mark(relief("possession-vehicle"))} An automobile/other motor vehicle described as follows.`,
    `${mark(relief("possession-items"))} Other necessary personal items, described as follows.`,
    `${mark(relief("protect-animal"))} Prohibit Respondent from removing, transferring, injuring, concealing, harming, or otherwise disposing of the animal.`,
    `${mark(relief("exclusive-animal"))} Order that I will have the exclusive possession, care, custody, or control of an animal.`,
    `${mark(relief("other-safety"))} Order the following additional relief necessary to provide for my safety and welfare.`,
    `${mark(relief("parenting-arrangements"))} Specify the arrangements for parenting time with our minor child.`,
    `${mark(relief("parenting-supervised"))} Require that parenting time be supervised by a third party.`,
    `${mark(relief("parenting-deny"))} Deny the Respondent parenting time.`,
    `${mark(relief("attorney-fees"))} Order the Respondent to pay my attorney fees.`,
    `${mark(relief("rent"))} Order the Respondent to pay rent for my residence.`,
    `${mark(relief("mortgage"))} Order the Respondent to make payment on a mortgage for my residence.`,
    `${mark(relief("child-support"))} Order the Respondent to pay child support for our minor child.`,
    `${mark(relief("maintenance"))} Order the Respondent to pay support/maintenance for me.`,
    `${mark(relief("reimburse"))} Order the Respondent to reimburse me for expenses related to the case.`,
    `${mark(relief("other-costs"))} Other costs or fees I have as a result of bringing this case.`,
    `${mark(relief("no-firearms"))} Prohibit the Respondent from using or possessing a firearm, ammunition, or deadly weapon.`,
    `${mark(relief("surrender-weapons"))} Order the Respondent to surrender the following firearm, ammunition, or deadly weapon.`,
    `${mark(relief("phone-number"))} Order a wireless service provider to transfer to me the right to continued use of a telephone number.`,
    "I affirm, under the penalties for perjury, that the foregoing representations are true:",
    `${mark(petition.knowledge === "personal" || petition.knowledge === "both")} a. on the basis of my own personal knowledge.`,
    `${mark(petition.knowledge === "information-belief" || petition.knowledge === "both")} b. on the basis that I have been informed and believe that the facts stated are true.`,
  );
  return `${lines.join("\n")}\n`;
}

async function drawTranscript(pdf: PDFDocument, transcript: string) {
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage([612, 792]);
  let y = 760;
  const drawLine = (line: string) => {
    if (y < 48) {
      page = pdf.addPage([612, 792]);
      y = 760;
    }
    const safe = line.replace(/[^\x20-\x7e]/g, " ");
    page.drawText(safe, { x: 36, y, size: 9, font });
    y -= 12;
  };
  for (const line of transcript.split("\n")) {
    const wrapped = wrapWords(line);
    if (wrapped.length === 0) drawLine("");
    for (const part of wrapped) drawLine(part);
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
  await drawTranscript(pdf, officialFormText(petition));
  return pdf.save();
}

async function flatPdf(petition: Petition): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  await drawTranscript(pdf, officialFormText(petition));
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
