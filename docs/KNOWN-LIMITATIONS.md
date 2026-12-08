# Known limitations

Each limit cites a test, a source line or a doc. Scope items marked "pending Alex" are not decided.

## What the tool reads and checks

- **PO-0100 Rev 07/2026 layout only.** The recognizer and parser are written against that revision. The official PDF is not fillable, so the app writes its own fields over the printed blanks (docs/po0100-field-map.md; src/import/fields.ts "Rev. by OJA" footer handling; fixtures in src/import/build-fixtures.ts). A different revision may read poorly. No test covers another revision: source needed.
- **Up to 3 incidents read from a file.** The About page says "A file fills at most three incidents. The question path still holds eight." (src/pages/AboutPage.tsx, About text on reading files).
- **File size and pages.** 15 MB and 20 pages (src/import/limits.ts `MAX_BYTES`, `MAX_PAGES`); OCR reads at most 10 pages (`OCR_PAGE_LIMIT`). HEIC photos are not decoded (AboutPage.tsx; `FileKind` "heic" in limits.ts).
- **OCR can misread.** Scans and photos are read with English OCR in the browser; the upload flow shows a "Letters can be misread" warning and a confirm step so the person fixes what was read (e2e/app.spec.ts "Fix what we read" flow; src/pages/read-from-file.tsx, src/pages/ConfirmRead.tsx).
- **Rules flag gaps; they cannot say what a judge will do.** Every flag cites PO-0102, the Deskbook or the statute (src/domain/citations.ts; src/domain/engine.test.ts "gives every flag a source document, location, and quote"). The evaluation set is written by the team, not drawn from real filings (docs/EVALUATION.md, "What was not evaluated").
- **The rules are Indiana PO-0100 only.** See docs/SCALING.md.

## Privacy and redaction

- **Redaction cannot catch everything.** The on-device name finder and pattern scrubs run before any text leaves the browser, and a server-side scrub runs again, but no redactor is perfect. The results page says "Only the basic checks ran" when the name finder does not start (src/pages/results-status.ts `PATTERNS_ONLY`). The server tests (review-service/tests) cover spoken email, spelled numbers, spaced DOB labels, identity gates and combining marks, and the red-team and paraphrase fuzz modules; passing them does not prove coverage of unseen phrasings.
- **The AI review depends on an outside service.** If it is down, busy or capped, the page says the review is unavailable and the rule checks stand (src/clarity/review.ts `CLARITY_UNAVAILABLE`; src/clarity/review.test.ts). An outside AI service may keep the redacted text under its standard terms. Whether production runs with zero data retention is open (docs/DECISIONS.md).
- **The Nov 24 review 503 was never explained.** Production returned 503 reason=error on clarity calls after the site47 deploy, on both service versions (/workspace/cs4535/site47-deploy-note.md). Lane B could not reproduce it locally (friday-audit lane-b-report.md, Task 3). Root cause unknown.
- **Handwriting reader is off.** The default build does not include it (src/import/handwriting.ts flag; src/import/handwritingFlag.test.tsx). The service answers 404 for `/api/read-handwriting` (Lane B report, Task 3). Handwritten forms rely on on-device OCR plus the confirm step.
- **Quick exit cannot clear history outside the tab.** It clears this tab's storage, replaces the page and opens weather.gov (src/lib/safety.ts `QUICK_EXIT_URL`; e2e/home-layout.spec.ts "Quick exit deletes localStorage..."). It cannot erase the browser's own history entries, downloads, or what a person saved to disk (the filled PDF is a download). Back-button behavior is covered by e2e/history.spec.ts; other browsers and extensions are untested: source needed.
- **Back after Quick exit.** Browsers do not let a page delete earlier history entries, so the site pushes one extra entry when it is opened and Quick exit goes back to the entry below it and replaces that with the exit site; this only works if the extra entry was pushed on entry (src/lib/step-history.ts `markEntry`; e2e/safety.spec.ts "Back from weather.gov goes to the site you came from"). If the person moves within the site in a way that loads the page again after that, such as a reload or a typed address, those loads push entries the page cannot reach without reloading, so Back from the exit site may land on an earlier site screen, and Forward from the exit site can still reopen a site screen. Safari limits script-pushed entries in some cases, and then Back may also land on a site screen.

## Browsers

- Safari 15.0 and later can read typed or fillable PDFs; OCR and the AI review path need Safari 16.4 or later (README.md "Browser support"; src/lib/compat.ts adds the missing functions). No claim is made for other browsers beyond current Chrome, Edge and Firefox in the README.
- Only Chromium end-to-end tests run in this environment. WebKit is configured in playwright.config.ts but not installed here (qa rules), so WebKit e2e was not run this round.

## Resources and map

- **The map has 9 entries.** The resource directory holds 9 entries (src/content/resources.ts; mcp-service find_resources returns the same data). They are not exhaustive and each needs Alex's verification before anyone relies on it. County coverage is thin: `find_resources {county}` returns an empty result plus a hint for counties with no entry.
- Anyone can suggest a place; a person approves it before it appears (README.md, map-service).

## MCP

- The MCP address is public with no login and open to anyone; it returns legal information only and rejects unknown fields (mcp-service/README.md "Limits"). Per-field caps are 3,000 characters and 6,000 in total.
- Custom connectors need certain paid or work plans in some AI apps (About page, MCP section; mcp-service/README.md).

## Out of scope pending Alex's confirmation

Citation review, a brevity score, and conformance items such as case number format, certificate of service, margins and fonts, and the Trial Rule 11 signature block are outside the PO-0100 scope Team 7 built (friday-audit/TASKS.md, "Items for Alex" item 2).
