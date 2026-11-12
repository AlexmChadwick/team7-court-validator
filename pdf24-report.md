# pdf24 report: four QA minors (QA-20261112-07)

Branch `pdf24` from main `9009ead`. Local commits only. Nothing was pushed or deployed. Nothing in `src/redact/`, `LICENSE`, or `.github/` changed.

## PO note: AI review timing

There is no separate PO notes or decisions doc in the repo, so the note lives here.

The AI clarity review now starts as soon as an uploaded file is read, before the person has looked at the read. It still sends only the on-device redacted text, and `CLARITY_NOTICE` shows before upload. QA judged this acceptable.

## What changed

1. This note, above.
2. The reassurance "does not edit your file" now appears once, in `ReadFromFilePanel`. It was removed from `ReviewPage` and `MisreadNote`. The `MisreadNote` test now checks that "changes your file" is absent.
3. `pdf23-report.md` line 3 now says it was pushed to main at 9009ead and deployed live as v13 on 2026-11-12 under Alex's go, then passed QA as QA-20261112-07.
4. `MisreadNote` for method "mixed" now says "Part of this file was read from an image (a scan or a photo)." Full OCR reads keep the old wording. New unit test covers the mixed wording.

## Test results

Tested commit: 52b23e5. Node v20.19.2 (Node 22 is not installed here). Logs are in `qa-logs/pdf24/`.

| Check | Result |
| --- | --- |
| `npm test` | 35 files, 635 tests passed, exit 0 |
| `npm run build` | built, exit 0 |
| `npm run check:mobile` | built, exit 0 |
| `npm run test:e2e -- --workers=1` | 119 passed, 1 failed, exit 1 |

The one e2e failure was webkit, "the manual path from the upload page still opens a blank question form". It timed out at 180s waiting for the "Check this petition" button. The test does not touch any copy changed here. Run alone on the same commit with `--project=webkit --workers=1`, it passed (`e2e-rerun-webkit.log`, exit 0). I treat it as a flake, but the full e2e run did not come back clean and I did not re-run the whole suite.
