# Deploy readiness 20

Checked on branch `cursor/int20-qa-pass-952c`, based on `int20` (`e1678af`). This note records those checks. It does not deploy anything, and it does not add a license.

`deploy-readiness-12.md` is not in this tree. This file is the readiness note for the int20 QA pass.

## What was run

| Check | Result |
| --- | --- |
| Vitest on Node 22.23.4 at `5e374d2` | 34 files, 621 passed, 57.07s (`qa-logs/vitest-node22.log`) |
| Vitest on Node 20.19.2 at `5e374d2` | 34 files, 621 passed, 56.61s (`qa-logs/vitest-node20.log`) |
| `npm run build` on Node 22.23.4 | passed, built in 10.30s (`qa-logs/build-node22.log`) |
| `npm run check:mobile` on Node 22.23.4 | passed, 36 viewport checks (`qa-logs/check-mobile.log`) |
| Playwright `npm run test:e2e -- --workers=1` | 110 passed, 2.5m, Chromium and WebKit (`qa-logs/playwright-e2e.log`) |
| review-service `python3 -m pytest tests` at `5e374d2` | 917 passed, 0 xfailed, 49.38s (`qa-logs/pytest-review.log`) |
| paraphrase fuzz pytest at `5e374d2` | 385 passed, 0 xfailed (`qa-logs/pytest-fuzz.log`) |
| round 3 fuzz pytest at `5e374d2` | 196 passed, 0 xfailed (`qa-logs/pytest-fuzz-r3.log`) |
| map-service `python3 -m pytest tests` at `5e374d2` | 29 passed, 1 skipped (`qa-logs/pytest-map.log`). The skip is `test_po0102_fee_text_matches_seed` because `/workspace/cs4535/po/po0102.txt` is not in this workspace. The test file is unchanged from `int20`. |
| Site image `docker build -t court-document-validator:int20 .` | built (`30e542ddf874`). The image runs `npm test` then `npm run build`. Inside the image: 621 passed (`qa-logs/docker-site.log`) |
| Review image `docker build -t po-review:int20 .` from `review-service/` | built (`29f218fbc3ab`) on digest-pinned `python:3.13-slim` (`qa-logs/docker-review.log`) |

A `python3` run inside `po-review:int20` (`29f218fbc3ab`) left `Look at 10 pages of the form` unchanged and redacted `My address is 456 elm`, `I live at nine hundred meridian street`, `same at 456 élm`, and `estoy en 456 elm`. The ICADV sentence kept `1-800-332-7385`. It refused `Please list three distinct incidents`, `Eso, si es acoso`, `I shall bet you get the order`, and `That sure sounds a bit like domestic violence`. It showed the tribal-courts scope refusal and `I cannot say whether it sounds like stalking`.

The declared engine stays Node 22 (`package.json` `engines` and `.nvmrc`). Node 20.19.2 passed the same 621 Vitest tests and the production build on this machine, so the README no longer says Node 20 fails the suite.

Scanned-PDF tests call `pdftoppm`. This machine has poppler-utils 24.02.0. The site Dockerfile already installs `poppler-utils` in the Node build stage.

The map skip is `test_po0102_fee_text_matches_seed`. It looks for `/workspace/cs4535/po/po0102.txt`, and that file is not in this workspace.

Python 3.13 is the review image base. It is not installed on this host, so the service tests above ran on Python 3.12.3.

## Safety filters

The cloud red-team file has 77 original cases. 25 of its strict expected failures pass. `test_fragment_advice` now asserts the fragment is unsafe, which matches the coaching rule. The paraphrase file has 385 cases and 385 pass. The round 3 file has 196 cases and 196 pass at `5e374d2`. Addresses, list coaching, Spanish acoso conclusions, and bet or wager predictions are matched after normalization. The 75 honest paraphrases stayed green, and the two round 3 honest cases (the tribal-courts scope refusal and the ICADV hotline) pass as well. `redteam-report.md`, `fuzz-report.md`, and `fuzz-r3-report.md` are the incoming write-ups. The two fuzz reports are labeled as the pre-fix counts.

Base images are pinned by digest in the site, review, and map Dockerfiles.

## Left alone

- `src/redact/` was not edited.
- The PO-0102 sentence in `src/domain/citations.ts` was not edited.
- No merge and no deploy.
