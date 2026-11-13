# polish28 report

Code commits tested: 2b26ab1 (copy and rename) and 12f0767 (two e2e wording fixes). All logs say "Commit tested: 12f0767852ae9e86cd4b0fd316d50691233c7024".

## Why

A peer team said "Court Document Validator" sounded like a tool for court staff, and the pages had a lot to read. The site is for people filing Indiana form PO-0100 on their own.

## Every visible copy change (old to new)

Name
- Header, footer, About, page titles: "Court Document Validator" to "Petition Checker". Page titles read "<page> · Petition Checker".
- Meta description: "A class prototype that checks a practice copy of Indiana protection-order form PO-0100 ..." to "Petition Checker helps you check your Indiana protective order petition (form PO-0100) before you file. Practice tool. Not legal advice."
- README title and Dockerfile comment renamed. The npm package name is unchanged because it is not user-facing. There is no manifest file.
- About: "The Court Document Validator is a class prototype ... a pre-filing checker for a self-represented person who has finished ..." to "Petition Checker is a class prototype ... It helps you, if you are filing on your own, look for gaps in a finished Petition for an Order for Protection (form PO-0100) before you e-file ..."
- The banner "Practice tool by Northeastern AI for Impact, Team 7. Not an official court site." is unchanged.

Footer (all pages)
- "This is not legal advice and not an official court website. A judge decides every petition." to "This is not legal advice. A judge decides every petition." (the banner already says not an official court site)
- The sources paragraph is now inside a closed Details, "Sources we quote". Same text, "Sources quoted in the check:" dropped.
- "Team 7 · Northeastern AI for Impact · Practice tool for Indiana form PO-0100." to "Petition Checker · a practice tool for Indiana form PO-0100." (the banner has the team)

Home
- Small label "Indiana protection-order petition check": removed.
- Heading "Look over a petition before you file it." to "Check your petition before you file it."
- New line under the heading: "For people filing for a protective order in Indiana. Check your PO-0100 before you file."
- Intro "Check a finished Petition for an Order for Protection, Indiana form PO-0100. After the read, this tool points out gaps the court's own instructions list as common reasons an emergency order is denied. It does not tell you whether a judge will sign an order." to "We point out gaps the court's instructions list as common reasons an emergency order is denied. We cannot tell you if a judge will sign an order. We do not file anything."
- "Two ways to start" to "Pick a way to start".
- "You have a filled-in PO-0100" to "Your PO-0100 is filled in".
- "Open the PDF, or a photo or scan of the paper form. It is read on this device and the check runs right away." to "Add the PDF, or a photo or scan of the paper form. The check runs right away."
- Button "Check my finished petition" to "Check your petition".
- "Answer the same questions the form asks, one step at a time, then see the check." to "Answer the form's questions one step at a time. Then see your check."
- "You have not filled it in yet" and "Answer the questions instead" are unchanged.
- "Use made-up names. Do not type a real address, Social Security number, or date of birth. Answers stay in this tab's memory only. Refreshing the page erases them, unless you opened a built-in practice link." to "Practice with made-up names. Do not type a real address, Social Security number, or birth date. Answers stay in this tab and are erased when you refresh."
- "What it checks" to "What we check". The six items are now inside a closed Details, "See the six things", and are worded as short questions (for example "Is it a county the form allows?").
- The two boxes "What it will not do" and "When you are unsure" became one box, "Not sure what to do?": "Talk with a domestic-violence advocate or call the statewide hotline. Court staff cannot give legal advice, but an advocate can. The Get help page lists the numbers the courts print." The "gives no legal advice", "does not file" and "does not predict a judge" sentences were removed here. Filing and judge now appear once, in the intro. Legal advice is in the footer, plus the court staff sentence.

Upload
- Page title and heading "Check my finished petition" to "Check your petition".
- Lead "Open a finished PO-0100. The file stays in this browser. It is not uploaded and it is not saved." to "For people filing for a protective order in Indiana. Check your PO-0100 before you file." (QA 5a: the lead's privacy sentences are gone, the privacy card stays)
- Privacy card text "A scan or photo is read on this device, and it can get letters wrong. The check runs as soon as the file is read. If something was read wrong, you can fix what we read and check again." to "Nothing is uploaded or saved. The check starts as soon as your file is read. A scan or photo can be read wrong, and you can fix what we read." The card heading and the CLARITY_NOTICE line are unchanged.
- File hint "Use a fillable PDF, a printed PDF, or a photo of the form. On a phone you can take a photo now." to "On a phone, you can take a photo now." (file types and limits are only in the drop zone line)
- "Drop your PO-0100 here or choose a file" to "Drop your PO-0100 here, or choose a file".

Results
- Top label "Practice checklist · Not a court order · Not legal advice" to "Practice checklist · Not a court order".
- "N total · Personal details are hidden in this copy." to "N total". The checkbox already shows the state.
- "Make a redacted copy to show an advocate" to "Make a private copy for an advocate".
- Hide-details help "Names, addresses, phone numbers, dates of birth, IDs, and case numbers are replaced with [REDACTED] before this page is shared or printed. The rule check itself still uses the answers in this tab." to "Names, addresses, phone numbers, birth dates, IDs, and case numbers show as [REDACTED] when you print or share. The check still uses your answers."
- What we read panel: "Each finding says what to change in your petition. Make those changes in your PDF or on the paper form. This page does not edit your file." to "Make changes in your PDF or on the paper form. This page cannot edit your file."
- Letters-can-be-misread note: "Before you change your PDF, check what we read. If something was read wrong, fix it in the questions, then check again." to "Check what we read before you change your PDF."
- AI review card (QA 5b): "Only a redacted copy of your answers goes to the AI reviewer. It looks for missing when, where, what, and who was there, unclear wording, and boxes that do not match the story. It is not legal advice." to "Only a redacted copy of your answers goes to the AI reviewer. It looks for missing details and unclear wording." The line "AI suggestions, not legal advice" above it stays, so it is said once in the card.
- AI suggestion cards: "An AI wrote this from the redacted text. It can be wrong, and it is not legal advice. Only answer with what is true." to "... It can be wrong, and it is not legal advice." The truth reminder shows once, above the list.
- "Before you file the real forms" to "Before you file". "The reminder above about telling only the truth applies when you sign." to "... about telling the truth ...". "If a hearing is set, go. The form says the court may dismiss ..." to "... The court may dismiss ...". "If you are unsure what to write, talk with an advocate before you file. Do not add facts that did not happen." to "Not sure what to write? Talk with an advocate before you file."

Not changed: anything in src/domain, src/redact, CLARITY_NOTICE, TRUTH_NOTE, the summary sentences, citations, finding titles and rule text, Quick exit, Esc hint, and the banner.

## Page heights (px, scrollHeight; before is d67264f)

| Page | 1280 before | 1280 after | 390 before | 390 after |
|---|---|---|---|---|
| Home | 1397 | 1217 | 2485 | 1771 |
| Upload | 1023 | 1025 | 1359 | 1246 |
| Results | 2687 | 2662 | 4119 | 3846 |

Upload at 1280 is 2 px taller because the new "who this is for" line was added. Results used the filled fictional PO-0100 PDF with the AI service blocked, so the AI card shows its "skipped" state. See qa-logs/polish28/heights.log.

## Notes

- "Each fact once per page" is met for the page body. The footer is site-wide and still says "not legal advice" once, and the AI card and upload privacy card carry the CLARITY_NOTICE sentence, which includes it. AI suggestion cards repeat "not legal advice" on each card, as before. When the AI replies, its own disclaimer text also shows.
- QA 5c: the premise did not match git. The pdf23, pdf24, polish25 and polish26 .log files were first added by a6bbe3d (the polish27 code commit), not by d67264f, which added none of them. polish27-report.md now says that. It did not say they were already tracked, so I added a corrected note rather than changing a wrong sentence.
- New unit test file src/pages/HomePage.test.tsx. Updated tests for Upload, read panel and two e2e specs.

## Tests

- npm test: passed (see qa-logs/polish28/npm-test.log).
- npm run build: passed.
- Full Playwright e2e: 156 passed (chromium and webkit). A first run had 4 failures from old wording in two e2e checks, fixed in 12f0767 and rerun in full.
- Mobile check: passed.
- No src/redact, LICENSE, .github or src/domain changes. No new em-dashes. No "..." in comments.
- Logs: qa-logs/polish28/. After screens at 1280 and 390 (home, upload, results): qa-logs/polish28/screens/.

The report is committed after the code, so it names the code commit.

Final SHA 12f0767852ae9e86cd4b0fd316d50691233c7024
