# Handoff

## Reproduce

```bash
git clone <repo>; git checkout final-1204   # integration branch; PR #5 to main
export PATH=/workspace/qa/node22/package/bin:$PATH
npm ci && npm run dev    # http://127.0.0.1:4179
```
Node 22 (.nvmrc). Scanned-PDF tests need `pdftoppm` (poppler-utils). Chromium only here: `export PLAYWRIGHT_BROWSERS_PATH=...` and never run `playwright install` on a shared box.

## Layout

- src/domain: rule engine, catalog (66 rules), citations, samples, eval set. Do not reword catalog or engine text without the owners' approval.
- src/redact: on-device redaction. Do not edit.
- src/pages, src/components: UI. src/form: guided form and PDF fill. src/import: upload reading. src/clarity: AI review client. src/chat: assistant.
- review-service, map-service, mcp-service: separate containers, each with its own README.
- docs/EVALUATION.md is generated: `npx vitest run --config scripts/eval-report.config.ts`.

## Tests

See docs/DEPLOY.md "Tests before any deploy". Evaluation numbers: docs/EVALUATION.md.

## Deploying

docs/DEPLOY.md. Commit each live component was built from is listed there.

## Open items

docs/DECISIONS.md "Open" and docs/KNOWN-LIMITATIONS.md.
