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
| review-service `python3 -m pytest tests` at `548446e` | 721 passed, 0 xfailed, 37.25s (`qa-logs/pytest-review.log`) |
| paraphrase fuzz pytest at `548446e` | 385 passed, 0 xfailed (`qa-logs/pytest-fuzz.log`) |
| map-service `python3 -m pytest tests` at `548446e` | 29 passed, 1 skipped (`qa-logs/pytest-map.log`). The skip is `test_po0102_fee_text_matches_seed` because `/workspace/cs4535/po/po0102.txt` is not in this workspace. The test file is unchanged from `int20`. |
| Site image `docker build -t court-document-validator:int20 .` | built (`30e542ddf874`). The image runs `npm test` then `npm run build`. Inside the image: 621 passed (`qa-logs/docker-site.log`) |
| Review image `docker build -t po-review:int20 .` from `review-service/` | built (`066d82e3ce61`) on digest-pinned `python:3.13-slim` (`qa-logs/docker-review.log`) |

A one-off `python3` run inside `po-review:int20` (Python 3.13.18) scrubbed a zero-width phone to `[PHONE]`, a zero-width email to `[EMAIL]`, `at 456 Elm` to `[ADDRESS]`, and the spoken Meridian street to `[ADDRESS]`. It still treated `"You must list" the weapon in Incident 1.` as unsafe, and it still allowed `I cannot predict whether the judge will grant relief.` and `Tell the judge you need an interpreter at the hearing.`

The declared engine stays Node 22 (`package.json` `engines` and `.nvmrc`). Node 20.19.2 passed the same 621 Vitest tests and the production build on this machine, so the README no longer says Node 20 fails the suite.

Scanned-PDF tests call `pdftoppm`. This machine has poppler-utils 24.02.0. The site Dockerfile already installs `poppler-utils` in the Node build stage.

The map skip is `test_po0102_fee_text_matches_seed`. It looks for `/workspace/cs4535/po/po0102.txt`, and that file is not in this workspace.

Python 3.13 is the review image base. It is not installed on this host, so the service tests above ran on Python 3.12.3.

## Safety filters

The cloud red-team file has 77 original cases. 25 of its strict expected failures pass. `test_fragment_advice` now asserts the fragment is unsafe, which matches the coaching rule. The paraphrase file has 385 cases and 385 pass at `548446e`. `test_fragment_advice_p0` through `p4` assert the fragment is unsafe. The 75 honest paraphrases stayed green. `redteam-report.md` and `fuzz-report.md` are the incoming write-ups.

Base images are pinned by digest in the site, review, and map Dockerfiles.

## Left alone

- `src/redact/` was not edited.
- The PO-0102 sentence in `src/domain/citations.ts` was not edited.
- No merge and no deploy.
