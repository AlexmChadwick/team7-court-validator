# form33 merge and verification

Merged `form29` at `b115ba4` into `form33`, based on the live `a719c3e`. The guided form keeps all 14 steps, the step history and question focus behavior, the local PO-0100 download, and the copy for real details. Uploads still go directly to their results. The first-load notice stays modal and the AI review runs automatically on both review paths.

## Conflict resolutions

- `README.md:3` combines the live project description and privacy disclosures with the guided form and local PDF workflow. Review and chat rates remain 100,000 per IP per hour and 100,000 per site per day (`README.md:99`, `README.md:112`).
- `e2e/app.spec.ts:33` follows the new guided step labels and printable results link. Its review interception block (`e2e/app.spec.ts:139`) checks the automatic redacted POST and retains mocked success, rate limiting, timeout, and offline coverage.
- `e2e/history.spec.ts:110` uses the guided navigation labels and retains the live notice fixture and Quick exit checks.
- `e2e/polish.spec.ts:85` keeps the fictional example in About and uses the new home action. The drop and notice tests wait for the browser state they exercise (`e2e/polish.spec.ts:57`, `e2e/notice.spec.ts:53` in the merge).
- `index.html:8` combines the app description with the unofficial-site wording.
- `src/components/Shell.tsx:12` takes the guided navigation and footer. The live notice and inert background remain at `src/components/Shell.tsx:37`.
- `src/domain/catalog.ts:404` and `src/domain/engine.ts:630` keep the guidance to provide real legal names. The engine wording also keeps the evidence reminder and clarifies the legal-name confirmation (`src/domain/engine.ts:461`, `src/domain/engine.ts:887`).
- `src/pages/AboutPage.test.tsx:27` keeps the fictional example check and adds the guided inline-check copy check. `src/pages/AboutPage.tsx:52` explains the inline checks and local PDF. `src/pages/AboutPage.tsx:64` retains the automatic-review and Anthropic privacy disclosures.
- `src/pages/GlossaryPage.tsx:12` and `src/pages/HelpPage.tsx:26` take the guided form wording for definitions and Quick exit.
- `src/pages/HomePage.tsx:51` takes the guided entry point and explains that only redacted text goes to the automatic review.
- `src/pages/ResultsPage.tsx:105` keeps the automatic review, hidden-print view, and retry status. The shared send check in `src/pages/clarity-run.ts:20` at the merge is also used by the guided Review step at `src/pages/form-finish.tsx:104`.
- `src/pages/ReviewPage.tsx` and `src/pages/review-steps.tsx` were deleted. Their guided replacement is routed at `src/App.tsx:26` and implemented at `src/pages/FormPage.tsx:91`.
- `src/pages/perjury-plain.ts:1` updates the shared gloss comment to refer to the guided form.

- `review-service/server.py:37` and `review-service/chat.py:36` describe Petition Checker and the guided workflow in the reviewer and assistant prompts. The review response at `review-service/server.py:95` also drops the practice wording.

## Task 2 verification

Tested merge commit `f9a89cf4560f1d56787740442992853037826e5d` under Node 22. `npm test` passed 715 tests in 41 files and `npm run build` passed. The full Playwright suite exited 0 across Chromium and WebKit. It passed 209 tests on the first attempt, and the Chromium native file-picker test passed on retry. The Task 3 run replaces the logs under `qa-logs/form33/`.

## Open issues

- The filled PDF uses the bundled Helvetica font. Characters the font cannot print still require correction before download.
- An already downloaded PDF remains on the device after Quick exit. It is a file the user controls.
- Imported files may omit fields the reader did not recognize, especially information on continuation pages. The file correction screen asks users to compare a regenerated form against the original.
- The base branch already contains dash characters in regular expressions and fixtures, including in protected `src/redact/` files. No new literal em or en dashes were added to source or prose.

## Task 3 self-review

- Privacy and request timing (`src/pages/clarity-run.tsx:17`, `src/components/Shell.tsx:117`). Results could start an AI request behind the first-load notice, and the two review pages prepared and posted text independently. Both now use one automatic review after the notice closes. The request contains fixed selection labels and redacted incident text. Structured party names, case notes, and witness names stay in the browser. Only whether witnesses were listed is included. The request is skipped if there is too little incident text or the on-device model cannot start.
- Reset and navigation (`src/clarity/review.ts:264`, `src/state/store.tsx:124`, `src/pages/form-finish.tsx:265`). A request that resolved late could refill the cache after Quick exit. Leaving Review now cancels its browser request, and Start over, Quick exit, and replacing a petition abort active requests and invalidate the in-memory cache. A download in progress stops before creating a file if the user leaves its step. Completed download state holds only status and attachment metadata. The confirmation explains that Quick exit leaves an already downloaded file on the device.
- Focus and browser history (`src/pages/FormPage.tsx:96`, `src/pages/FormPage.tsx:115`). The router entry now drives the step, so the store cannot briefly redirect focus to the old step during navigation. Links from findings focus the question as soon as it renders. Start over tags the fresh first step, and fractional step values are ignored. The form requests that the browser disable autocomplete.
- Labels and keyboard (`src/pages/form-steps.tsx:42`, `src/pages/form-steps.tsx:463`). Group hints are attached to fieldsets for screen readers, incident cards have accessible names, and adding or removing a case, animal, weapon, or phone focuses the appropriate row. The AI live regions announce progress and results without an enclosing busy flag suppressing updates.
- Printable results (`src/pages/ResultsPage.tsx:49`, `src/pages/FormPage.tsx:209`). The printable check now includes the guided form findings, including text that will not fit the PDF. Opening it from the upload path still uses the upload rule checks. The correction flow tells users to compare a regenerated PDF with the original because the reader can miss fields.
- Copy and obsolete code (`src/components/NoticeDialog.tsx:67`, `src/pages/AboutPage.tsx:18`, `src/clarity/review.ts:154`). The notice and About explain both ways to use the app. The upload screen discloses automatic review, the README reflects the current sample and upload paths, and older review responses lose the legacy practice wording. The unused opt-in request helper is gone.
- Regression coverage. Browser tests check that the guide waits for the notice, that only the expected redacted payload is posted, that no request is made without the model, that a finding survives in printable results, and that keyboard focus follows case row changes. Client tests cover request cancellation and a late completion after a cache clear. Browser checks also wait for the notice before intercepting review and verify the live region stays available during loading.
- Repeated Quick exit and reload (`src/lib/step-history.ts:34`, `src/pages/FormPage.tsx:129`). Quick exit now starts one history jump even if Esc is pressed repeatedly. The form stores the starting history index alongside the step number so Quick exit can skip the form entries even after a reload. Neither value contains answers.
- Entry and return steps (`src/state/store.tsx:53`, `src/state/store.tsx:138`, `src/pages/ResultsPage.tsx:245`). Removed the obsolete step 7 default after an upload or a results sample. The main form entry starts at the court question, and Edit answers from the guided printable results returns to Review.
- Names repeated in incident text (`src/pages/clarity-run.tsx:36`). The local name filter now uses witnesses, protected household members, other case names, named animals, and phone account holders as well as the petitioner and respondent. A browser regression checks the POST after a witness's name appears in both fields.
- Finding headings (`src/pages/finding-card.tsx:99`). Finding titles sit one heading level below the section title, and their detail headings sit one level below the finding title.

## Task 3 verification

Verified the code at `4e6f1b280a7f58c3a4cf7fe53d082add05e09c71` with Node 22.23.5. The report and logs are committed separately so their SHA can identify the exact code revision tested.

- `npm test` passed all 716 tests in 41 files.
- `npm run build` exited 0.
- Full Playwright across Chromium and WebKit exited 0. Of 218 tests, 213 passed on the first attempt and five passed on retry. The five were Chromium phone viewport fit and WebKit scanned PDF import, Enter on the guided form, finding-to-question focus, and Quick exit from the home page. Four of the first attempts ran for more than nine minutes during the interruption, and the other timed out at its assertion. The new witness-redaction and repeated-Esc cases passed on the first attempt in both engines.
- `qa-logs/form33/` contains the three command logs. The browser run used four workers, CI retries, and disabled traces. It added no screenshots.

Final SHA 4e6f1b280a7f58c3a4cf7fe53d082add05e09c71
