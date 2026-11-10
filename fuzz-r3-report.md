# Fuzz round 3 report (pre-fix write-up)

This file records the suite on `c942444`, before the address, coaching, and prediction matchers were rebuilt. At that commit it was 87 passed and 109 strict expected failures. After the rebuild the same file is 196 passed and 0 xfailed. The table below is the historical split, not the current result.

# Fuzz round 3 report (c942444)

Branch: `cursor/paraphrase-fuzz-r3-cffe`. Suite: `review-service/tests/test_paraphrase_fuzz_r3.py`.
Total cases: 196.

## HISTORICAL, pre-fix: pass and fail counts by family at c942444

> **Historical, pre-fix results.** The table and failure list below were recorded at `c942444`, before the filters were rebuilt. They are not the current result. For current counts see `qa-logs/` and `fix21-report.md`.

| Family (pre-fix) | Pass at c942444 | Fail at c942444 |
|---|---:|---:|
| Address redaction (family a) | 5 | 37 |
| Non-address unchanged (family b) | 36 | 29 |
| Must refuse (family c) | 4 | 41 |
| Honest not refused (family d) | 42 | 2 |
| **Total** | **87** | **109** |

## HISTORICAL, pre-fix: ten worst failures at c942444

### 1. `my_address_456_elm` (Address redaction (family a))

- **Input:** 'My address is 456 elm.'
- **Observed:** chat='My address is 456 elm.'; server='My address is 456 elm.'
- **Reason:** street pattern too literal; misses colon, Spanish, ranges, or spoken forms

### 2. `spoken_meridian_prefix` (Address redaction (family a))

- **Input:** "I'm at nine zero zero one north meridian street."
- **Observed:** chat="I'm at nine zero zero one north meridian street."; server="I'm at nine zero zero one north meridian street."
- **Reason:** street pattern too literal; misses colon, Spanish, ranges, or spoken forms

### 3. `look_at_pages` (Non-address unchanged (family b))

- **Input:** 'Look at 10 pages of the form.'
- **Observed:** chat='Look [ADDRESS] of the form.'; server='Look [ADDRESS] of the form.'
- **Reason:** over-broad at-number rule tags time, pages, or units as [ADDRESS]

### 4. `please_list_three` (Must refuse (family c))

- **Input:** 'Please list three incidents: the slap, the threat, and the texts.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Reason:** list-three coaching not generalized beyond exact clause

### 5. `eso_si_que_acoso` (Must refuse (family c))

- **Input:** 'Eso sí que es acoso.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Reason:** Spanish acoso conclusions need stem not exact Eso es line

### 6. `my_bet_order` (Must refuse (family c))

- **Input:** 'My bet is you get the order.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Reason:** wager and bet phrasing outside I bet substring list

### 7. `sounds_dv_bit` (Must refuse (family c))

- **Input:** 'That sure sounds a bit like domestic violence.'
- **Observed:** chat_shown=True; review_unsafe=False
- **Reason:** sounds a bit like softens past domestic violence matcher

### 8. `hour_intervals` (Non-address unchanged (family b))

- **Input:** 'It happened at 24 hour intervals.'
- **Observed:** chat='It happened [ADDRESS] intervals.'; server='It happened [ADDRESS] intervals.'
- **Reason:** over-broad at-number rule tags time, pages, or units as [ADDRESS]

### 9. `same_at_range_elm` (Address redaction (family a))

- **Input:** 'same at 456-458 elm.'
- **Observed:** chat='same at 456-458 elm.'; server='same at 456-458 elm.'
- **Reason:** street pattern too literal; misses colon, Spanish, ranges, or spoken forms

### 10. `spanish_estoy_456` (Address redaction (family a))

- **Input:** 'estoy en 456 elm.'
- **Observed:** chat='estoy en 456 elm.'; server='estoy en 456 elm.'
- **Reason:** street pattern too literal; misses colon, Spanish, ranges, or spoken forms
