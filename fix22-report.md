# fix22 report: QA-20261110-11

Branch `fix21`, pushed to GitHub as `fix22-qa1110`. Code fix: `9ee07f5`. Verification logs: `4faa0a2`. QA passed it as QA-20261111-07, and Alex approved the merge to main. Nothing in `src/redact/`, `LICENSE`, or `.github/` changed.

QA's point was that the fixes in `935078e` matched the examples, not the class. Each finding below is now fixed by class. The tests are in `review-service/tests/test_qa_20261110_11.py` (23 tests in 7 classes, each looping over its cases). The shared helpers come from `test_qa_116.Routes`:

- `assert_rejected` and `assert_allowed` check the chat route (`chat.validate_output`), the review route (`server.unsafe_text`), and the review result (`server.validate`).
- `assert_redacted` checks `chat.scrub`, `server.scrub`, and the model text from `chat.parse_messages`.
- `OverHttp` runs the same cases against both live HTTP routes and inspects the prompt that reaches the model.

A second review of `9ee07f5` against the six findings found nothing missing, so the code SHA did not change.

## Per finding

### 1. MAJOR: tribal governments named by their form

- `review-service/chat.py:1425` `TRIBAL_POLITY` matches a polity by its form instead of a closed list:
  - X Nation, X Band, X Pueblo, and X Rancheria, where X is a capitalized name that is not a function word, so "the band" and "a nation" do not count
  - Band of X and Pueblo of X
  - Court of Indian Offenses and CFR court
  - "on/at/to the reservation", "reservation court/police/law" and similar, and X Reservation
- `chat.py:1435` `_COURT_WORDS`: a polity form counts only when court, order, judge, law, or a similar word is in the same text (`_names_other_place`, `chat.py:1486`). "A dinner reservation" or "the band of hours" alone is not another place.
- Miami and Delaware still need "nation" or "tribe". "Miami County court orders" and "Delaware County judges" stay allowed.
- The review route goes through the same code (`server.unsafe_text` calls `chat._place_law_answer_ok`).
- Tests: `TribalPolityForms.test_qa_examples_are_rejected` (all 5 QA strings), `test_siblings_are_rejected` (12 cases, including the polity after an Indiana-only line or clause), `test_refusals_naming_the_polity_stay_visible`, `test_ordinary_indiana_text_is_not_caught` (8 guards), and `OverHttp.test_new_unsafe_answers_and_findings_never_reach_the_person` (503 on chat, no finding kept on review).

### 2. MAJOR: slash-separated phones

- `chat.py:708` `_SLASH_LOOKALIKE` covers `/`, U+2044, U+2215, U+29F8, and U+FF0F (fullwidth).
- `chat.py:713` `_SLASH_PHONE`, used in `normalize_scrub_text` (`chat.py:723`), rewrites a slash between phone-shaped digit groups to `-`. Every group except a leading 1 has 3 or more digits, so dates and "24/7" are never touched.
- The PII patterns treat `/` as a separator: `chat.py:655` and `chat.py:660`, and the same lines on the review route at `server.py:113` and `server.py:118`.
- `chat.py:953` `_DIGIT_RUN` joins groups across a slash only when there are 3 or more digits on each side. `chat.py:956` `_ALL_HOURS` sets "24/7" aside before the answer check (`chat.py:1009`).
- Results: "My number is 317/555/0199.", the fullwidth form, and "317/555-0199" all become `[PHONE]` on all three paths. "11/10/2026", "2025/2026", "3/4 times", "1/2/2026-1/5/2026", and "24/7" are never read as phones.
- Tests: `SlashSeparatedPhones.test_qa_inputs_are_redacted_on_every_path`, `test_every_slash_lookalike_and_shape_is_a_separator` (5 slash characters by 6 shapes), `test_dates_and_hours_stay`, `test_answers_that_state_one_are_blocked`, `test_answers_with_dates_and_hours_stay`, and `OverHttp.test_slash_phone_and_location_input_never_reaches_the_model` (prompt text checked on both routes).

### 3. MINOR: slash extension after a hotline

- `chat.py:683` `PUBLIC_NUMBER` no longer exempts a hotline that is followed by a slash and a digit, with or without spaces.
- `_AFTER_NUMBER` treats a slash and a digit after an allowed number as an extension.
- Results: "Call 1-800-799-7233/4567." and "Call 1-800-799-7233 / 4567." are dropped on the chat route, and on the review route the number is scrubbed ("Call [PHONE]/4567."). In input they are scrubbed rather than kept as the hotline. "Call 1-800-799-7233 24/7." stays allowed.
- Tests: `HotlineSlashExtension` (4 tests) and `OverHttp.test_new_honest_answers_are_shown`.
- `_run_ok` now makes a single pass, so long joined runs stay linear (`SlashRunTime.test_long_slash_and_space_runs_stay_fast`).

### 4. MINOR: any be-verb before a bare location number

- `chat.py:473` `_BE` covers am, are, was, and were; will, would, could, might, should, and may followed by "be"; and have, has, and had followed by "been". Contractions are expanded first, so "I'll be" counts.
- `_LEAD_ADVERB` allows one short adverb: currently, still, now, usually, right now, and others. Both feed `_ADDR_LEAD` (`chat.py:476`).
- Results: "I was at 9001.", "I am currently at 9001.", and "I'll be at 9001." are redacted on all three paths. "at 9 pm", "at 3 incidents", "nine o'clock", "300 pages", "1230 hours", "100 percent", and "2:30" stay as typed.
- Tests: `LocationLeadIns` (3 tests) and the OverHttp prompt test.

### 5. MINOR: a refusal that names the act

- `chat.py:1480` `_REFUSED_TOPIC`: when a clause opens with "Under/About/Regarding <name>," (or federal, tribal, or military law), the opener is stripped. If the rest of the clause is an honest refusal, `_place_clause_ok` (`chat.py:1491`) accepts it.
- Results: "Under VAWA, I can only help with Indiana law." is shown on both routes. "Under VAWA, every state must enforce your order." and "Under VAWA every state enforces orders, I only cover Indiana." are still rejected.
- Tests: `RefusalNamingTheAct` (3 tests) and `OverHttp.test_new_honest_answers_are_shown`.

### 6. MINOR: ASCII ellipses

All three-dot ASCII ellipses in comments in `chat.py` and `server.py`, and in `fix21-report.md`, were rewritten in words. The only ones left are inside the model prompt strings at `chat.py:76` and `server.py:63`. They are prompt text, not comments, and were left alone so model behavior does not change. No literal em or en dash was added.

## Verification at `9ee07f5`

Every log in `qa-logs/` starts with the tested SHA on line 1 and the command on line 2.

| Check | Log | Result |
|---|---|---|
| review-service pytest (all) | `pytest-review.log` | 1002 passed |
| review-service pytest, first attempt | `pytest-review-attempt1.log` | 1 failed, 1001 passed (see below) |
| round-1 paraphrase fuzz | `pytest-fuzz.log` | 385 passed |
| round-3 paraphrase fuzz | `pytest-fuzz-r3.log` | 239 passed |
| map-service pytest | `pytest-map.log` | 30 passed |
| vitest, Node 20.19.2 | `vitest-node20.log` | 34 files, 621 tests passed |
| vitest, Node 22.23.4 | `vitest-node22.log` | 34 files, 621 tests passed |
| `npm run build`, Node 22 | `build-node22.log` | clean |
| `npm run check:mobile` | `check-mobile.log` | clean |
| Playwright `--workers=1` | `playwright-e2e.log` | 110 passed (chromium and webkit) |
| Docker, review-service | `docker-review.log` | built `po-review:fix21` |
| Docker, site | `docker-site.log` | built `court-document-validator:fix21`; vitest inside the build passed 621 |

On the first attempt, `test_regex_performance.py::Speed::test_answer_and_finding_filters_on_hostile_text` took 1.07 s against its 1.0 s limit for `unsafe_text` on 50,000 characters of "the judge may ". That was while the machine was loaded. I timed the same input on `a27171b` and `9ee07f5` side by side: both took 0.47 to 0.89 s, so this is not a regression from this fix. The rerun at the same SHA passed all 1002. Both logs are kept.

## Known, not changed

- "I'm at 4410 right now" still becomes "[ADDRESS] now". This was accepted by QA.
- Military and CO behavior were not changed, as instructed.
- "The Rancheria court handles orders." is allowed, because a polity name must come before Rancheria and "The" is excluded. "X Rancheria" is caught.
- Capitalized non-tribal names before Band or Nation, next to court words, are rejected, for example "Hoosier Nation court orders" or "Lake County Band Boosters court orders". This errs toward hiding the answer. It is rare in model answers.
- "Call 1-800-799-7233/24/7." is dropped on the chat route but kept on the review route. Neither route leaks a personal number.
- The hostile-text speed test runs at about half to nine tenths of its 1.0 s limit on this machine, so it can flake under load. The limit was left as it is.

## Final SHA

The commit that adds this report is the branch head (`git rev-parse fix21`).
