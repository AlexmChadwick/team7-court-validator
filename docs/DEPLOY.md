# Deploy

Never deploy without a QA PASS and the owner's go. Env var names only; no secrets are in this repo.

## What is live (checked 2026-12-17 against po-checker.chadwicklabs.com)

| Component | Live build | Evidence |
|---|---|---|
| Site (static, nginx) | main at d2940f4 (PRs #8 and #9, merged 2026-12-15) | The served bundle `assets/index-ByUBZX33.js` matches a local build of that source (main and `demo-fixes` have identical `src`). The served files are dated 2026-12-15 20:04:44 UTC, 41 seconds after #8 was merged. |
| Review service | review-v13 or later | `GET /api/review/ready` answers 200 and the health JSON has no `model` or `provider`, both new in v13. Limits are still the demo 100000 (per IP per hour and daily cap). The exact build: source needed. |
| MCP service | running; version not reported | `GET /mcp/health` returns `{"status":"ok","service":"po-mcp"}`. 1.1.7 (6de900c) was deployed 2026-11-29; whether 1.1.8 followed: source needed. |
| Map service | running, 9 seed points | `GET /api/map/health`. Its last deploy is not recorded: source needed. |

This repository has no deploy workflow, and who deployed on 2026-12-15, and how, is not recorded: source needed. The deploy notes and runbooks cited below (`/workspace/cs4535/...`) are outside this repository.

Earlier deploys: site47 (72c0bd0) on 2026-11-24, when the review service was rolled back to app-v12 (9ee07f5) after a 503 (site47-deploy-note.md); MCP 1.1.7 on 2026-11-29 (mcp55-deploy-note.md).

## Build the site

```bash
# Node 22 (.nvmrc)
npm ci
npx tsc --noEmit && npx vitest run
npm run build        # writes dist/
```
Build with `VITE_HANDWRITING_READER` unset. Dockerfile builds and copies dist into nginx-unprivileged on port 8080.

## Deploy the site

As done for site47: copy the old html directory to a dated backup (`html.pre-vNN`), then rsync the new dist into /opt/po-checker/html and check ownership (site47-deploy-note.md "Site deploy"). Smoke: GET /, GET /about, the served JS hash matches the build, GET /api/review/health.

## Review service (review-v13, now live)

Runbook: /workspace/cs4535/review-v13/RUNBOOK.md (bundle: server.py, chat.py, SHA256SUMS). Steps in short: verify hashes, back up compose.yml as compose.yml.pre-review-v13, tag the running image po-review:pre-review-v13, stage both Python files in a fresh directory, recreate only po-review. New in v13: `GET /api/review/ready` (200 only if the credential file exists and the CLI is executable; no model call), `model` and `provider` removed from health JSON, `model` removed from the POST body (the site client already accepts that), `POST /api/read-handwriting` returns 404. Set `TRUSTED_PROXY_NETWORKS` to the real proxy peers. Env names: `PER_IP_PER_HOUR`, `DAILY_CAP`, `CHAT_PER_IP_PER_HOUR`, `CHAT_DAILY_CAP`, `CONCURRENCY`, `CRED_FILE`, `ALLOWED_ORIGIN` (review-service/README.md).

## MCP service

Build the stock mcp-service/Dockerfile from `git archive <sha> mcp-service src`, save/load the image, tag the running image `po-mcp:pre-<release>` first, then `docker compose -p po-mcp -f compose.prod.example.yml up -d --no-build --no-deps po-mcp` (mcp55-deploy-note.md "Method"). Env names: `MCP_RATE_LIMIT_PER_MINUTE`, `MCP_MAX_CHECK_PETITION_IN_FLIGHT`, `MCP_MAX_SESSIONS`, `MCP_SESSION_IDLE_MINUTES`.

## Roll back

- Site: restore html from the dated backup.
- Review: restore compose.yml.pre-review-v13, recreate po-review without build (RUNBOOK.md "Roll back").
- MCP: `docker tag po-mcp:pre-<release> po-mcp:local`, then the same compose command.

## Tests before any deploy

```bash
npx tsc --noEmit && npx vitest run
npm run test:e2e                      # chromium; set E2E_PORT if 4179 is taken
npm run test:e2e:prod                 # production build + vite preview
(cd review-service && python3 -m venv .venv && .venv/bin/python -m pip install -r requirements-dev.txt && .venv/bin/python -m unittest discover -s tests)
(cd mcp-service && npm ci && npx vitest run && npx tsc --noEmit)
```
