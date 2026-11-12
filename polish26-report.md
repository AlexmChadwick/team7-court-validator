# polish26 report

Code commit tested: 43e78c420017f43f0374b67a59718c1d432dd0c4

## What changed

- The "Ask a question" button is now a round icon. It keeps its aria-label, a visible focus ring, and keyboard access.
- At 1500 px wide and up, the text label shows next to the icon.
- At 1168 px and up, the page margin is wide enough to hold the button, so it floats in the bottom-right corner without touching the content column.
- Below 1168 px, the closed button sits in the page flow under the footer. It never covers content. When the chat is open, it floats as before.
- The map page keeps its own left-side placement.
- The extra footer padding was removed, since it is no longer needed.
- The About page now says uploads go straight to the results. The results show a "What we read from your file" panel and a "Fix what we read" link.

## Tradeoff

- Below 1168 px the button is at the end of the page, not floating. It is less visible there. I chose this because a floating button always covers something on a short phone page.

## Tests

- New e2e test: the button box does not overlap text, links, buttons, inputs, or the drop zone.
- It runs on home, upload, and results at 1280x800 and 390x844, at the top and the bottom of the page, in Chromium and WebKit.
- npm test: 647 passed.
- npm run build: passed.
- Full Playwright e2e: 156 passed.
- Mobile check: passed.
- No src/redact, LICENSE, .github, src/domain rule logic, or text was changed. No new em-dashes or "..." in comments.
- Logs are in qa-logs/polish26/. Screens are in qa-logs/polish26/screens/.


The report is committed after the code, so it cannot hold its own SHA. This is the code commit.

Final SHA 43e78c420017f43f0374b67a59718c1d432dd0c4
