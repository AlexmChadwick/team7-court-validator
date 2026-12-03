# Release 1204 (for live user testing, Friday Dec 4, 2026)

Branch `release-1204`, built from `main` plus `final-ux`, `final-docs`, `final-review`, `final-e2e`, `final-mcp`, then the Indiana feedback of Dec 3 (FEEDBACK.md as corrected after QA-20261119-424, and QA-20261119-429). Not deployed. Deploy only after QA PASS.

## What changed for users

- Plain words instead of "file" and "filing" in headings, next steps, chat answers and labels ("before the court sees it", "turn it in", "give it to the clerk", "no fee for this kind of case"). The county control keeps its venue wording.
- Home: "Safety: use a safe device. Quick exit leaves fast. Get help." and "Private: no account. Your PDF stays on this device. A redacted copy goes to the AI review, which may keep it." Both sit above the two start choices, on phone and desktop. Upload repeats the safety cue and says Quick exit cannot erase browser history.
- First-load notice now says exactly when answers leave the device: the file is read on this device, the filled PDF is made on this device, and answers leave only when the review runs on Results or on the form's Review step, as a redacted copy that the outside AI service may keep. Handwriting upload stays off (`VITE_HANDWRITING_READER` unset).
- Guided form: Court moved from step 1 to step 8, after Names, Why, Relationship, Other cases, Address, What they did and What happened. Title "Which county's court will get it?".
- Results cards (standalone Results, including upload results) now have "Go to this question", which opens the form at that question, like guided Review already did.
- Get help adds "Indiana Legal Help" (indianalegalhelp.org) and "Interpreter or disability accommodation" (https://www.in.gov/courts/policies/ada, the Indiana Judicial Branch page, checked Dec 3: contact the bailiff of the court hearing the case, at least 10 days ahead if possible; it quotes IC 34-45-1-3 on the right to an interpreter).
- Wrong document: when an upload is not recognized as PO-0100, the confirm view, Results and the form all say "This may be the wrong document" in plain words and offer another file or the questions.
- "Related by marriage" now gives in-laws as an example. Map "optional" labels say "you can leave it blank".
- Tester card at `/test` (footer link "For testers"): URL, either/or choice, made-up names, what to try.

## Verified already present (not rebuilt)

Yellow means "the court may ask", not wrong (severity legend on Results and guided Review, "Not an error" on cards); startup notice with Quick exit and help; per-finding links on guided Review; public-address step with PO-0104; either/or start choices; "You turn it in yourself"; vague-act guidance on Results; collapsed citations.

## Still open

Witness picker that reuses listed people (FEEDBACK 13); written upkeep process for the bundled form, excerpts and fee line (FEEDBACK 16); paste-the-words path (not built, by choice).

## Checks on the final commit

- `tsc --noEmit`: clean.
- Vitest: 54 files, 786 tests passed.
- Playwright Chromium: 163 passed before the wrong-document confirm tests; the 2 new tests and the touched specs (36) pass.
- Prod config Playwright (Chromium): 131 passed.
- Home words (evidence/home-words.mjs on a local build): phone first screen 147 of 148, desktop first screen 236 of 275, hero 53 of 61. WITHIN BUDGET.
- No em or en dashes added; no AI vendor names added in user copy; no new "file/filing" jargon in headings.
- Screenshots: /workspace/cs4535/friday-audit/evidence/release-1204/ (home phone, home desktop, notice, Get help, confirm view).
