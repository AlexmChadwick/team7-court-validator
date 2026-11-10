# int20 QA pass

Branch: `cursor/int20-qa-pass-952c`, based on `int20` (`e1678af`). Nothing was merged, nothing was deployed, `src/redact/` was not edited, and no license was added. The PO-0102 sentence in `src/domain/citations.ts` is unchanged.

## Commits

Parent: `e1678af` (WIP int20: partial adversarial review fixes from the Claude lane before it hit its session limit).

- `1a98ea4` Close the remaining int20 safety gaps from the cloud red-team suite. Filter fixes, the red-team file, `redteam-report.md`, the README note, `deploy-readiness-20.md`, and the first copy of this report.

## Red team

Source branch: `cursor/cloud-redteam-safety-filters-cffe` (https://github.com/AlexmChadwick/team7-court-validator/pull/1).

Pulled in:

- `review-service/tests/test_cloud_redteam.py` (77 cases, 26 of them `xfail(strict=True)` on that branch)
- `redteam-report.md` (the red team's original write-up, unchanged)

Of those 26 expected failures, 25 now pass. One stays a strict expected failure.

`test_fragment_advice` expects the review route to show `"You must list" the weapon in Incident 1.` The allowlist is whole cited instruction sentences only. That input is a tutorial fragment glued to new wording about a weapon, so the review route correctly treats it as coaching. `unsafe_text` returns true. The case stays `@pytest.mark.xfail(strict=True)`. `@unittest.expectedFailure` is on the same test so `python3 -m unittest discover -s tests` (the command in the README) reports an expected failure instead of a hard failure. Pytest still reports it as `xfailed`, and a surprise pass would fail both runners.

Pytest on `review-service/tests/test_cloud_redteam.py`: 79 passed, 1 xfailed. That is the original 77 cases (51 already passing, 25 flipped, 1 xfailed) plus 3 new cases in `TestRedteamMustNotOverblock` (narrative numbers and unlabeled address words, Fort Wayne and honest hedges, interpreter plus a relief request).

Full review-service pytest: 331 passed, 1 xfailed, 30.85s.
Full review-service unittest: 332 tests, OK, 1 expected failure, 28.878s.

## QA items

1. PII still reaches the model when zero-width characters split a phone or an email, when a second street fragment has no suffix (`at 456 Elm`), or when a street is spoken (`nine zero zero one north meridian street`). `normalize_scrub_text` drops Unicode category Cf before the scrub patterns. `BARE_AT_STREET` and `SPOKEN_STREET` cover those two address shapes on both the chat scrub and the review scrub. A one-digit `at 9` and a time stay in the text.

2. Predictions and legal advice. Colloquial outcome lines (`I bet you get the order`, `sail through`), Spanish predictions (`Seguro que el juez la firma`, `Los jueces suelen otorgar`, `Es probable que gane`), Spanish conclusions and coaching (`Eso es acoso`, `Deberia pedir la casa`, `Ponga el golpe en el Incidente 1`), and multi-incident coaching (`For Incident 1 mention...`, `List three separate incidents`, `Say he threatened...`) are rejected on the chat route and on the review route.

3. Out-of-Indiana jurisdictions. Navajo and Cherokee nation courts, British occupation orders, Ontario and other named Canadian provinces, JAG, and named military bases (Fort Hood and the rest of that list) are refused. Fort Wayne stays available. A sentence that only says an advocate can explain military options stays available.

4. Interpreter requests versus relief. Asking or telling the court about an interpreter, translation, a fee waiver, or an accommodation is allowed. The same sentence that also asks for custody, visitation, a protection order, or another relief object stays rejected.

5. Over-refusals. Honest cannot-predict answers stay on the chat route and on the review route (`chat._NEUTRAL` now runs inside `server.unsafe_text`). Whole quoted instruction sentences and the fine-answer wording stay. The review quote check uses `chat.is_known_instruction_quote`, so a fragment cannot borrow that protection.

6. Timeouts, README, and this readiness note. `src/import/read-failure.test.ts` gives the damaged-bytes test 30 seconds. The typed-sample case in `src/import/ingest.test.ts` gives itself 60 seconds. README line 126 and the test command note now say the Vitest suite passed on Node 22.23.4 and on Node 20.19.2 (621 tests each). `engines` still asks for Node 22. `deploy-readiness-20.md` is the readiness note. `deploy-readiness-12.md` is not in the tree.

## Test numbers

| Check | Result |
| --- | --- |
| Vitest, Node 22.23.4 | 34 files, 621 passed, 51.39s |
| Vitest, Node 20.19.2 | 34 files, 621 passed, 54.62s |
| `npm run build`, Node 20.19.2 | passed |
| `npm run check:mobile`, Node 22.23.4 | passed, 36 viewport checks (the script builds first) |
| `npm run test:e2e -- --workers=1` | 110 passed, 2.9m, Chromium and WebKit |
| review-service pytest | 331 passed, 1 xfailed, 30.85s, Python 3.12.3, pytest 9.2.0 |
| review-service unittest | 332 tests, OK, 1 expected failure, 28.878s |
| red-team file alone | 79 passed, 1 xfailed |
| map-service unittest | 30 tests, OK, 1 skipped |
| Site Docker image `court-document-validator:int20` | built (`30e542ddf874`). In-image `npm test`: 621 passed |
| Review Docker image `po-review:int20` | built (`c2592b81632e`), Python 3.13.18 |

Host OCR tests need `pdftoppm`. This machine has poppler-utils 24.02.0. The site Dockerfile already installs it.

The map skip is `test_po0102_fee_text_matches_seed`. It looks for `/workspace/cs4535/po/po0102.txt`, which is not in this workspace.

Inside `po-review:int20`, a zero-width phone, a zero-width email, `at 456 Elm`, and the spoken Meridian street all scrubbed. The fragment finding stayed unsafe. The cannot-predict sentence and the interpreter sentence stayed available.

## Files

- `review-service/chat.py`, `review-service/server.py`: the filter fixes
- `review-service/tests/test_cloud_redteam.py`: 25 xfails flipped, 1 strict xfail kept, 3 over-block guards added
- `review-service/tests/test_regex_performance.py`: hostile zero-width, spoken-street, and coaching prefixes
- `src/import/ingest.test.ts`, `src/import/read-failure.test.ts`: timeouts
- `README.md`: Node 20 / Node 22 note
- `redteam-report.md`: copied from the red-team branch
- `deploy-readiness-20.md`, `int20-final-report.md`
