# pdf23 report: uploaded files go straight to the check

Branch `pdf-direct` from main `0adb4e7`. Nothing in `src/redact/`, `LICENSE`, or `.github/` changed. It was pushed to main at 9009ead and deployed live as v13 on 2026-11-12 under Alex's go, then passed QA as QA-20261112-07.

The PO asked for this: "it probably should just check instead of showing the form since the person will be modifying the PDF anyways."

## What changed

### Flow

- `src/state/store.tsx` `acceptUpload`: after a successful read, it now sets step 7 (the step `/results` uses) and replaces the URL with `/results` instead of `/check` step 0. The check runs on the read answers right away. This covers every upload kind (fillable PDF, printed PDF, scan, photo), since they all go through `acceptUpload`. Navigation still uses `IN_APP_NAVIGATE_OPTIONS` (replace), so the upload adds no history entry.
- The "Answer the questions instead" link on `/upload` (`/check`, no upload) is unchanged. `startFresh`, `openSample`, and `quickExit` are unchanged.

### Results page (`src/pages/ResultsPage.tsx`, new `src/pages/read-from-file.tsx`)

- **What we read from your file** (`ReadFromFilePanel`): shown only when the petition came from an upload (`importReport` is set). It shows the file name, the import warnings, and a "Could not be read" list (`importReport.missing`). The copy assumes the person fixes their own PDF: "Each finding says what to change in your petition. Make those changes in your PDF or on the paper form. This page does not edit your file." It ends with a secondary text link, "Something read wrong? Fix what we read". The panel sits between the results header and the "Hide personal details" box, and it is `no-print`, so the file name never goes on a printed or redacted copy.
- **Misread note** (`MisreadNote`): shown in the results header, right under the summary and above the flag list, when `importReport.method` is `ocr` or `mixed`, or the form was not recognized. The heading is "Letters can be misread", or "We could not recognize this as form PO-0100" when the form was not recognized. It says a finding can come from a misread rather than from the petition, and says to check what we read before changing the PDF. It has a primary 44px "Fix what we read" button-style link. For an unrecognized form it also keeps the existing "Answer the questions instead" button (`startFresh`). When an upload is present, this note replaces the old not-recognized box so the same message does not show twice. That box still renders for a non-upload petition with `formRecognized === false`.
- **For fillable PDFs**, only the secondary link in the panel is shown. There is no misread note.
- **Fix what we read** links to `/check` (replace) and sets step 0, so the question form opens on step 1 with the read answers and the existing "Here's what we read" table.
- **After a fix:** any edit on the form drops `readFieldNames` and `formRecognized` (existing `dropReadState`). `readWasCorrected` uses that to hide the misread note and to change the panel line to "You changed some of the answers we read. The check below uses your changes."
- **Focus and announcements:** focus still moves to the results `h1` on mount (`useFocusHeading` with focus on mount), and the e2e tests check this after an upload. The upload page's polite status region still announces the reading steps. The results summary is still `aria-live`.

### Copy

- `src/pages/UploadPage.tsx`: "After the read, you can correct every answer before the check runs." is now "The check runs as soon as the file is read. If something was read wrong, you can fix what we read and check again."
- `src/pages/ReviewPage.tsx` read panel: "Correct anything that looks wrong, then continue." is now "Fix anything we read wrong, then check again. The check runs after the last step. Changes here do not edit your file."

## Tests

### Unit tests (Vitest)

- New `src/pages/read-from-file.test.tsx` (11 tests):
  - `readMayBeWrong` for form-field and text, and for ocr, mixed, and unrecognized reads
  - `readWasCorrected`
  - the panel shows the file name, warnings, and missing fields
  - the "change your PDF" wording
  - the secondary fix link goes to `/check`
  - the corrected wording
  - no em-dash and no three-dot ellipsis in the copy
  - the misread note has a primary 44px fix link
  - the unrecognized note offers both ways forward
- `src/pages/UploadPage.test.tsx` gains 2 tests: the new copy, without the old sentence, and the "Answer the questions instead" link still goes to `/check`.

### Playwright

- `e2e/app.spec.ts`:
  - **Updated for the new flow.** The `upload` helper now expects `/results`, the "What we read from your file" heading, and a focused `h1`. Previously the 3 fixture tests checked the read name "Jordan Testcase" on `/check`. They now reach it through "Fix what we read", so that assertion is kept, not dropped. The blank-form test also checks for the fix link and "Answer the questions instead". The scan test also checks for the misread note.
  - **New `bundled sample uploads go straight to the check` tests, using `public/samples`:**
    - `dana.pdf` lands on results with flags and the panel, shows no misread note, and has exactly one fix link (the secondary one). The question form never appears.
    - `dana-scan.pdf` shows the misread note above the first flag, and its fix link is at least 44px tall.
    - The fix link opens `/check` step 1 with the step heading focused, "Here's what we read", and the read petitioner name. After an edit and re-check, the note is gone and the panel says the check uses the changes.
    - The manual path (`/upload`, then "Answer the questions instead") opens a blank step 1 of 8 with no read panel. Its results have no upload panel and no fix link, and "Edit answers" is still there.
- `e2e/history.spec.ts`: a new test uploads `dana.pdf`, checks that `/results` was reached with no extra history entry, then uses Quick exit and Back. Back does not bring the app back, and `dana.pdf` does not appear.

## Verification at `1ddc3d3` (logs in `qa-logs/pdf23/`, each headed with the SHA and exit code)

| Command | Log | Result |
| --- | --- | --- |
| `npm test` on Node 22.15.0 | `vitest.log` | exit 0, 35 files, 634 tests passed |
| `npm run build` | `build.log` | exit 0 |
| `npm run check:mobile` | `mobile.log` | exit 0, every route ok at every size |
| `npm run test:e2e -- --workers=1` | `e2e.log` | exit 0, 120 passed (60 Chromium, 60 WebKit), 0 failed, 0 flaky |

The review-service pytest was not run because nothing under `review-service/` changed.

## Screenshots

Taken in Chromium with `/api` blocked, using a throwaway spec that is not committed. Each run also checked that the page has no horizontal overflow.

- `qa-logs/pdf23/screens/fillable-desktop.png` and `fillable-mobile.png` (`dana.pdf`, 1280 and 375 wide)
- `qa-logs/pdf23/screens/scan-desktop.png` and `scan-mobile.png` (`dana-scan.pdf`)

## Things I was unsure of

- **AI review timing:** the AI clarity review now starts as soon as the file is read, because results load right away. Before, it started only after the person walked the form. It still sends only the on-device redacted text, and the upload page already shows `CLARITY_NOTICE` before a file is chosen. But a misread scan can now reach the AI review before the person has looked at the read. Worth a PO or privacy look if that matters.
- **Rule text not changed:** the engine's `form-not-recognized` flag text still says "Use the guided questions instead." I left the rule text in `src/domain/` alone. For an unrecognized file, answering the questions is still a fair next step.
- **"Edit answers" link:** the results toolbar still says "Edit answers" for uploads too, and goes to the same place as "Fix what we read". I kept it so the manual path is unchanged.
- **Mixed reads:** for `mixed`, the misread note says the file "was read as a picture, from a scan or a photo". A mixed read is a PDF where only part of the text came from OCR, so this is roughly right but not exact.
