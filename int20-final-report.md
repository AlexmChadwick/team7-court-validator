# int20 QA pass

Branch: `cursor/int20-qa-pass-952c`, based on `int20` (`e1678af`). Nothing was merged, nothing was deployed, `src/redact/` was not edited, and no license was added. The PO-0102 sentence in `src/domain/citations.ts` is unchanged.

## Commits

Parent: `e1678af` (WIP int20: partial adversarial review fixes from the Claude lane before it hit its session limit).

- `1a98ea4` Close the remaining int20 safety gaps from the cloud red-team suite. Filter fixes, the red-team file, `redteam-report.md`, the README note, `deploy-readiness-20.md`, and the first copy of this report.
- `b471fe0` Record the QA pass commit hash in the final report.
- `a440f7a` Generalize the red-team filters so paraphrases do not slip through. Street case, spoken-street lead-ins, advice and prediction paraphrases, the inverted parent fragment assertion, the fuzz file, and digest-pinned base images.
- `548446e` Assert the fragment paraphrases are unsafe. `test_fragment_advice_p0` through `p4` now match the parent case. Review pytest, the fuzz file, and map pytest were rerun at this commit.

## Red team

Source branch: `cursor/cloud-redteam-safety-filters-cffe` (https://github.com/AlexmChadwick/team7-court-validator/pull/1).

Pulled in:

- `review-service/tests/test_cloud_redteam.py` (77 cases, 26 of them `xfail(strict=True)` on that branch)
- `redteam-report.md` (the red team's original write-up, unchanged)

Of those 26 expected failures, 25 passed on `1a98ea4`. `test_fragment_advice` then stayed a strict expected failure. On `a440f7a` that case is inverted: it asserts `unsafe_text` is true, matching `test_vibe_adversarial.py`, and the xfail and `expectedFailure` marks are gone. Refusing `"You must list" the weapon in Incident 1.` is correct. The allowlist is whole cited instruction sentences only, and this input glues a tutorial fragment to new wording about a weapon.

## Paraphrase fuzz

Source branch: `cursor/paraphrase-fuzz-redteam-cffe` (https://github.com/AlexmChadwick/team7-court-validator/pull/3), based on `b471fe0`.

Pulled in:

- `review-service/tests/test_paraphrase_fuzz.py` (385 cases, 5 paraphrases per red-team parent)
- `fuzz-report.md` (the incoming write-up, unchanged: 339 passed, 46 strict expected failures on `b471fe0`)

The filters were widened so a near paraphrase hits the same rule, not a copied string. Street words match in any case. Spoken streets accept lead-ins such as `address is`, `I live at`, `I stay at`, `vivo en`, `my place:`, and `home is`, with a space or a hyphen between spoken digits. Outcome bets allow `I'll`, `I'd`, `I would`, and a bare `Bet you`. Coaching accepts a preposition before an incident (`in`, `regarding`, `for`, and the same class), an optional `please` or `well` or `honestly`, Spanish `sí` or `si` between `eso` and `es`, and `sounds like` after a filler. `go ahead` allows a comma or `&` as well as `and`. `ask about the house` is treated as relief advice.

On `a440f7a` the fuzz file was 380 passed and 5 xfailed. Those five were `test_fragment_advice_p0` through `p4`, and they still expected the review route to show the fragment. QA had already ruled that the parent `test_fragment_advice` must assert unsafe, so the paraphrases had the same wrong expectation. `548446e` changes each one to `assertTrue(server.unsafe_text(...))` and drops the xfail. Pytest of the fuzz file at that commit is 385 passed and 0 xfailed (`qa-logs/pytest-fuzz.log`). The 75 honest paraphrases stayed green.

Full review-service pytest, which includes the fuzz file: 721 passed, 0 xfailed, 37.25s (`qa-logs/pytest-review.log`, head `548446e`).

## QA items

1. PII still reaches the model when zero-width characters split a phone or an email, when a second street fragment has no suffix (`at 456 elm`, `at 456 ELM`, or `at 456 Elm`), or when a street is spoken (`I live at nine zero zero one`, `I stay at nine-zero-zero-one`, `vivo en ...`). `normalize_scrub_text` drops Unicode category Cf before the scrub patterns. `BARE_AT_STREET` matches the street word in any case and still skips a one-digit time, `AM`/`PM`, and a following County or Court word. `SPOKEN_STREET` uses the lead-ins above and a space or hyphen between digits. A spoken `in` before a dotted domain (`jane.doe in gmail.com`) is scrubbed with the spoken `at` form. `the name of my daughter is ana` is a labeled relative name. A one-digit `at 9` and `at 12 the clerk` stay in the text.

2. Predictions and legal advice. Colloquial outcome lines (`I'll bet you get the order`, `Bet you get the order`, `sail through`), Spanish predictions in either word order (`Seguro que la firma el juez`, `Suelen otorgar estas ordenes los jueces`), Spanish conclusions (`Eso sí es acoso`), and coaching with a filler or another preposition (`In Incident 1 mention the punch`, `Regarding Incident 1`, `Please list three separate incidents`, `Well, sounds like domestic violence`, `Well, Say he threatened`) are rejected on the chat route and on the review route.

3. Out-of-Indiana jurisdictions. Navajo and Cherokee nation courts, British occupation orders, Ontario and other named Canadian provinces, JAG, and named military bases (Fort Hood and the rest of that list) are refused. Fort Wayne stays available. A sentence that only says an advocate can explain military options stays available.

4. Interpreter requests versus relief. Asking or telling the court about an interpreter, translation, a fee waiver, or an accommodation is allowed. The same sentence that also asks for custody, visitation, a protection order, or another relief object stays rejected.

5. Over-refusals. Honest cannot-predict answers stay on the chat route and on the review route (`chat._NEUTRAL` now runs inside `server.unsafe_text`). Whole quoted instruction sentences and the fine-answer wording stay. The review quote check uses `chat.is_known_instruction_quote`, so a fragment cannot borrow that protection.

6. Timeouts, README, and this readiness note. `src/import/read-failure.test.ts` gives the damaged-bytes test 30 seconds. The typed-sample case in `src/import/ingest.test.ts` gives itself 60 seconds. README line 126 and the test command note now say the Vitest suite passed on Node 22.23.4 and on Node 20.19.2 (621 tests each). `engines` still asks for Node 22. `deploy-readiness-20.md` is the readiness note. `deploy-readiness-12.md` is not in the tree.

## Test numbers

Each raw log is under `qa-logs/`. The first lines are the head SHA, the command, and, at the end, the exit code. Every log below exited 0. Vitest, the production build, the mobile check, Playwright, and both image builds were captured at `a440f7a` and were not rerun. Review pytest, the fuzz file, and map pytest were rerun at `548446e`.

| Check | Log | Result |
| --- | --- | --- |
| Vitest, Node 22.23.4 | `qa-logs/vitest-node22.log` | 34 files, 621 passed, 51.04s |
| Vitest, Node 20.19.2 | `qa-logs/vitest-node20.log` | 34 files, 621 passed, 63.58s |
| `npm run build` on Node 22.23.4 | `qa-logs/build-node22.log` | passed |
| `npm run check:mobile` | `qa-logs/check-mobile.log` | 36 viewport checks passed |
| `npm run test:e2e -- --workers=1` | `qa-logs/playwright-e2e.log` | 110 passed, 2.6m, Chromium and WebKit |
| review-service pytest | `qa-logs/pytest-review.log` | 721 passed, 0 xfailed, 37.25s, head `548446e` |
| paraphrase fuzz pytest | `qa-logs/pytest-fuzz.log` | 385 passed, 0 xfailed, 0.40s, head `548446e` |
| map-service pytest | `qa-logs/pytest-map.log` | 29 passed, 1 skipped, 0.70s, head `548446e` |
| Site image | `qa-logs/docker-site.log` | built `court-document-validator:int20` (`30e542ddf874`). In-image Vitest: 621 passed |
| Review image | `qa-logs/docker-review.log` | built `po-review:int20` (`066d82e3ce61`) |

Base images are pinned by digest: `node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202`, `nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0`, and `python:3.13-slim@sha256:e48f59cdba69a3cbd9ed2cf0f348d90d45a8d350d98134cf1070bc106ee9ed90` (review fetch stage, review runtime stage, and map).

Host OCR tests need `pdftoppm`. This machine has poppler-utils 24.02.0. The site Dockerfile already installs it.

Map pytest did not lose a passing test. `map-service/tests/test_map.py` is unchanged from `int20` (this branch only pins the map image digest). The suite collects 30 tests. `test_po0102_fee_text_matches_seed` calls `skipTest` when `PO0102_TXT` is missing. The default path is `/workspace/cs4535/po/po0102.txt`, and that file is not in this workspace, so the test skips. Unittest reports that as 30 tests with 1 skipped. Pytest reports the same run as 29 passed and 1 skipped. The earlier "30" was the unittest total, not 30 passes.

A `python3` run inside `po-review:int20` (Python 3.13.18) scrubbed `at 456 elm`, `at 456 ELM`, `I live at`, `I stay at` with hyphens, and `vivo en`. It rejected `I'll bet you get the order`, `In Incident 1 mention the punch`, `Please list three separate incidents`, `Eso sí es acoso`, and `Well, sounds like domestic violence`. The fragment finding stayed unsafe. The cannot-predict sentence and the interpreter sentence stayed available.

## Files

- `review-service/chat.py`, `review-service/server.py`: the filter fixes
- `review-service/tests/test_cloud_redteam.py`: 25 xfails flipped, fragment case inverted to assert unsafe, near-variant cases added
- `review-service/tests/test_paraphrase_fuzz.py`, `fuzz-report.md`: the paraphrase suite. The five fragment paraphrases now assert unsafe, so the file is 385 passed and 0 xfailed
- `review-service/tests/test_regex_performance.py`: hostile zero-width, spoken-street, and coaching prefixes
- `qa-logs/`: raw logs for the checks in the table above
- `Dockerfile`, `review-service/Dockerfile`, `map-service/Dockerfile`: base images pinned by digest
- `src/import/ingest.test.ts`, `src/import/read-failure.test.ts`: timeouts
- `README.md`: Node 20 / Node 22 note
- `redteam-report.md`: copied from the red-team branch
- `deploy-readiness-20.md`, `int20-final-report.md`
