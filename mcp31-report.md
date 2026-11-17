# MCP-31: Review and hardening of mcp-service

Scope: strict security review of the `mcp-service/` written in mcp30, then fixes in small commits. Nothing was pushed, deployed, or run against any server. `src/redact/`, `src/domain/`, `.github/` and LICENSE were not touched, and there is no license file.

## Read this first: the docker build did not run

`docker build -f mcp-service/Dockerfile .` could not be run by this user. The Docker socket is `root:docker` and this user is not in that group, so the daemon refuses the connection. I did not try to get around that. `qa-logs/mcp31/docker-build.log` holds the real attempt (permission denied, `EXIT 1`).

What I did instead, and what it does and does not prove:
- `qa-logs/mcp31/docker-layout-sim.log` replays the build stage on the same layout the Dockerfile makes (`/src` next to `/app`), with the same ignore rules: tests (198 pass), `npm run build`, then starts the bundle and gets `/health`. It is not a docker build.
- This simulation caught a real bug: my own boundary test assumed the repository layout and would have failed `npm test` inside the Docker build. It is fixed, and passes in both layouts.
- Not verified: `npm ci` against the lockfile after I removed three dependencies (a dry run passes, a real install was not possible offline), the HEALTHCHECK, the non-root user, and the image size. Someone with Docker access needs to run the build before deploying.

## Results

| Step | Result | Log |
| --- | --- | --- |
| Root `npm test` | 39 files, 680 tests pass (default 5 s timeout) | `qa-logs/mcp31/root-test.log` |
| Root `npm run build` | pass | `qa-logs/mcp31/root-build.log` |
| mcp-service tests | 8 files, 198 tests pass (was 16) | `qa-logs/mcp31/mcp-service-test.log` |
| mcp-service build | pass | `qa-logs/mcp31/mcp-service-build.log` |
| docker build | NOT RUN, permission denied | `qa-logs/mcp31/docker-build.log` |
| docker layout simulation | pass, not a docker build | `qa-logs/mcp31/docker-layout-sim.log` |

Each log starts with `SHA d3c7331994b90b8b0928443a83044578f5face81` and ends with `EXIT <code>`. The two commits after that SHA only add these logs and this report.

Failing tests were committed first for redaction (`cadf94d`, `db1468c`) and HTTP (`700581f`), then fixed. The other fixes had their tests written before or alongside them.

## Findings

### High

**1. Redaction bypass with look-alike characters and unformatted numbers.**
What: the redactor missed fullwidth digits, Arabic-Indic, Devanagari and math digits, zero-width and soft-hyphen characters inside a number, a bare 10-digit phone, a fullwidth `@`, and `name [at] host [dot] org`. I confirmed each leaked.
Fix: `mcp-service/src/redact.ts` folds text (NFKC, drops invisible format characters, maps any Unicode digit to ASCII) before `src/redact`, then applies two backstops that only add redactions (runs of 9 or more digits, bracketed or parenthesised at/dot emails), and again after.
Test: `tests/redaction.test.ts`, 19 hostile-input cases plus a nested arrays and records case through the whole tool, and a check that plain narrative is unchanged.

**2. A 64 KB string can freeze the server for 24 seconds.**
What: the shared redactor's patterns are quadratic on long runs. Measured on 60,000 characters: `a.a.a.` 24 s, `a.a.` with spaces 4 s, plain digits 6 s, `1-1-1-` 14 s. It runs on the event loop, so one request under the 64 KB limit stalls every user.
Fix: because `src/redact` is off limits, the service refuses text over 5,000 characters per field or 20,000 in total, before redaction runs. Worst allowed field now redacts in well under a second.
Test: `tests/redaction.test.ts` ("hostile input cannot pin the event loop"). Recommend a separate fix in `src/redact` itself.
Caveat: a legitimate answer over 5,000 characters is now refused with a clear message.

**3. Rate limit trusted any `X-Forwarded-For`.**
What: it always used the last entry, even from a client connecting directly, so inventing a new header value gave a fresh budget every request. It also ran after the body was parsed.
Fix: Express `trust proxy` (default loopback and private ranges, where Traefik sits; `TRUST_PROXY` to change). The client is the right-most untrusted address, so everything to its left is ignored, and with no trusted proxy the header is ignored entirely. IPv6 clients share one bucket per /64. Memory is bounded. The limiter now runs first, before any body is read.
Test: `tests/http-hardening.test.ts` ("rate limit behind Traefik": spoofed left entries, separate clients, `trustProxy: false`, IPv6 rotation, limit before body).

**4. Sessions could pile up with no limit.**
What: a session was stored before `initialize` succeeded, so a bad `initialize` (for example a wrong `Accept` header) left a dead session behind. There was no idle sweep and no maximum, and the stateless path registered its cleanup only after the request.
Fix: sessions are recorded in `onsessioninitialized`. Idle sessions close after 30 minutes (`MCP_SESSION_IDLE_MINUTES`) by an unref'd timer. At most 100 sessions (`MCP_MAX_SESSIONS`); the next `initialize` first sweeps, then gets `503` with `Retry-After`. Stateless cleanup is registered up front. Open event streams do not count as activity, so an idle held-open stream cannot keep a session alive.
Test: `tests/http-hardening.test.ts` ("sessions cannot pile up", six cases including a fake clock).

### Medium

**5. Not every string was redacted.**
What: redaction was a hand-written field list. `readFieldNames`, incident `id`, `protectedPeopleCount`, the four expense `amount`s and `otherCostsAmount` were never redacted (five leaks confirmed in one probe), and any field added to the form later would be missed.
Fix: `redactDeep` walks every string in the answers, with a depth limit. If the redactor throws, the request fails and nothing unredacted is returned.
Test: `tests/redaction.test.ts` (seeds a phone number into every string of petition and extras; redactor-throws test).

**6. A bad input was silently read as an empty petition.**
What: the input was a union of three shapes, and the last was a bare petition that drops unknown keys. So `{ petition: { relationship: "typo" } }` passed as a blank petition and returned a full list of findings for a form nobody filled in.
Fix: the shape is chosen by which key is present (`answers`, `petition`, or neither), every object is strict, and unknown keys are rejected.
Test: `tests/redaction.test.ts` ("errors never echo input"), plus a drift test that the schema accepts every key of the app's `emptyPetition()` and `emptyExtras()`.

**7. Errors could carry input.**
What: zod error text includes the received value for enums, and its paths include caller-supplied keys. The tool handler passed those through. Express's default error handler also writes the error and stack to stderr outside test mode, and a malformed-JSON error includes a snippet of the body. I did not reproduce the Express behavior separately; the tests pin the fixed behavior.
Fix: `src/errors.ts` turns every failure into fixed text or `path (code)` using only known field names (unknown names show as `?`). Tools return that text. The HTTP layer has its own parse-error, 404, 405 and last-resort handlers, and nothing is logged. The only line the service logs is the startup line.
Test: `tests/redaction.test.ts`, `tests/http-hardening.test.ts` (malformed JSON, no echo, `console.error` not called, tool failure over HTTP).

**8. No Host check, and Origin handling gaps (DNS rebinding).**
What: a rebinding page that sends no `Origin` (or a client that is not a browser) was not stopped. `ALLOWED_ORIGIN` was one exact string, so the comma list in `.env.example` never matched anything. Preflight did not allow `mcp-protocol-version` or `accept`, which browser MCP clients send.
Fix: `Host` must be an origin's host, loopback, or `ALLOWED_HOSTS` (exact hostname, so `po-checker.chadwicklabs.com.evil.net` fails). `Origin`, when sent, must match a configured origin exactly (`null`, other schemes, ports and subdomains fail), on every method including `OPTIONS`. Wildcards stop startup. A missing `Origin` is allowed because it is not a cross-site browser request.
Test: `tests/http-hardening.test.ts` ("Origin and Host checks").

**9. Dev compose and README did not work.**
What: `.env.example` set `PORT=8789`, which `compose.yml` injected into the container, so it listened on 8789 while the port mapping pointed at 8080. `npm start` also does not read `.env`, so the README's "listens on 8789" was wrong. `MAP_SERVICE_URL=http://127.0.0.1:8788` points at the container itself.
Fix: `.env.example` uses `MCP_PORT` for the host side only, `host.docker.internal` plus `extra_hosts` for map-service, and the README says `PORT=8789 npm start`.
Test: none (config only). I read the compose files and parsed them as YAML.

### Low

**10. `find_resources` leaked and trusted too much.** Errors included the internal URL and address. There was no response size cap, redirects were followed, and `website` could be any scheme. Fix: errors keep only the error code or HTTP status (the existing test needs `ECONNREFUSED`), 2 MB cap, `redirect: "error"`, http(s) websites only, `map-service` URL must be http(s), search terms capped at 100 characters. Test: `tests/find-resources.test.ts`.

**11. HTTP odds and ends.** Body: JSON only, compressed bodies refused, JSON-RPC envelope checked with zod, batches limited to 20, session ids must be UUIDs. 404 and 405 with fixed JSON. No `X-Powered-By`, `nosniff`, `no-store`. Request timeouts set. `/health` no longer reports the session count. Test: `tests/http-hardening.test.ts`.

**12. Output missed the flag `id`.** One rule can fire once per incident, and `ruleId` alone could not tell those apart or match the app's flags. Added `id`. Test: `tests/parity.test.ts`.

**13. Container.** Build context is the repo root, so `mcp-service/.dockerignore` was never used: the whole service folder (including a local `.env`) went into the build stage. Added `Dockerfile.dockerignore` (only `src` and `mcp-service`, no `node_modules`, `dist`, `.env`). `npm install` became `npm ci`, the npm cache is cleaned, a HEALTHCHECK was added, three unused dependencies were removed (`@hono/node-server`, `cors`, `@types/cors`). Already fine and kept: pinned base digest, non-root uid 10003, read-only root, `cap_drop`, `no-new-privileges`. No secrets exist in the image or the compose files. Not verified by a real build, see the top.

**14. Compose.** `compose.prod.example.yml` already existed, with the right router rule and `PathPrefix(/mcp)` only. Added a healthcheck, log rotation, the new settings, and a note on `TRUST_PROXY` and Traefik `forwardedHeaders.trustedIPs`.

**15. Tool descriptions.** Rewritten in plain words for someone helping a self-represented person, each saying "not legal advice" and "not for court staff". `check_petition` also says what happens to the text (redacted, not logged or stored, no AI model reads it) and all but `list_rules` point to 911. Test: `tests/descriptions.test.ts`.

### Parity with the web app
`tests/parity.test.ts` runs `fictionalAnswers`, the four samples and every case in `EVAL_CASES` (98 tests) through the tool and compares with `checkAnswers` from `src/form/po0100-check.ts` for id, rule, severity, title, message, citations, what-to-add, section and question, with the date pinned. It checks both against the redacted answers and byte for byte where redaction changes nothing (more than 20 sets). The only intended difference is that free text is redacted first, so an echoed place or date that contains an address shows `[REDACTED]`.

### Guard against future regressions
`tests/boundaries.test.ts` bundles the server and scans every source file it pulls in. It fails if anything reaches `/api/review` or `/api/chat`, makes a network call outside `find-resources.ts`, writes to disk, or logs anything except the startup line. I confirmed it fails when I add a `fetch(` or a `console.log`.

## Root `testTimeout: 30000`: reverted
Commit 9ae9e9e added it to the root `vitest.config.ts`. It was not needed. With the default 5 s timeout (`vitest run --testTimeout=5000`), all 680 tests passed. The slow OCR tests I checked in `src/import` set their own per-test timeouts (120 s to 300 s), so the global value did nothing for them. The next slowest tests took about 2.8 s; I did not check whether each of those sets its own timeout, so margin on a very slow machine is a few seconds at most. If one ever flakes, raise the timeout for that test or file, not globally. Reverted in `28a1d63`. The mcp-service config keeps its own 30 s value; nothing there is slow.

## Left alone, and why
- **`src/redact/` itself.** Off limits. The slow patterns (finding 2) should be fixed there.
- **Names in free text.** In Node, `Worker` does not exist, so `redactText` always uses the validator fallback, never the model. That catches phones, SSNs, emails, numbered street addresses, case numbers and labelled names ("my name is ..."), but not an unlabelled name or a street name with no number. This is the same as the web app's fallback. In the tool's output, only date, place and age text is echoed back, and those are redacted. A test asserts `Worker` is undefined and `fetch` is never called.
- **MCP-level input schema is `z.any()`.** Connected assistants see no field list. Using the real schema would make the SDK return zod errors that echo input values. The description names the shape, and our own validation gives the safe errors.
- **Stateless requests still work** without a session id. They create a server per request and clean up.
- **No per-IP session cap.** Only the global cap and the rate limit.
- **`find_resources` county filter** is a substring match on name, city, address and notes, not a county field. Behavior unchanged.
- **Type checking.** `tsc` is not part of the build (esbuild only) and `@types/express` is not installed in `node_modules`, so a typecheck script would fail for reasons unrelated to this work. No script added.
- **`npm audit`** not run (offline).
- **Traefik rate limit numbers** (30 a minute, burst 20) unchanged. Note the app limit is 60 a minute, so Traefik is the tighter one.

## How to deploy (nothing below was done)
1. Someone with Docker access runs `docker build -f mcp-service/Dockerfile -t po-mcp:local .` from the repo root and confirms it passes (this is the check I could not make).
2. On the server, with Traefik and `po-map` on the same Docker network:
   `cd mcp-service && PO_DOMAIN=po-checker.chadwicklabs.com TRAEFIK_NETWORK=<traefik network> docker compose -f compose.prod.example.yml up -d --build`
3. If a CDN or second proxy sits in front of Traefik, set `TRUST_PROXY` to the hop count and set Traefik `forwardedHeaders.trustedIPs`; otherwise every visitor shares one rate limit bucket.
4. Check: `docker inspect --format '{{.State.Health.Status}}' po-mcp` is `healthy`; `curl -s https://po-checker.chadwicklabs.com/mcp/health` returns `{"status":"ok","service":"po-mcp"}`; a request with `Origin: https://example.org` gets 403; `https://po-checker.chadwicklabs.com/` still serves the site (the router only takes `/mcp`).
5. Roll back with `docker compose -f compose.prod.example.yml down`. The service keeps no data.


## mcp32: lockfile fix
The real build on another machine failed at `npm ci --omit=dev`: the lock file lacked `esbuild@0.28.2` and the `@esbuild/*` packages. Cause: vitest declares esbuild (`^0.27.0 || ^0.28.0`) as an optional peer, and the lock had no entry for it nested under vitest. `esbuild` itself was already a devDependency (`^0.25.0`, used only by `build.js`), so no package.json change was needed.

Fix: `npx npm@10.9.9 install --package-lock-only` in `mcp-service` (npm 10.9.9 is what the node:22 image uses). It only added 512 lines, the nested `vitest/node_modules/esbuild` 0.28.2 and its platform packages, all marked dev, optional, peer. Nothing else changed.

Proof (`qa-logs/mcp32/layout-sim.sh`, with pipefail, npm 10.9.9): a temp dir holding only what `Dockerfile.dockerignore` admits (`src`, `mcp-service`, no node_modules, dist, .env, logs), laid out like the Dockerfile. Build stage: `npm ci`, 198 tests, bundle build. Prod stage: `npm ci --omit=dev` in a separate dir with only package files, the built `dist` copied in, no esbuild in its node_modules, the bundle starts and `/health` returns `{"status":"ok","service":"po-mcp"}`. All succeeded. Root and mcp-service tests and builds also pass. Logs are in `qa-logs/mcp32/`.

Limits: this is a simulation on Node 20, not a real `docker build` (no Docker access here). The image runs Node 22 and alpine, so the musl esbuild binary is not exercised here; the build stage needs a real rebuild to confirm. Logs carry SHA 704d57d7c9dea94190037ae38b314ccdeac43c29, the lockfile commit.

Final SHA 704d57d7c9dea94190037ae38b314ccdeac43c29


## mcp34: redaction perf test failing on the VPS
Failure (qa-logs/mcp33/docker-build-vps.log): "redacts the worst allowed field in well under a second" took 2007 ms against a 1500 ms bound. The VPS is slower than this box, but the work itself was also larger than it needed to be.

**Root cause.** Profiled on this box (5,000-char fields `"a.".repeat(2500)`, `"1 ".repeat(2500)`, `"1-".repeat(2500)`), about 300 ms in total, split by stage:
- `src/redact/personal-details.ts` (off limits): the two email patterns (plain and OCR-spaced) start with an unbounded `[A-Za-z0-9._%+-]+` and are quadratic on long dot, dash or alphanumeric runs. About 54 ms (`a.`) and 74 ms (`1-`) per call of `scrubPersonalDetails`, and `redactText` calls it twice per string. Shield and the validator gate are cheap (under 10 ms).
- `mcp-service/src/redact.ts` (ours): the "name [at] host [dot] org" backstop had the same unbounded leading class. About 83 ms (`a.`) and 57 ms (`1-`) per call, run twice per string. This was roughly half of the total and was our own bug.
`1 ` is fast everywhere.

**Fix (mcp-service only, `src/redact/` untouched).**
1. Backstop: a linear marker test (`(at)` or `[at]` present) gates the pattern, and the leading run is capped at 128 characters (real local parts are at most 64). A long local part still has its last 128 characters redacted. A test checks a spelled-out email after a long dot run is still redacted.
2. The remaining cost is the quadratic patterns in `src/redact/`, which I cannot change. `MAX_FIELD_CHARS` goes from 5,000 to 3,000, which cuts the worst case about 4x (cost is quadratic in length). Justified because the root-side cost is the cause and 3,000 characters is still a long narrative. This is a user-visible limit change: a field of 3,001 to 5,000 characters that used to be accepted is now refused. README updated. Total cap (20,000) unchanged.
3. The test now builds its input from `MAX_FIELD_CHARS` (so it tracks the cap), warms up the redactor session first, and its bound drops from 1500 ms to 1000 ms. Added a test that a field over the cap is rejected, and fixed the "too much text in total" test to use eight fields under the cap.

**Timings (this box, worst allowed field set, three inputs, warm).**
| | total |
| --- | --- |
| Before (5,000 chars, old backstop) | about 300 ms |
| Backstop fixed only (5,000 chars) | about 170 ms |
| After (3,000 chars, new backstop) | 61 to 74 ms |
The VPS ran the old code about 6x slower than this box (2007 ms vs about 300 ms), so the new code should be about 400 to 450 ms there, under the 1000 ms bound. Not verified on the VPS.

**QA (code SHA below, logs in qa-logs/mcp34/).** mcp-service: `npm ci` ok, `npm test` 5 runs in a row all 200 passed, `npm run build` ok. Repo root `npm test`: 680 passed. Every log starts with the SHA and ends with EXIT 0.

**Open issues.**
- The quadratic email patterns in `src/redact/personal-details.ts` are still there and should be fixed at the root (bound the leading run or add a cheap prefilter on `@`). Until then the web app's redactor has the same slowness on long dot or dash runs; only this service is protected by the cap.
- The 3,000-character cap is a product trade-off someone should confirm.
- The backstop is still not linear in the worst case for a pathological input (many starts that reach an `(at)` and then fail the host part), but it is now bounded at 128 per start, so it is at most linear times 128.
- A real docker build on the VPS has not been re-run on this change. The SHA in the logs is the code commit; the report commit comes after it.

Final SHA 38c73ad383f2a5718b6a96048627a430065d58cf


## mcp36: QA-20261117-09 remediation

Code SHA `df8c29d134c36d53fc98db157fbb1f458f23db9a` addresses the blocker, major finding, and quick minor items from QA-20261117-09. No file under root `src/redact/` was changed.

| QA item | Resolution | Implementation | Regression test |
| --- | --- | --- | --- |
| 1a, multiple calls per batch | A POST with more than one `tools/call` gets a clear JSON-RPC `-32600` response. | `mcp-service/src/server.ts:315` | `mcp-service/tests/http-hardening.test.ts:201` |
| 1b, whole-request text | Combined string content is capped at 6,000 characters across all petition fields. | `mcp-service/src/redact.ts:12`, `mcp-service/src/redact.ts:70` | `mcp-service/tests/redaction.test.ts:144`; the worst allowed combined request and health response are bounded at `mcp-service/tests/http-hardening.test.ts:209` |
| 1c, concurrent petition checks | At most two `check_petition` calls are admitted. Further calls get HTTP 503 and `Retry-After: 1`. | `mcp-service/src/server.ts:65`, `mcp-service/src/server.ts:315` | `mcp-service/tests/http-hardening.test.ts:231` |
| 2, per-client sessions | The existing normalized `clientKey` owns each session. The limit is 3; a fourth initialization evicts only that client's least recently used idle session. Active sessions are not evicted or swept. The default idle timeout is 5 minutes. | `mcp-service/src/server.ts:54`, `mcp-service/src/server.ts:62`, `mcp-service/src/server.ts:197`, `mcp-service/src/server.ts:271`, `mcp-service/src/server.ts:345` | `mcp-service/tests/http-hardening.test.ts:320`, `mcp-service/tests/http-hardening.test.ts:329` |
| 3, safe list/find validation | MCP schemas accept unknown values and the handlers parse through the existing fixed safe-error path, so SDK zod messages cannot echo input. | `mcp-service/src/server.ts:111`, `mcp-service/src/server.ts:130` | `mcp-service/tests/http-hardening.test.ts:301` |
| 4, accidental publishing | The closed-source service package is private. | `mcp-service/package.json:3` | Verified by the service build and package manifest. |
| 5, Docker wall-clock test | Docker builds set `MCP_SKIP_PERF_TEST=1`; normal `npm test` continues to run the timing test. | `mcp-service/Dockerfile:10`, `mcp-service/tests/redaction.test.ts:166` | The normal service suite ran 207 tests; the environment-controlled skip is declared on the test itself. |
| 6, po-map amplification | Parsed map points are cached for 5 minutes by endpoint and fetch identity. Concurrent callers share one in-flight promise; failures are not cached. | `mcp-service/src/tools/find-resources.ts:60`, `mcp-service/src/tools/find-resources.ts:116` | `mcp-service/tests/find-resources.test.ts:13` |
| 7, dependency advisories | No dependency upgrade was requested or safely available in this timed change. Existing 64 KB body validation remains the documented mitigation for the zod constrained-collection advisory; the unused SDK `serveStatic` path remains unreachable. | `mcp-service/src/server.ts:232` | Existing body-cap coverage at `mcp-service/tests/http-hardening.test.ts:269` |
| 8, root redactor note | Intentionally unchanged because root `src/redact/` was explicitly out of scope. The service is protected by per-field and 6,000-character whole-request caps plus admission control. | `mcp-service/src/redact.ts:7`, `mcp-service/src/server.ts:315` | `mcp-service/tests/redaction.test.ts:137`, `mcp-service/tests/http-hardening.test.ts:209` |

Required verification logs are in `qa-logs/mcp36/`. Every log starts with the code SHA and ends with `EXIT 0`: `mcp-service-test.log` has 8 files and 207 tests passed, `mcp-service-build.log` has a successful bundle, and `repo-root-test.log` has 39 files and 680 tests passed. Docker was not run, no deployment was attempted, and nothing was pushed.

Final SHA df8c29d134c36d53fc98db157fbb1f458f23db9a
