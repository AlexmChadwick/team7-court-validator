# MCP38 QA remediation

Scope: fix every item in `/workspace/qa/evidence/ai4i-mcp-2ba0330/VERDICT.md` on branch `mcp30`, starting from `2ba0330432811b814f1dc7118bb2704c41ff2c70`.

## QA item 1: deterministic in-flight admission control

Finding: the limit of two concurrent `check_petition` calls existed, but the test tried to create overlap by sending expensive requests. The synchronous work often completed before another request handler observed the counter, so all three requests could return 200 and the normal test suite failed.

Fix:

- Added `ServerConfig.checkPetitionAdmissionHook`, an optional async test hook that runs only after a `check_petition` request increments the in-flight counter and enters the protected section.
- Replaced the timing-dependent test input with a controlled barrier. The first two requests wait inside the hook. Only after both are admitted does the test send a third request.
- The test proves the third overlapping request receives HTTP 503 and `Retry-After: 1`, then releases the first two requests and proves both return HTTP 200.
- Removed `skipIf(process.env.MCP_SKIP_PERF_TEST === "1")` from this admission-control test. It now runs in every normal and image test invocation without depending on machine speed or redaction timing.

Files changed:

- `mcp-service/src/server.ts`
- `mcp-service/tests/http-hardening.test.ts`

## Verification

Logs are in `qa-logs/mcp38/`. Each captured command ends with `EXIT 0`.

| Check | Result | Log |
| --- | --- | --- |
| Service `npm test`, run 1 | 8 files, 207 tests passed | `mcp-service-test-run1.log` |
| Service `npm test`, run 2 | 8 files, 207 tests passed | `mcp-service-test-run2.log` |
| Service `npm test`, run 3 | 8 files, 207 tests passed | `mcp-service-test-run3.log` |
| Service `npm run build` | Bundle built successfully | `mcp-service-build.log` |
| Repository root `npm test` | 39 files, 680 tests passed | `repo-root-test.log` |

Boundary checks confirmed that no file under `src/redact/` or `.github/workflows/` changed. No license was added or changed. No push or deployment was performed.
