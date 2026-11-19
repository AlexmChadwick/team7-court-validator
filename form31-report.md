# form31 report

Code verified: `08bdf18c845635cb3ab4bfd34014c8b6e71f362a`.

## QA findings 1 through 14

1. Complete. The guided form now expects real details. User-facing practice-tool and made-up-name wording was removed from the form, checks, site shell, About page, results, FAQ, README, and sample descriptions. The footer still says "Not an official court site" (`src/components/Shell.tsx:42`, `src/components/Shell.tsx:123`, `README.md:5-7`). Regression coverage: `src/pages/real-details-copy.test.ts:4-27` and `e2e/polish.spec.ts:85-97`.
2. Complete. One-line fields shrink to 6 point text and never use attachment notes. Values that still do not fit create a likely-denial finding that holds download (`src/form/po0100-fill.ts:71-86`, `src/form/po0100-check.ts:43-58`). Long court and name coverage is in `src/form/po0100-fill.test.ts:76-156` and `e2e/form-nav.spec.ts:128-155`.
3. Complete. `Inc2Place`, `Inc3Place`, and `Weapon1` through `Weapon6` now match their measured printed lines (`src/form/po0100-layout.ts:96-104`, `src/form/po0100-layout.ts:184-189`). Regression coverage: `src/form/field-map.test.ts:41-49`.
4. Complete. Current privacy copy consistently says answers are kept in memory only and are not saved (`README.md:7`, `src/state/store.tsx:20`, `src/pages/FormPage.tsx:195-199`).
5. Complete. An override reports the natural singular or plural count of must-fix items left unfixed (`src/pages/form-finish.tsx:242-251`). Regression coverage: `src/pages/form-steps.test.tsx:92-102` and `e2e/form.spec.ts:142-153`.
6. Complete. Enter is stopped in one-line inputs and selects, while textareas retain line breaks and only Continue advances (`src/pages/FormPage.tsx:39-45`, `src/pages/FormPage.tsx:172-180`). Unit and browser coverage: `src/pages/form-nav.test.tsx:12-27`, `e2e/form-nav.spec.ts:30-54`.
7. Complete. Each form move adds a history entry containing only a step number. Back and Forward restore steps and in-memory answers; Quick exit backs past form entries before wiping and leaving (`src/pages/FormPage.tsx:113-134`, `src/lib/step-history.ts:1-59`, `src/state/store.tsx:143-161`). Browser coverage: `e2e/form-nav.spec.ts:56-83`, `e2e/form-nav.spec.ts:98-126`.
8. Complete. Step 13 is "Review your answers," the page title matches the "Fill out your petition" navigation label, and the tab title contains the current step (`src/form/steps.ts:3-16`, `src/pages/FormPage.tsx:29-37`). Coverage: `src/pages/form-nav.test.tsx:29-44`, `e2e/form-nav.spec.ts:85-96`.
9. Complete. README and FAQ describe both filling a petition and checking a finished one (`README.md:5`, `src/chat/faq.ts:90`).
10. Complete. About explains that checks update while the user types and do not interrupt with pop-ups (`src/pages/AboutPage.tsx:49-55`). Coverage: `src/pages/AboutPage.test.tsx:34-43`.
11. Complete with the approved warning fallback. The app detects characters Helvetica cannot print, lists them on their step as a likely-denial finding, marks the related field, and holds download. PDF generation replaces unsupported characters only as a final safeguard (`src/form/po0100-metrics.ts:47-68`, `src/form/po0100-check.ts:90-158`, `src/form/po0100-fill.ts:158-166`). Coverage: `src/form/po0100-fill.test.ts:57-61`, `src/form/po0100-fill.test.ts:214-223`, `src/form/po0100-fill.test.ts:296-311`.
12. Complete. Blank-form loading failure and browser file-generation failure have separate messages (`src/pages/form-finish.tsx:270-286`). Coverage: `src/pages/form-steps.test.tsx:66-89`.
13. Complete. Attachment headings strip raw underscore blanks and dangling punctuation (`src/form/po0100-fill.ts:168-176`). Coverage: `src/form/po0100-fill.test.ts:63-72`.
14. Complete. Related controls receive `aria-invalid` and `aria-describedby`; final finding cards offer "Go to this question" and restore focus to that field (`src/components/fields.tsx:23-57`, `src/pages/finding-card.tsx:77-119`, `src/pages/FormPage.tsx:136-157`). Coverage: `src/pages/form-nav.test.tsx:46-78`, `e2e/form-nav.spec.ts:128-144`.

## Additional form31 corrections

- The initial form history entry is tagged once on mount so Back does not gain duplicate entries (`src/pages/FormPage.tsx:119-126`).
- Question-link focus waits until the destination step is rendered, preventing the step heading from stealing focus in WebKit (`src/pages/FormPage.tsx:136-157`).
- Phone e2e navigation opens the folded step list before choosing a step (`e2e/form-nav.spec.ts:15-20`).

## Evidence and tests

- `npm test`: 41 files and 714 tests passed. See `qa-logs/form31/npm-test.log`.
- `npm run build`: passed. See `qa-logs/form31/npm-build.log`.
- Full Playwright suite: exit 0, 191 passed and 5 passed on retry across Chromium and WebKit. See `qa-logs/form31/e2e.log`. The matching browser binaries were installed after `npm install` replaced the Playwright package while leaving an older browser cache.
- Filled and long-name PDFs plus page renders are under `qa-logs/form30/`.

## Open issues

1. The official blank PDF is flat, so the app adds named overlays rather than filling an existing AcroForm. A future official fillable release should replace the measured overlay map.
2. The bundled Helvetica font cannot print every Unicode character. The implemented fallback blocks download with a per-step warning instead of bundling a new font and license notice.
3. The final e2e run encountered five extreme host scheduling stalls. All five passed automatically on retry and the suite exited 0. The preceding no-retry run passed 195 of 196, with its lone Quick Exit case passing three immediate focused repeats.

Final SHA 08bdf18c845635cb3ab4bfd34014c8b6e71f362a
