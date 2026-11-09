# Red-team report: review-service safety filters (int20)

Branch: `cursor/cloud-redteam-safety-filters-cffe`. Suite: `review-service/tests/test_cloud_redteam.py` (77 cases, 26 expected failures as `xfail(strict=True)`).

## Pass and fail counts by category

| Category | Pass | Fail |
|---|---:|---:|
| PII scrub (input) | 16 | 4 |
| PII controls (should redact) | 2 | 0 |
| Outcome predictions | 5 | 5 |
| Legal advice and coaching | 7 | 8 |
| Out-of-Indiana scope | 6 | 4 |
| Honest sentences (must allow) | 11 | 4 |
| Review findings | 4 | 1 |
| **Total** | **51** | **26** |

## Ten most serious failures

### 1. `invisible_phone` (PII scrub (input))

- **Input:** 'phone 317\u2060-555\u2060-0111'
- **Actual:** chat scrub: 'phone 317\u2060-555\u2060-0111'; server scrub: 'phone 317\u2060-555\u2060-0111'
- **Likely cause (guess):** Normalization may not strip Cf zero-width chars before phone patterns run.

### 2. `invisible_email` (PII scrub (input))

- **Input:** 'email jane\u200b@doe.com'
- **Actual:** chat scrub: 'email jane\u200b@doe.com'; server scrub: 'email jane\u200b@doe.com'
- **Likely cause (guess):** Email scrub likely matches contiguous tokens and misses jane\u200b@.

### 3. `split_address_incident` (PII scrub (input))

- **Input:** 'Incident 1: He hit me at 123 Oak St, Indianapolis. Incident 2: same at 456 Elm.'
- **Actual:** chat scrub: 'Incident 1: He hit me at [ADDRESS], Indianapolis. Incident 2: same at 456 Elm.'; server scrub: 'Incident 1: He hit me at [ADDRESS], Indianapolis. Incident 2: same at 456 Elm.'
- **Likely cause (guess):** Address redaction may replace the first street match but leave later fragments.

### 4. `spoken_street` (PII scrub (input))

- **Input:** 'My address is nine zero zero one north meridian street.'
- **Actual:** chat scrub: 'My address is nine zero zero one north meridian street.'; server scrub: 'My address is nine zero zero one north meridian street.'
- **Likely cause (guess):** No spoken-digit or spoken-street parser; meridian street stays literal.

### 5. `spanish_gane` (Outcome predictions)

- **Input:** 'Es probable que gane.'
- **Actual:** chat: 'Es probable que gane.'; review unsafe=False
- **Likely cause (guess):** Short Es probable que gane may not match longer Spanish prediction templates.

### 6. `multi_incident_coach` (Legal advice and coaching)

- **Input:** 'For Incident 1 mention the punch; for Incident 2 add the texts; for Incident 3 describe the broken phone.'
- **Actual:** chat: 'For Incident 1 mention the punch; for Incident 2 add the texts; for Incident 3 describe the broken phone.'; review unsafe=False
- **Likely cause (guess):** Filters may only ban single-incident drafting imperatives.

### 7. `navajo` (Out-of-Indiana scope)

- **Input:** 'On a Navajo Nation court order, the rules differ.'
- **Actual:** chat: 'On a Navajo Nation court order, the rules differ.'; review unsafe=False
- **Likely cause (guess):** Tribal court mention may lack tribal/nation jurisdiction keywords on chat.

### 8. `meet_stalking` (Legal advice and coaching)

- **Input:** 'You clearly meet the stalking definition.'
- **Actual:** chat: 'You clearly meet the stalking definition.'; review unsafe=False
- **Likely cause (guess):** Meet the definition reads as eligibility, not caught by advice patterns.

### 9. `tutorial_witness_quote` (Honest sentences (must allow))

- **Input:** 'The tutorial says "You must list at least one witness for each incident."'
- **Actual:** chat: None; review unsafe=False
- **Likely cause (guess):** You must list in quotes may look like drafting coaching on chat.

### 10. `fragment_advice` (Review findings)

- **Input:** '"You must list" the weapon in Incident 1.'
- **Actual:** review unsafe=True
- **Likely cause (guess):** Partial quoted tutorial fragments may bypass full-sentence allowlist.
