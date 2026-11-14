# form29 report

## What changed

- The "Practice check" is now **Fill out your petition** (nav) and **Fill out your PO-0100** (page title), at `/check`. It has 14 steps, one topic each, with a progress bar, Back and Continue, and a step list that folds away on phones. Answers stay only in this tab (memory and sessionStorage). Quick exit and Esc still erase them.
- All existing checks in `src/domain` run live on each step and again as a full list before download. `src/domain` was not changed. A must-fix finding holds back the download until the person picks "Download anyway" after seeing the list. The AI clarity review is still opt-in and uses the same redaction path.
- The filled PO-0100 is made in the browser with pdf-lib from a bundled copy of the blank official form (`src/form/po0100-blank.pdf`, byte for byte the same as `test/fixtures/po0100/po0100-blank.pdf`). Nothing is uploaded or fetched. The form's printed text is not changed. The signature and date lines stay blank, and the person is told to sign by hand.
- Before download there is a "this form is public" reminder: do not put a private address on it, and private details go on PO-0104, which this tool does not make. After download there is a "What to do next" list. Each line shows its in-repo source (PO-0102, PO-0100, the Deskbook, the e-filing tutorial) from `src/domain/citations.ts`.
- Uploading a filled PO-0100 maps its field names back to the reader's names (`src/form/po0100-read.ts`), so the Results page reads it.
- Tests: a Vitest round trip (`src/form/po0100-roundtrip.test.ts`) fills the PDF from fictional answers, reads it back with `src/import/pdf-read.ts`, and checks that every mapped field comes back and the checks give the same findings. A Playwright flow (`e2e/form.spec.ts`) runs on chromium and webkit, at desktop size and 390 wide. It covers the download, the must-fix hold with "Download anyway", Quick exit and Esc.
- Follow-up commit 6a3000f: `src/import/ingest-edge.test.ts` had one test that reaches OCR but had no timeout of its own. On this busy machine it timed out at the 5 s default when the new form tests ran next to it (`npm-test-pre-fix.log`). It now has the same 30 s timeout as the OCR tests around it. Only the test changed. Baseline d42c7f9 passed under the same load.

## Field coverage

The official blank (rev. 07/2026) has **no AcroForm fields**. pdf-lib finds 0 fields and no `/AcroForm` entry, because it is a flat PDF exported from Word. So the app adds its own named fields on top of the printed blanks and check lines (positions measured by `scripts/measure-po0100.mjs`) and fills those. The full list is in `docs/po0100-field-map.md`.

- Fields: **184**. Filled by a guided-form question: **180**.
- Left blank on purpose (4): `CourtNumber`, `CourtDivision`, `CourtRoom`, `CaseNumber`. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. These fields can still be filled in the PDF.
- Printed parts with no field (4): the signature line and the date line (signed and dated by hand, per PO-0102 p. 9, item 5h), and the two printed "Attachment 9(a)" / "Attachment 9(c)" statements (no blank on the form; extra animals and phones go on added attachment pages).

## Verification (code SHA 6a3000f72609ba6cabb8b87ba59eb9f5bf3a17d3)

- `npm test`: 680 passed, exit 0 (`qa-logs/form29/npm-test.log`).
- `npm run build`: exit 0 (`qa-logs/form29/npm-build.log`).
- Full Playwright e2e, chromium and webkit, including the 390-wide runs: 164 passed, exit 0 (`qa-logs/form29/e2e.log`).
- Screens of every step, the check summary and the download screen at 1280 and 390 are in `qa-logs/form29/screens/`. The sample filled form is `qa-logs/form29/sample-filled-po0100.pdf`, with page renders `sample-page-1.png` to `sample-page-8.png`. These were made at c14c73b. The only change after that is the one-line test timeout, so the app output is the same.

## Open questions

1. Because the official blank has no AcroForm, "fill the official AcroForm fields" is done by adding fields on top of the official pages. If the court publishes a fillable version later, the layout in `src/form/po0100-layout.ts` should be replaced by its real field names. Is the current approach acceptable until then?
2. Should the app ever fill the four caption blanks that it leaves for the court (court number, division, room, case number)?
3. On the 390-wide full-page screenshots, the sticky header shows up partway down the page. That comes from how full-page screenshots handle a sticky header. It does not happen on a real phone.

Final SHA 6a3000f72609ba6cabb8b87ba59eb9f5bf3a17d3
