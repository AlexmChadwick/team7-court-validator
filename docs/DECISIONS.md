# Decisions

Dated, each with a source. Anything without a source is marked `source needed`.

| Date | Decision | Source |
|---|---|---|
| 2026-10-21 | Scope is Indiana form PO-0100 for a self-represented petitioner; persona Dana, stalking grounds. | /workspace/cs4535/friday-audit/evidence/product-decision-doc.txt |
| 2026-10-21 | First build: a pre-filing check for PO-0100. Fixed rules decide every flag and each quotes its source; red for a listed denial reason, yellow for worth checking; nothing is saved; Quick exit, also on Esc. | commits 62d837b and 1fdc8d4 (Oct 21 Eastern; stamped Oct 22 UTC) |
| 2026-10-21 | Upload a finished petition; its incident text, with names removed on the device, goes to an AI review. | commit 0ece7e3 |
| 2026-10-22 | Nothing is sent to the AI review if the on-device redaction model doesn't load. Denial flags are withheld when an upload's form isn't recognized: uploads were "scoring unread fields as listed denials". | commit c0539d8 |
| 2026-10-23 | Hosting on a VPS behind Traefik (nginx site container and po-review). The review calls Claude Code with every tool turned off; with a subscription login or a normal API key, standard data retention applies. | commits df1b90c and c60205c |
| 2026-10-27 | Public resource map with moderated submissions (map-service, SQLite) and a chat assistant (/api/chat). | commits 1458017 and 2fdf2d9 |
| 2026-10-30 | The AI review gives suggestions only, labeled next to the rule flags. Its prompt forbids legal advice, outcome predictions and any suggestion to add events, facts or witnesses; a filter drops findings that do. | commit 0a5cbc8 |
| 2026-11-04 | The old-incidents check is restored with its 180-day cutoff labeled as this tool's own threshold, not a rule from the sources. It had been removed the day before as unsupported. | commits af1b240 and 8f43a70 |
| 2026-11-05 | The review service redacts again; a failed redaction returns 503 redaction_failed and never calls the model. | commit 20c353f |
| 2026-11-05 | No project license is chosen: "no owner decision was found, so it is left open." | commit 6f1b40c |
| 2026-11-13 | The practice check becomes a guided form that fills the official PO-0100 PDF in the browser. | commit 8792554 (merged to the live app in f9a89cf, Nov 19) |
| 2026-11-13 | MCP service with check_petition, explain_rule, find_resources and list_rules; check_petition runs the fixed rules with no AI reviewer. | commits 1ba0430 and 2dbfea1 |
| 2026-11-17 | The AI review runs by default; the opt-in checkbox added that morning is removed. Quote: "Alex ruling: ZDR in production." | commits caf26f2 and 4afb6e1 |
| 2026-11-20 | Every upload pauses on the page image and an editable field list, flagged values first, before the check runs. | commit f154131 |
| 2026-11-20 | Handwriting reader route added; it sends an unredacted page image and "must only run against a zero-data-retention" account. | commit 42e8142 |
| 2026-11-24 | Handwriting reader stays off by default (flag folded at build time). No READ_* env, no switch. | commits 940a826 and 72c0bd0; src/import/handwritingFlag.test.tsx |
| 2026-11-24 | Site47 frontend deployed; review service rolled back to app-v12 after a 503 reason=error. | /workspace/cs4535/site47-deploy-note.md |
| 2026-11-29 | MCP 1.1.7 deployed from 6de900c. | /workspace/cs4535/mcp55-deploy-note.md |
| 2026-12-01 | Rate limits stay at 100000 everywhere for the class demo. | review-service/README.md; mcp55-deploy-note.md |
| 2026-12-01 | Alex approved making the checker functionally complete by Friday Dec 4. | /workspace/cs4535/qa-logs-friday-common-rules.md (as quoted there) |
| 2026-12-01 3:51 PM ET | The About MCP setup section may name client apps (Claude Desktop, ChatGPT, Cursor, VS Code). Nowhere else. Quote: "Yeah you can name specific apps". | friday-audit/evidence/alex-ruling-2026-12-01-1551-mcp-client-apps.md |
| 2026-12-01 | No site copy names which AI service runs the review. Retention wording: an outside AI service may keep the redacted text under its standard terms. | friday-audit/TASKS.md Task 4 |
| 2026-12-01 | Home is an either/or choice: upload a finished petition or fill out the guided form; Word list, About and map moved to /words, /about, /map. | friday-audit/TASKS.md Task 1 |
| 2026-12-01 | Yellow means "worth checking", not "wrong as written"; red keeps "Listed denial reason" (tied to PO-0102). | friday-audit/TASKS.md Task 1 Part C |
| 2026-12-01 | Final integration branch is final-1204 (site47 + mcp55 + test-only 23726e4). | friday-audit/reports/lane-b-report.md Task 2 |
| 2026-12-03 | Changes from Indiana stakeholder feedback: plain words instead of "file", a privacy and safety line near the top, a tester card. Court and county moved after what happened, then back to step 1 the same day. | commits 89e575b, 80133ec and 0b5c2ca; e2e/feedback-1203.spec.ts |
| 2026-12-03 | Meeting follow-up: one-screen home, Get help in the header, Esc as Quick exit everywhere including text fields, the e-filing page linked as the official tool, upload results shown all at once and grouped. | commit 4e0cf50 |
| 2026-12-04 | Redesign: each check sits on the answer it is about; nothing blocks the download; the chat widget is removed (/api/chat is still served). | commits 7599b79, 53ec095 and 33aeabf |
| 2026-12-04 | The planned Friday tester session (RELEASE.md, "Release 1204") did not happen for Team 7's project. | Team 7 project lead, Dec 17 |
| 2026-12-08 | "Dec 4 meetings" items built by the bot; most UI items undone the same day, keeping the bot's fixes. | commits c0d3bf9 to 49755b5; commit 3dcbbbf |
| 2026-12-08 | Answers expire after 20 minutes idle (30 minutes since Dec 4). | commits cddb0dd and 7599b79 |
| 2026-12-08 | The review send fails closed. | commit 66dab5c |
| 2026-12-08 | The Welcome and About screens again say the AI service doesn't keep what it reads, marked in the code as a demo line stating team policy. This reverses the Dec 1 retention wording for those screens. | commit 3dcbbbf |
| 2026-12-13 | Pilot proposed to OJA: Allen County's online filings; setup in January, a 30-day baseline in February, March to May 2027, a report in June; staff record each denied online petition's PO-0102 reason; rules only if the court's AI account isn't ready; the team runs it, then the Office of Court Technology. | Team 7 memo and deck, Dec 18, 2026 (not in this repository) |
| 2026-12-15 | Pilot cost: about $2,400 for 90 days (range $1,600 to $3,300). | Team 7 memo, source 12 |
| 2026-12-15 | PRs #8 and #9 merged to main (d2940f4) and deployed. | docs/DEPLOY.md |

## Open

- **Zero data retention, for the next team to decide.** The Welcome and About screens say the AI service doesn't keep what it reads, but the review service signs in with a subscription login, so standard retention applies (README.md, review-service/README.md). Either move the review to an API key under a zero-data-retention agreement, or change that wording. The handwriting reader waits on the same answer.
- **License:** none chosen (row 2026-11-05). The court can't reuse or change the code without one.
- **Scope:** whether citation review, a brevity score and conformance checks are in scope: open (Items for Alex 2).
- **Wording options QA raised, not built:** "protection order" everywhere instead of "protective order"; rewording imperative worth-checking rule text; renaming red from "Listed denial reason" (Items for Alex 4).
- **The "Dec 4 meetings" item list** that the Dec 7 to 8 bot commits implement is not in this repository: source needed.
- **Why the Nov 24 review 503 happened:** unknown (docs/KNOWN-LIMITATIONS.md).
