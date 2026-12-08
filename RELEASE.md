# Release 1204 (for live user testing, Friday Dec 4, 2026)

Branch `release-1204`, built from `main` plus `final-ux`, `final-docs`, `final-review`, `final-e2e`, `final-mcp`, then the Indiana feedback of Dec 3 (FEEDBACK.md as corrected after QA-20261119-424, and QA-20261119-429). Not deployed. Deploy only after QA PASS.

## What changed for users

- Plain words instead of "file" and "filing" in headings, next steps, and chat answers ("before the court sees it", "turn it in", "give it to the clerk", "no fee for this kind of case"). The county control keeps its venue wording.
- Home: "Safety: use a safe device. Quick exit leaves fast. Get help." and "Private: no account. Your PDF stays on this device. A redacted copy goes to the AI review, which may keep it." Both sit above the two start choices, on phone and desktop. Upload repeats the safety cue and says Quick exit cannot erase browser history.
- First-load notice now says exactly when answers leave the device: the file is read on this device, the filled PDF is made on this device, and answers leave only when the review runs on Results or on the form's Review step, as a redacted copy that the outside AI service may keep. It adds "Redaction can miss some details." Handwriting upload stays off (`VITE_HANDWRITING_READER` unset).
- About: the review paragraph now says the review runs on Results and on the guided form's Review step, that redaction catches common details but can miss some (review-service/README.md:19-24 says the scrubs are regular expressions with no guarantee), and that chat text, if chat is turned on, is scrubbed the same partial way. It no longer says the unredacted wording is never sent. Kept as is and credited: final-ux About line that the outside service may keep redacted text, the chat notice (CHAT_NOTICE, asks people not to type names, addresses, phone or case numbers), the header line "Quick Exit clears this page and your answers on this device."
- Guided form: Court stays at step 1, as in final-ux (`src/form/steps.ts`). The court title stays in plain words: "Which county's court will get it?". Current FEEDBACK.md item 11 does not support moving venue later for this release. It records O'Malley's later-venue comment and then says the request stays open, separately from the skip path already in final-ux. Quote, FEEDBACK.md item 11: "Action: keep the later-venue request open separately from the skip path. On Friday, test whether testers discover they can leave court and county blank, and whether an after-hours tester still sees those unresolved fields at Review." The earlier O'Malley 10:24 note in the same file is the open request, not Friday's change: "first is like what happened, who are the people and what happened and like why are you filing this?" Testers can still continue with court and county blank; unresolved fields still show at Review.
- Results cards (standalone Results, including upload results) now have "Go to this question", which opens the form at that question, like guided Review already did.
- Get help adds "Indiana Legal Help" (indianalegalhelp.org) and "Interpreter or disability accommodation" (https://www.in.gov/courts/policies/ada, the Indiana Judicial Branch page, checked Dec 3: contact the bailiff of the court hearing the case, at least 10 days ahead if possible; it quotes IC 34-45-1-3 on the right to an interpreter).
- Wrong document: when an upload is not recognized as PO-0100, the confirm view, Results and the form all say "This may be the wrong document" in plain words and offer another file or the questions.
- "Related by marriage" now gives in-laws as an example. Map "optional" labels say "you can leave it blank".
- Tester card at `/test` (footer link "For testers"): URL, either/or choice, made-up names, two fictional test files, eight things to try (task 4 ends at 13. Review; task 5 starts from the site links, then the garden flyer).
- Tester files served by the site (copied from public/ into dist, served by nginx `try_files $uri`):
  - https://po-checker.chadwicklabs.com/samples/sample-petition-casey.pdf (filled PO-0100, fictional Casey Nguyen and Taylor Brooks, stamped "FICTIONAL SAMPLE FOR PRACTICE", same file as e2e/fixtures/samples/casey.pdf)
  - https://po-checker.chadwicklabs.com/samples/wrong-document-garden-flyer.pdf (one page community garden flyer, stamped "FICTIONAL TEST FILE", made with reportlab)

## Verified already present (not rebuilt)

Finding-card anchors and "Go to this question" (Results now passes the existing FlagCard `question` prop; no new card code); DV and advocacy programs in resources.ts:22-39; the form already lets someone who does not know the county go on. Yellow means "the court may ask", not wrong (severity legend on Results and guided Review, "Not an error" on cards); startup notice with Quick exit and help; per-finding links on guided Review; public-address step with PO-0104; either/or start choices; "You turn it in yourself"; vague-act guidance on Results; collapsed citations.

## Still open

Witness picker that reuses listed people (FEEDBACK 13); written upkeep process for the bundled form, excerpts and fee line (FEEDBACK 16); paste-the-words path (not built, by choice); service and contact detail for the local-program links already in Get help (FEEDBACK 8).

## Checks on the final commit

- `tsc --noEmit`: clean.
- Vitest: 54 files, 786 tests passed. UploadPage.test.tsx now allows exactly the two tester PDFs in public/samples and still forbids sample links on Upload.
- Playwright Chromium (full suite): 169 passed.
- Prod config Playwright (Chromium): 137 passed, both with E2E_PORT set and with E2E_PORT unset (default port 4173).
- review-service (pytest): 1116 passed, 1 skipped, 6 xfailed, 33 subtests passed.
- MCP service (vitest): 14 files, 500 tests passed.
- Home words (evidence/home-words.mjs on a local build): phone first screen 147 of 148, desktop first screen 236 of 275, hero 53 of 61. WITHIN BUDGET.
- No em or en dashes added; no AI vendor names added in user copy; no new "file/filing" jargon in headings.
- Screenshots, retaken on this commit: /workspace/cs4535/friday-audit/evidence/release-1204/ (phone 390x844 and desktop: home, first-load notice, /test with test files, casey upload results, garden-flyer wrong-document, results, guided Review, About privacy, Get help interpreter entry).
