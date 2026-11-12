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

