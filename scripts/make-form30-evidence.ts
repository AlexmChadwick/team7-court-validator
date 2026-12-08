// Writes the sample filled PO-0100 and a long-name stress PDF into qa-logs/form30/ (made-up data only).
// Usage: npx esbuild scripts/make-form30-evidence.ts --bundle --platform=node --format=esm --outfile=/tmp/form30-evidence.mjs && node /tmp/form30-evidence.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fictionalAnswers } from "../src/form/fictional-answers";
import { checkAnswers } from "../src/form/po0100-check";
import { fillPo0100 } from "../src/form/po0100-fill";

const out = "qa-logs/form30";
mkdirSync(out, { recursive: true });
const blank = new Uint8Array(readFileSync("test/fixtures/po0100/po0100-blank.pdf"));

const sample = await fillPo0100(blank, fictionalAnswers());
writeFileSync(`${out}/sample-filled-po0100.pdf`, sample.bytes);
console.log("sample: attachment pages", sample.attachmentPages, "overflowed", sample.overflowed);

// Long names and a long court name, to show shrink-to-6pt and that nothing runs past its line.
const stress = fictionalAnswers();
stress.extras.courtName = "Marion Superior Court 16";
stress.petition.county = "Marion";
stress.petition.petitionerName = "Bartholomew Alexander-Montgomery Fictional";
stress.petition.respondentName = "Constantine Maximillian Winterbottom-Example";
stress.extras.signName = "Bartholomew Alexander-Montgomery Fictional";
stress.petition.incidents[1].place = "A very long place name for the second incident that goes on and on across the whole line";
stress.extras.weapons = ["A fictional long weapon description that is wider than the printed line allows", "Second fictional item"];
const flags = checkAnswers(stress).filter((flag) => /-overflow$/.test(flag.ruleId));
const result = await fillPo0100(blank, stress);
writeFileSync(`${out}/stress-long-names.pdf`, result.bytes);
console.log("stress: attachment pages", result.attachmentPages, "overflowed", result.overflowed, "must-fix overflow findings", flags.map((flag) => flag.id));
