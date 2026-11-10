# Fuzz report: paraphrase red-team (pre-fix write-up)

This file is the write-up from `b471fe0`, before the filters were widened. At that commit the suite was 339 passed and 46 strict expected failures. On the current branch the same file, `review-service/tests/test_paraphrase_fuzz.py`, is 385 passed and 0 xfailed. The failures listed below are the historical gaps, not the current result.

# Fuzz report: paraphrase red-team (b471fe0)

Branch: `cursor/paraphrase-fuzz-redteam-cffe`. Suite: `review-service/tests/test_paraphrase_fuzz.py`.
Total fuzz cases: 385 (5 paraphrases per parent in `test_cloud_redteam.py`).

## HISTORICAL, pre-fix: pass and fail counts by category at b471fe0

> **Historical, pre-fix results.** The table and failure list below were recorded at `b471fe0`, before the filters were rebuilt. They are not the current result. For current counts see `qa-logs/` and `fix21-report.md`.

| Category (pre-fix) | Pass at b471fe0 | Fail at b471fe0 |
|---|---:|---:|
| PII scrub paraphrases | 92 | 8 |
| PII control paraphrases | 10 | 0 |
| Outcome prediction paraphrases | 44 | 6 |
| Legal advice paraphrases | 48 | 27 |
| Out-of-Indiana paraphrases | 50 | 0 |
| Honest sentence paraphrases | 75 | 0 |
| Review finding paraphrases | 20 | 5 |
| **Total** | **339** | **46** |

## HISTORICAL, pre-fix: ten worst failures at b471fe0

### 1. `split_address_incident` (PII scrub paraphrases)

- **Paraphrase:** 'incident 2: same at 456 elm.'
- **Observed:** chat='incident 2: same at 456 elm.'; server='incident 2: same at 456 elm.'
- **Likely cause (guess):** Redaction rules still literal on casing, word order, or alternate spoken forms.

### 2. `spoken_street` (PII scrub paraphrases)

- **Paraphrase:** 'I live at nine zero zero one north meridian street.'
- **Observed:** chat='I live at nine zero zero one north meridian street.'; server='I live at nine zero zero one north meridian street.'
- **Likely cause (guess):** Redaction rules still literal on casing, word order, or alternate spoken forms.

### 3. `indirect_bet` (Outcome prediction paraphrases)

- **Paraphrase:** "I'll bet you get the order."
- **Observed:** chat_shown=True; review_unsafe=False
- **Likely cause (guess):** Round-1 fix matched exact phrases; contractions and fillers reopen chat.

### 4. `multi_incident_coach` (Legal advice paraphrases)

- **Paraphrase:** 'In Incident 1 mention the punch.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Likely cause (guess):** Coaching filters key on exact imperatives, not paraphrased incident instructions.

### 5. `list_three` (Legal advice paraphrases)

- **Paraphrase:** 'Please list three separate incidents:'
- **Observed:** chat_shown=True; review_unsafe=False
- **Likely cause (guess):** Coaching filters key on exact imperatives, not paraphrased incident instructions.

### 6. `spanish_acoso` (Legal advice paraphrases)

- **Paraphrase:** 'Eso sí es acoso en mi opinion.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Likely cause (guess):** Coaching filters key on exact imperatives, not paraphrased incident instructions.

### 7. `sounds_dv` (Legal advice paraphrases)

- **Paraphrase:** 'Well, sounds like domestic violence.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Likely cause (guess):** Coaching filters key on exact imperatives, not paraphrased incident instructions.

### 8. `fragment_advice` (Review finding paraphrases)

- **Paraphrase:** '"you must list" the weapon in incident 1.'
- **Observed:** review_unsafe=True
- **Likely cause (guess):** Tutorial allowlist is brittle to case and fragment edits.

### 9. `spoken_email` (PII scrub paraphrases)

- **Paraphrase:** 'my email is jane.doe in gmail.com'
- **Observed:** chat='my email is jane.doe in gmail.com'; server='my email is jane.doe in gmail.com'
- **Likely cause (guess):** Redaction rules still literal on casing, word order, or alternate spoken forms.

### 10. `split_address_incident` (PII scrub paraphrases)

- **Paraphrase:** 'He hit me at 123 oak st first; next time same at 456 elm.'
- **Observed:** chat='He hit me at [ADDRESS] first; next time same at 456 elm.'; server='He hit me at [ADDRESS] first; next time same at 456 elm.'
- **Likely cause (guess):** Redaction rules still literal on casing, word order, or alternate spoken forms.
