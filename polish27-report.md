# polish27 report

Code commit tested: 0aeb9cbf209f6ac2c3c92b76b3567d09ebe7e4d5

## What changed

- The perjury reminder shows once on results. The banner above the findings stays. The checklist item now only says to sign and date PO-0100 and points back to that reminder. No change in src/domain.
- Upload page: heading is "Your file stays on this device". The AI line is "Only a redacted copy of your answers goes to the AI reviewer. It is not legal advice." This is the CLARITY_NOTICE text, so the Review page uses the same wording. The results AI review card uses the same sentence once. The AI sentence appears once on each page.
- Upload page: file types and limits appear only in the drop zone line. They were removed from the privacy card and the field hint. The "Main way" eyebrow is gone.
- .gitignore now unignores qa-logs/**/*.log and qa-logs/**/*.png, so nested logs and screens are committed.
- Before this, the older logs were not tracked. The pdf23, pdf24, polish25 and polish26 .log files were first added by a6bbe3d, the code commit that changed .gitignore. (Corrected in polish28: an earlier note implied they were already tracked, and a later note said d67264f added them. git history shows a6bbe3d.)
- Finding cards are collapsed by default. A card shows the severity label, the title, and "What to change". Everything else (what we found, the rule, the question, sources) is inside the native Details disclosure, which works with keyboard and screen readers. Print still opens every Details. Cards also got tighter padding on phones.
- Results at 390 wide: 6478 px before, 4802 px now (see qa-logs/polish27/heights.log).

## Notes

- The "What to change" label is now bold inline text, not a heading, to save height.
- AI suggestion cards were not collapsed further. They keep their warning visible and fold the question into Details, as before.

## Tests

- npm test: 647 passed, plus the new upload and card checks (see the log).
- npm run build: passed.
- Full Playwright e2e: 156 passed.
- Mobile check: passed.
- No src/redact, LICENSE, .github, or src/domain rule logic was changed. No new em-dashes or "..." in comments.
- Logs are in qa-logs/polish27/. After screens at 1280 and 390 (home, upload, results) are in qa-logs/polish27/screens/.

The report is committed after the code, so it cannot hold its own SHA. This is the code commit.

Final SHA 0aeb9cbf209f6ac2c3c92b76b3567d09ebe7e4d5
