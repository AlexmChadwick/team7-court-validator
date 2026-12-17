# Handoff

What the next owner needs to run and change Petition Checker. Plan: the team runs it during the Allen County pilot (March to May 2027), then the Indiana Office of Court Technology takes it over.

## Reproduce

```bash
git clone https://github.com/AlexmChadwick/team7-court-validator.git
cd team7-court-validator          # branch main
npm ci && npm run dev             # http://127.0.0.1:4179
```

Node 22 (`.nvmrc`). Scanned-PDF tests need `pdftoppm` (poppler-utils). End-to-end tests use Playwright's Chromium (`npx playwright install chromium`).

## Layout

- `src/domain`: rule engine, catalog (68 rules in `catalog.ts`), citations (`citations.ts`), samples, evaluation set (`eval-set.ts`). Every flag's wording and quoted source lives here; change it only with the rule owner's approval.
- `src/redact` and `src/review`: on-device redaction (name finder and pattern scrubs) that runs before any text goes to the AI review.
- `src/app`: the site. `fill` is the guided form, `upload` the check of an uploaded petition, `screens` the Welcome, Home, About, Help and Words pages, `ui` shared pieces, and `kit` a development-only preview of them at /kit.
- `src/pages`: the results page and its flag cards, upload reading, the map and `/test`.
- `src/form`: the PO-0100 field map and PDF fill. `src/import`: reading uploaded PDFs and photos.
- `src/clarity`: the AI review client. `src/state`: answers kept in the tab (`session-answers.ts`; deleted after 20 minutes without a change).
- `review-service`, `map-service`, `mcp-service`: separate containers, each with its own README. The review service also serves `/api/chat`.
- `docs/EVALUATION.md` is generated: `npx vitest run --config scripts/eval-report.config.ts`.

## Tests

`npm test` (Vitest) and `npm run test:e2e` (Playwright). See docs/DEPLOY.md "Tests before any deploy". Evaluation numbers: docs/EVALUATION.md (97 of 97 cases, 68 rules, at commit 068500a).

## Keeping it working

- **When PO-0100 or PO-0102 changes:** update the affected rules and their quoted sources in `src/domain`, then regenerate docs/EVALUATION.md. Publish only if every case passes. The form layout is in docs/po0100-field-map.md.
- **When someone reports a wrong flag:** fix the rule, add a case to `src/domain/eval-set.ts` that would have caught it, and re-run the evaluation.
- **To switch off the AI review:** stop the review service (`docker compose -f compose.prod.example.yml down`, review-service/README.md). The site falls back to the rule checks and says the review is unavailable.

## Deploying

docs/DEPLOY.md. Its component table is dated December 1. The site was redeployed after PRs #8 and #9 were merged on December 15, 2026; on December 17 the live JavaScript bundle (`index-ByUBZX33.js`) matched a local build of that code. Who deployed it, and the review service's version, are not recorded here: source needed.

## Before the court takes it over

- Move the AI review from the team's subscription to a court-owned account under zero data retention, and remove every team credential from the servers.
- Decide how to make the Welcome and About screens true. They say the AI service doesn't keep what it reads, which holds only under zero data retention: either move the review to zero data retention, or change that wording (see the code comment there).
- Replace the demo rate limits (100000, docs/DECISIONS.md) with real ones.
- Transfer admin access to the domain, hosting and this repository.
- Decide whether the court takes the map and MCP services or they are shut down.
- Name a rule owner, and choose the Quick exit page (`QUICK_EXIT_URL` in `src/lib/safety.ts`, weather.gov today).
- Choose a license. The repository has none (no LICENSE file, no `license` in package.json), so the court can't reuse or change the code, or pass the rules on, without the owner's permission.

## Things to know before changing it

- **The handwriting reader stays off.** `/api/read-handwriting` sends an unredacted page image to the AI (added in 42e8142: it "must only run against a zero-data-retention" account). It is off by default and left out of the default build (940a826; `VITE_HANDWRITING_READER`, src/import/handwritingFlag.test.tsx). Build with `VITE_HANDWRITING_READER` unset unless the court's account has zero data retention.
- **One cutoff is the tool's own.** The `old-incidents` check (src/domain/catalog.ts) quotes its sources, but its 180-day threshold comes from none of them; its text says so. The rule owner decides whether to keep it, change the threshold or remove it.
- **The resource map keeps a database** of suggested places, which a person approves (map-service). "No database" on the site refers to petitioners' answers only.

## Open items

docs/DECISIONS.md "Open" and docs/KNOWN-LIMITATIONS.md.
