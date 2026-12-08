# Decisions

Dated, each with a source. Anything without a source is marked `source needed`.

| Date | Decision | Source |
|---|---|---|
| 2026-10-21 | Scope is Indiana form PO-0100 for a self-represented petitioner; persona Dana, stalking grounds. | /workspace/cs4535/friday-audit/evidence/product-decision-doc.txt |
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

## Open

- **Zero data retention for the outside AI service: open, waiting on Alex.** The docs and site make no ZDR promise. The handwriting reader waits on this answer too (friday-audit/TASKS.md, Items for Alex 1).
- **Scope:** whether citation review, a brevity score and conformance checks are in scope: open (Items for Alex 2).
- **Wording options QA raised, not built:** "protection order" everywhere instead of "protective order"; rewording imperative worth-checking rule text; renaming red from "Listed denial reason" (Items for Alex 4).
- **Memo counties, cost and screencast link:** source needed.
- **Why the Nov 24 review 503 happened:** unknown (docs/KNOWN-LIMITATIONS.md).
