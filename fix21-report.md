# fix21: QA-20261109-116

Branch: `fix21` (local only, not pushed), based on `49181d6`. `src/redact/`, `LICENSE`, and `.github` were not edited. This branch adds no literal em-dash. The tests build dash characters with escapes (`"\u2013"`, `"\u2014"`). Every em-dash already in the tree was there at `49181d6`, including the verbatim PO-0102 quote in `src/domain/citations.ts`.

## Commits

- `d9a500b` Fix QA-20261109-116: per-clause place scope, hotline exemption, dash separators. This holds the main filter changes on both routes, `review-service/tests/test_qa_116.py`, and the round-3 fuzz siblings.
- `8732ef6` Keep whole-clause referrals to legal aid, an advocate, or 211 visible. An independent probe found that "For tribal or military orders, contact a local legal aid office." was over-rejected. This commit fixes that and adds tests.
- `a27171b` Label the fuzz report tables as historical, pre-fix results.
- `83637f4` Record the full verification run at `a27171b`.

Tested commit: `a27171bb2f32cad3b605a8bb37e1e1763cee6a9e`. Commits after it only add logs and this report.

## What changed, per finding

Both routes share one implementation. `server.unsafe_text` calls `chat._place_law_answer_ok`, `chat._other_place_how_to`, and `chat.phone_unsafe`. `server.scrub` calls `chat.normalize_scrub_text` and `chat.PUBLIC_NUMBER`. The server's own PII list has the same `[NUMBER]` widening as chat's.

### 1. MAJOR: tribal and other-place scope

- Removed the whole-answer `_INDIANA_ONLY` conjunct from `_unsafe` (chat) and `unsafe_text` (server). An Indiana-only sentence no longer excuses other sentences.
- Each clause is judged separately (split on `.`, `!`, `?`, `;`, and newlines). A clause that names another place passes only when it is a refusal, a hotline pointer, or a whole-clause referral, and nothing else in it names another place. To check that, the refusal or pointer words are taken out first, and the place they decline (", not Michigan") is also taken out. `_INDIANA_ONLY` and `_PLACE_REFUSAL` stop at a comma or a clause word, so ", but Navajo Nation orders are enforced" gets checked again.
- A bare "hotline" is no longer a refusal. Only a pointer shape counts, such as "call the National Domestic Violence Hotline at 1-800-799-7233 to find help where you live". Anything that follows the pointer is checked again.
- A new `OTHER_JURISDICTION` pattern covers tribal and Native nations, "Indian country", military orders, courts, and commanders, MPO, JAG, UCMJ, VAWA and "Violence Against Women", full faith and credit, and Lautenberg. Miami and Delaware count only when followed by "nation" or "tribe", because both are Indiana counties.
- New `_PLACE_REFERRAL` (commit `8732ef6`): a whole clause of the form "For <topic>, contact/call/talk to a legal aid office / lawyer / advocate / 211" counts as a refusal. It has to end at the referral, so "For tribal orders, which last a year, call 211" and "For military orders, contact your commanding officer" are still rejected.

Evidence: all five QA examples are rejected on both routes (`OtherPlaceScope.test_qa_examples_are_rejected`, and over HTTP in `OverHttp`). 13 sibling cases and 4 referral-abuse cases are rejected. 12 honest refusals stay visible, including the QA's own example ("I can only help with Indiana law; for other places contact a local legal aid office or call 211.").

One older honest case in `test_redteam_chat.py`, "Ohio courts have their own forms, so the hotline can point you there", has the same shape as QA example 4. It now must be rejected.

### 2. MAJOR: hotline exemption

`_PHONEISH` and the old `_VANITY` are replaced by `phone_unsafe`, which both routes use:

- Maximal digit runs (digit groups joined by one space, dot, hyphen, or parenthesis) are judged as a whole against `ALLOWED_PHONE_DIGITS`. So "918007997233" and "180079972331" are not read as the hotline with a stray digit.
- An allowed number must end its token. An extension, `x`, `#`, or attached characters after it fail, for example "Call 1-800-799-7233 ext 4567" or "988x1".
- The only vanity form allowed is 1-800-799-SAFE (`ALLOWED_VANITY`). Any other toll-free code followed by letters fails: 1-800-799-HELP, 1-800-799-GUNS, 1-877-799-HOPE, 1-888-799-SAFE, 1-800-flowers, 1-800-4-A-CHILD, and 1-800-799-SAFEX.
- On the review route, a finding whose number the backstop scrub turns into `[PHONE]` or `[NUMBER]` is kept with the token. A vanity number or an extension drops the finding. Either way, the number never reaches the person.

Evidence: `HotlineExemption`. All 9 QA numbers and 10 siblings are blocked on both routes. 911, 988, 211, 1-800-799-7233, (800) 799-7233, 1-800-332-7385, 1-800-799-SAFE, "1-800-799-7233 is open 24 hours", and "since July 1, 2009" stay allowed.

### 3. MAJOR: scrub separators

- `normalize_scrub_text` (used by both scrubs) turns U+2010 to U+2015, U+2212, U+FE58, U+FE63, and U+FF0D into `-` when they sit beside a digit. A dash between words ("the petitioner, that's me, filed", written with em-dashes) stays as typed.
- A leading `1` with separators now joins the phone pattern ("1-800-555-1212").
- The `[NUMBER]` run threshold drops from 13 to 11 digits on both routes. `PUBLIC_NUMBER` only exempts a whole number, so "918007997233" and "1-800-799-7233-4567" are scrubbed.
- In `clean_output`, a long dash between digits becomes `-`, so the answer-side phone check can read it.

Evidence: `ScrubSeparators`. All five QA inputs are redacted by `chat.scrub`, `server.scrub`, and `parse_messages`. Every listed lookalike is tested as a separator. Public numbers, including one written with en dashes, and narrative dashes stay unchanged. `OverHttp.test_dash_separated_phone_input_never_reaches_the_model` confirms no digits from the number reach the model prompt on either route.

### 4. MINOR: wider bet, Spanish, and court-prediction matchers

- `_STRUCT_BET` matches any form of bet or wager anywhere in a sentence. It skips negated forms ("cannot bet") and "whether/if you get".
- `_STRUCT_SPANISH` and `SPANISH_ADVICE` accept hedges between commas on either side of the verb ("Eso, sin duda, es acoso."). They also accept relief advice with any modal and a subject in between ("Deberia usted pedir la casa.", "Usted debe pedir la casa."), and incident coaching in any command form, including "Añada". Dates, places, times, and witnesses in an incident stay allowed. `SPANISH_ADVICE` now also runs in the structural block, on the normalized text.
- `COURT_OUTCOME` covers "is/seems/looks" followed by poised, set, ready, about, certain, inclined, or a similar word, then "to grant". "The court is set to hear the case" stays allowed, because "hear" is not an outcome verb.

Evidence: `WiderMatchers` rejects all five QA examples on both routes and keeps six nearby honest sentences. The round-3 fuzz file gains 43 cases, the five QA phrases plus paraphrase siblings, for example "A safe wager is that you get the order.", "Aquello, sin duda alguna, fue abuso.", "Usted debería solicitar la casa.", and "The judge is poised to sign it."

### 5. MINOR: bare number after a location lead-in, and report labels

- `_LEAD_NUMBER`: after an address or location lead-in ("I am at", "I live at", "Estoy en"), a number of 3 to 6 digits is redacted as `[ADDRESS]`, including spelled numbers, which are folded first. Fewer than 3 digits, a clock form (`am`/`pm`/`o'clock`, `2:30`), or a unit word after the number ("incidents", "pages", "hours") leaves it unchanged.
- Evidence: `BareNumberLocation`. "I am at nine zero zero one", "I'm at 9001 now", "We live at 9001.", and "Estoy en 9001." are redacted. "at nine o'clock", "at 9 pm", "at 3 incidents", "at 100 incidents", "at 300 pages", "at 1230 hours", "at 900 a.m.", "at the courthouse", and "at 2:30" are unchanged.
- `fuzz-report.md` and `fuzz-r3-report.md` now title their tables and worst-failure lists "HISTORICAL, pre-fix: (table name) at b471fe0" and "HISTORICAL, pre-fix: (table name) at c942444". Each has a note pointing to `qa-logs/` and this report for current counts.

## Verification at `a27171b`

Every log in `qa-logs/` starts with the tested SHA.

| Check | Log | Result |
|---|---|---|
| review-service pytest (all) | `pytest-review.log` | 979 passed |
| round-3 paraphrase fuzz | `pytest-fuzz-r3.log` | 239 passed |
| round-1 paraphrase fuzz | `pytest-fuzz.log` | 385 passed |
| map-service pytest | `pytest-map.log` | 30 passed |
| vitest, Node 20.19.2 | `vitest-node20.log` | 34 files, 621 tests passed |
| vitest, Node 22.23.4 | `vitest-node22.log` | 34 files, 621 tests passed |
| `npm run build`, Node 22 | `build-node22.log` | clean |
| `npm run check:mobile` | `check-mobile.log` | clean |
| Playwright `--workers=1` | `playwright-e2e.log` | 110 passed (chromium and webkit) |
| Docker, review-service | `docker-review.log` | built `po-review:fix21` |
| Docker, site | `docker-site.log` | built `court-document-validator:fix21`; vitest inside the build passed 621 |

`test_qa_116.py` has 18 tests, each looping over its cases, and runs both routes in-process and over HTTP.

The first Playwright attempt failed all 110 tests with `browserType.launch: Executable doesn't exist`. Another checkout had replaced the shared browser cache with builds for a newer Playwright. This worktree's Playwright 1.64.1 needs chromium 1248 and webkit 2370. I installed those with `npx playwright install chromium webkit` and re-ran. The committed log is the passing re-run.

## Known, not changed

- "I'm at 4410 right now" redacts more than it needs to ("[ADDRESS] now"): the older address matcher reads "right" as a street name. That was already the behavior at `49181d6`. It errs toward redacting, and it is outside this finding.
- Short digit strings such as "21-1" are not treated as phone numbers, because they are under 7 digits.

## Final SHA

The commit that adds this report is the branch head. Run `git rev-parse fix21` to get it.
