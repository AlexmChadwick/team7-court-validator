# QA-20261117 fix report

1. AI review consent: Results now shows a default-off opt-in checkbox. The review API is called only after the user activates it, and the page states that nothing is sent before then. A unit test verifies the consent guard makes no fetch call, and an end-to-end test verifies Results sends no request before opt-in and one request afterward.
2. Notice dialog scrolling: opening the notice now locks overflow on both the document root and body, then restores their prior values on close or unmount. The end-to-end test checks the lock, attempts a wheel scroll, and checks restoration.
3. Real-use wording: removed class and prototype language from About and README, described the example as fictional, and retained the README statement that this is not an official court site.
4. Sample link copy: changed "Try a sample example" to "Try a fictional example" and updated its tests.

Verification:

- `npm test`: 37 files and 654 tests passed. Log: `qa-logs/pop35/npm-test.log`.
- `npm run build`: passed. Log: `qa-logs/pop35/npm-build.log`.
- `npx playwright test`: 170 tests passed across Chromium and WebKit. Log: `qa-logs/pop35/playwright.log`.
- `src/redact/` and GitHub Actions were not changed. No license was added and nothing was published or pushed.
