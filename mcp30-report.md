# MCP-30 Service Implementation Report

This report describes the implementation of the Streamable HTTP Model Context Protocol (MCP) server for Petition Checker, containerized as `mcp-service/` and configured for deployment at `https://po-checker.chadwicklabs.com/mcp`.

## What Was Built

A new standalone service folder `mcp-service/` modeled directly on the architecture, security posture, and containerization patterns of `review-service/` and `map-service/`:

1. **Streamable HTTP MCP Server**:
   - Built using the official `@modelcontextprotocol/sdk` TypeScript package (`@modelcontextprotocol/sdk/server/mcp.js` and `@modelcontextprotocol/sdk/server/streamableHttp.js`).
   - Implements both stateful sessions (with unique session IDs generated upon JSON-RPC `initialize`) and stateless requests.
   - Implements GET SSE streaming endpoints and DELETE session termination endpoints per the MCP specification.

2. **Registered Tools**:
   - `check_petition`:
     - Input accepts petition answers in the exact shapes used throughout the application: `{ petition, extras? }`, `{ answers: { petition, extras? } }`, or a bare `Petition` object (defined in `src/domain/types.ts`, `src/form/answers.ts`, and `src/form/po0100-values.ts`).
     - Client-side free text redaction: Before any rule processing occurs, all free text fields (incident descriptions, places, other case notes, relationship details, address details, and form notes) are run through the project's existing redactor (`src/redact/client.ts`). Sensitive phone numbers, Social Security numbers, email addresses, street addresses, and names are replaced with `[REDACTED]`.
     - Deterministic rules: Passes the redacted petition to `src/domain/engine.ts` (`review()`). Outputs findings containing `ruleId`, `severity`, plain-language `message`, `title`, formatted `citation`, array of `citations`, `whatYouCanAdd`, `formSection`, and `question`.
     - AI clarity reviewer is never called.
     - Request inputs are never logged or stored to disk or memory database.
     - Tool description plainly states this is legal information and consistency checking, not legal advice.
   - `list_rules`:
     - Retrieves all 66 deterministic petition check rules from `RULE_CATALOG` in `src/domain/catalog.ts`.
     - Returns rule IDs, titles, severities, Indiana legal citations, section mappings, and questions. Supports optional filtering by severity (`likely-denial`, `worth-checking`, `info`).
     - Tool description plainly states this is legal information, not legal advice.
   - `find_resources`:
     - Wraps directory listings from `map-service` GeoJSON point feed (`/api/map/points.geojson`).
     - Communicates over the internal Docker network (`http://po-map:8080`) with a short timeout (default 2.5 seconds).
     - Returns a clear error if `map-service` is unreachable or times out.
     - Supports optional filtering by `county` (e.g. "Monroe" or "Marion"), `category` (`court`, `legal_aid`, `advocacy`, `other`), or free text search `query`.
     - Tool description plainly states this is public directory information, not legal advice.

3. **Security, Rate Limiting, and Guardrails**:
   - **Body size limit**: Capped strictly at 64 KB (65,536 bytes) using Express JSON parser with error handler returning HTTP 413.
   - **Strict CORS**: No wildcard (`*`) is permitted. The server strictly validates `Origin` against `ALLOWED_ORIGIN` (default: `https://po-checker.chadwicklabs.com`). Unauthorized origins receive HTTP 403 Forbidden.
   - **IP rate limiting**: In-memory sliding window rate limiter per client IP (default 60 requests per minute). Peer IP is extracted from the last entry of `X-Forwarded-For` following Traefik proxy conventions.
   - **Input validation**: All payloads and tool parameters are validated using Zod schemas (`src/schemas.ts`).
   - **Zero logging of PII**: The server logs only startup status and high-level HTTP status codes without recording any petition text or IP addresses.
   - **No em-dashes**: Verified that no em-dash character appears anywhere in the codebase, tests, or documentation.

4. **Containerization**:
   - `mcp-service/Dockerfile`: Multi-stage build based on `node:22-alpine` pinned by SHA-256. Runs unit and integration tests and build steps during container build.
   - Container runs as unprivileged non-root user `pomcp` (uid 10003, gid 10003).
   - Read-only root filesystem (`read_only: true`), `cap_drop: [ALL]`, `no-new-privileges: true`, and isolated 64 MB tmpfs at `/tmp`.
   - `mcp-service/compose.yml` for local development on `http://127.0.0.1:8789`.
   - `mcp-service/compose.prod.example.yml` for production behind Traefik.
   - `mcp-service/.env.example` documenting all configuration options.

## How to Run It

### Option A: Local Node.js Development

```bash
cd mcp-service
cp .env.example .env
npm install
npm test
npm run build
npm start
```

The server listens on `http://127.0.0.1:8789`.
Health check:
```bash
curl http://127.0.0.1:8789/health
```

### Option B: Local Docker Development

```bash
cd mcp-service
cp .env.example .env
docker compose up --build
```

### Option C: Production Deployment Behind Traefik

```bash
cd mcp-service
PO_DOMAIN=po-checker.chadwicklabs.com TRAEFIK_NETWORK=web docker compose -f compose.prod.example.yml up -d --build
```

## Traefik Route Configuration

The service requires routing on `po-checker.chadwicklabs.com` for the path prefix `/mcp` only.

In `compose.prod.example.yml`:
- Router rule: `Host("po-checker.chadwicklabs.com") && PathPrefix("/mcp")`
- Router priority: `1000`
- Entrypoints: `websecure`
- TLS certresolver: `letsencrypt`
- Middlewares:
  - Rate limiting (`po-mcp-rl`): average 30 requests/minute, period 1m, burst 20.
  - Body size limit (`po-mcp-body`): `buffering.maxRequestBodyBytes: 65536` (64 KB).
- Target port: container port 8080.
- Network: Joins external Traefik network `web`, which allows internal communication to `po-map:8080`.

## Test Results

All test suites pass cleanly:

1. **Root Test Suite (`npm test`)**:
   - 39 test files passed (680 tests) in 54.37s.
   - Log: `qa-logs/mcp30/root-test.log` (exit code 0).

2. **Root Production Build (`npm run build`)**:
   - `tsc --noEmit && vite build` succeeded in 7.60s without errors.

3. **`mcp-service` Unit Tests (`mcp-service/tests/unit.test.ts`)**:
   - 9 tests passed in 1.15s.
   - Tests `check_petition` with fictional data.
   - Proves redaction runs before rules: Injected phone numbers (`317-555-0199`), Social Security numbers (`000-11-2222`), street addresses (`789 Fictional Boulevard`), and email addresses in free text are redacted to `[REDACTED]` prior to rule evaluation and never appear unredacted in the output.
   - Tests `list_rules` full catalog retrieval and severity filtering.
   - Tests `find_resources` parsing, county filtering, category filtering, and short timeout error handling when `map-service` is unavailable.

4. **`mcp-service` Integration Tests (`mcp-service/tests/integration.test.ts`)**:
   - 7 tests passed in 1.16s.
   - Starts HTTP server on an ephemeral port.
   - Connects an official `@modelcontextprotocol/sdk` Client via `StreamableHTTPClientTransport`.
   - Calls `client.listTools()`, verifying all 3 tools exist and state plainly that they are not legal advice.
   - Calls `list_rules`, `check_petition`, and `find_resources` over HTTP.
   - Verifies 64 KB body size limit rejection (returns HTTP 413).
   - Verifies strict CORS restriction: unauthorized origins receive HTTP 403 with no wildcard header; authorized origin receives matching `Access-Control-Allow-Origin`.
   - Verifies per-IP rate limiting: excess requests receive HTTP 429 with `Retry-After`.

5. **`mcp-service` Build**:
   - Bundled cleanly using esbuild into `dist/server.js` (196.6 KB).
   - Log: `qa-logs/mcp30/mcp-service-build.log` (exit code 0).

6. **Docker Build**:
   - Multi-stage image build completed with non-root user `pomcp` (uid 10003).
   - Verified startup and `/health` response in container.
   - Log: `qa-logs/mcp30/docker-build.log` (exit code 0).

## Open Questions

1. **`map-service` internal network alias**: In production, `compose.prod.example.yml` expects `map-service` to be accessible under container name `po-map` on the shared Docker network. Should `mcp-service` also fall back to bundled seed resources if `map-service` is temporarily offline during container maintenance? The current implementation adheres strictly to returning a clear network error when the live service cannot be reached.
2. **County name aliases**: The `find_resources` county filter currently performs case-insensitive substring matching on county, city, name, and notes. Litigants sometimes search by county seat (e.g. Bloomington instead of Monroe). Should a full county-to-city alias map be added to `find_resources` in a future enhancement?
3. **Session retention TTL**: Streamable HTTP sessions remain in memory until either closed by client (`DELETE /mcp`), transport disconnect, or process restart. A periodic sweep (e.g. 30 minutes of idle inactivity) could be added if long-lived clients accumulate idle sessions.

Final SHA 1ba0430c4cef6b267e1051b18acb4803e6b46462
