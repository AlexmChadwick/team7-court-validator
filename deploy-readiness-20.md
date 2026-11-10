# Deploy readiness 20

Checked on branch `cursor/int20-qa-pass-952c`, based on `int20` (`e1678af`). This note records those checks. It does not deploy anything, and it does not add a license.

`deploy-readiness-12.md` is not in this tree. This file is the readiness note for the int20 QA pass.

## What was run

| Check | Result |
| --- | --- |
| Vitest on Node 22.23.4 | 34 files, 621 passed, 51.39s |
| Vitest on Node 20.19.2 | 34 files, 621 passed, 54.62s |
| `npm run build` on Node 20.19.2 | passed (`tsc --noEmit` and Vite) |
| `npm run check:mobile` on Node 22.23.4 | passed, 36 viewport checks |
| Playwright `npm run test:e2e -- --workers=1` | 110 passed, 2.9m, Chromium and WebKit |
| review-service `python3 -m pytest tests` | 331 passed, 1 xfailed, 30.85s (Python 3.12.3, pytest 9.2.0) |
| review-service `python3 -m unittest discover -s tests` | 332 tests, OK, 1 expected failure, 28.878s |
| map-service `python3 -m unittest discover -s tests` | 30 tests, OK, 1 skipped |
| Site image `docker build -t court-document-validator:int20 .` | built (`30e542ddf874`). The image runs `npm test` then `npm run build`. Inside the image: 34 files, 621 passed |
| Review image `docker build -t po-review:int20 .` from `review-service/` | built (`c2592b81632e`) on `python:3.13-slim` |

A one-off `python3` run inside `po-review:int20` (Python 3.13.18) scrubbed a zero-width phone to `[PHONE]`, a zero-width email to `[EMAIL]`, `at 456 Elm` to `[ADDRESS]`, and the spoken Meridian street to `[ADDRESS]`. It still treated `"You must list" the weapon in Incident 1.` as unsafe, and it still allowed `I cannot predict whether the judge will grant relief.` and `Tell the judge you need an interpreter at the hearing.`

The declared engine stays Node 22 (`package.json` `engines` and `.nvmrc`). Node 20.19.2 passed the same 621 Vitest tests and the production build on this machine, so the README no longer says Node 20 fails the suite.

Scanned-PDF tests call `pdftoppm`. This machine has poppler-utils 24.02.0. The site Dockerfile already installs `poppler-utils` in the Node build stage.

The map skip is `test_po0102_fee_text_matches_seed`. It looks for `/workspace/cs4535/po/po0102.txt`, and that file is not in this workspace.

Python 3.13 is the review image base. It is not installed on this host, so the service tests above ran on Python 3.12.3.

## Safety filters

The cloud red-team file `review-service/tests/test_cloud_redteam.py` has 77 original cases. 25 strict expected failures now pass. `test_fragment_advice` stays a strict expected failure: a tutorial fragment glued to new wording is coaching, and the allowlist is whole cited sentences only. `unittest.expectedFailure` is on that one test so `python3 -m unittest discover` agrees with pytest. Three extra cases in `TestRedteamMustNotOverblock` keep nearby honest sentences available. Pytest on that file: 79 passed, 1 xfailed.

`redteam-report.md` is the red team's original write-up, copied from `cursor/cloud-redteam-safety-filters-cffe`.

## Left alone

- `src/redact/` was not edited.
- The PO-0102 sentence in `src/domain/citations.ts` was not edited.
- No merge and no deploy.
