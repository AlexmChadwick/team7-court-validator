# po-mcp: Streamable HTTP MCP Server

Streamable HTTP Model Context Protocol (MCP) server for Petition Checker, served at `https://po-checker.chadwicklabs.com/mcp`. Built using the official `@modelcontextprotocol/sdk` TypeScript package.

This service exposes deterministic document consistency checks and public legal resources for self-represented Indiana litigants checking an Indiana PO-0100 protection order petition.

Important disclaimer: This tool provides automated document consistency checks and public directory information. It does not provide legal advice.

## Tools

The exact wording a connected assistant sees is in `src/tools/*.ts` and is covered by `tests/descriptions.test.ts`. Each description says plainly that the tool is not legal advice and is written for someone helping a self-represented person, not for court staff.

### 1. `check_petition`
- Input: petition answers in the shape the web app's checks use: `{ petition, extras? }`, `{ answers: { petition, extras? } }`, or a bare petition. Unknown keys and bad values are rejected, and the error names the field, never the value.
- Processing, in this order: validate with zod, fold look-alike characters (fullwidth and other-script digits, zero-width characters), redact every string with `src/redact` plus two backstops (bare 9+ digit runs, `name [at] host [dot] org`), then run `checkedPetition` and `review` from `src/domain`. The AI clarity reviewer is never called.
- Limits: 3,000 characters per field and 6,000 in total. The shared redactor is slow on very long runs of dots or digits, so longer text is refused before redaction.
- Output: findings with `id`, `ruleId`, `severity`, `title`, `message`, `citation`, `citations`, `whatYouCanAdd`, `question`, `formSection`. These match what the web app's `checkAnswers` gives for the same answers once free text is redacted (`tests/parity.test.ts`).

### 2. `list_rules`
- Input: optional `severity` filter (`likely-denial`, `worth-checking`, `info`).
- Output: every rule with `ruleId`, `title`, `severity`, `citations`, `indianaRule`, `formSection`, `when`, `question`.

### 3. `find_resources`
- Input: optional `county`, `category` (`court`, `legal_aid`, `advocacy`, `other`), and `query`, each at most 100 characters. They are used for local filtering only and are never sent anywhere.
- The only outbound network call in the service: a GET to `map-service` (`/api/map/points.geojson`) with a short timeout (default 2.5 s), no redirects, and a 2 MB response cap. Errors say what failed, with no address or URL.

## Security and Privacy Controls

- No logging or storage: the only line the service logs is the startup line. Request bodies are never logged, and errors carry fixed text or field names only. `tests/boundaries.test.ts` fails if code that writes files, logs, reaches the AI reviewer, or opens another network connection is added.
- Redaction before rules, failing closed: every string anywhere in the answers is redacted. If redaction throws, the request fails and nothing unredacted is returned.
- Host and Origin checks (DNS rebinding): the `Host` header must be one of the origins' hosts, loopback, or `ALLOWED_HOSTS`. An `Origin` header, when sent, must match `ALLOWED_ORIGIN` exactly (comma separated list, no wildcard). A request with no `Origin` is not a cross-site browser request and is allowed.
- Body: 64 KB cap (`413`), `application/json` only, compressed bodies refused, JSON-RPC envelope validated with zod, batches limited to 20 and at most one `tools/call` per POST.
- Rate limit: per client, sliding window, applied before the body is read. The client address comes from Express `trust proxy`: `X-Forwarded-For` is honored only when the connection is from a trusted proxy (default: loopback and private ranges, where Traefik sits), and the right-most untrusted address is the client. Addresses further left are client-supplied and ignored. IPv6 clients share one bucket per /64.
- Sessions: closed after 5 idle minutes (`MCP_SESSION_IDLE_MINUTES`), at most 100 open globally (`MCP_MAX_SESSIONS`) and 3 per client. A fourth session from one client evicts that client's least recently used idle session. A session is recorded only after `initialize` succeeds.
- Container: non-root user `pomcp` (uid 10003), read-only root filesystem, all capabilities dropped, `no-new-privileges`, healthcheck, no secrets in the image or in the compose files.

## Running Locally

### Option A: Using Node.js

```bash
cd mcp-service
cp .env.example .env
npm install
npm test
npm run build
PORT=8789 npm start
```

The server listens on `http://127.0.0.1:8789`. You can verify health via:

```bash
curl http://127.0.0.1:8789/health
```

### Option B: Using Docker Compose

```bash
cd mcp-service
cp .env.example .env
docker compose up --build
```

## Settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | Port the process listens on. The container always uses 8080. |
| `ALLOWED_ORIGIN` | `https://po-checker.chadwicklabs.com` | Allowed browser origins, comma separated, exact match, never a wildcard |
| `ALLOWED_HOSTS` | empty | Extra `Host` names to accept besides the origins' hosts and loopback |
| `MAP_SERVICE_URL` | `http://po-map:8080` | Internal map-service URL |
| `MAP_SERVICE_TIMEOUT_MS` | `2500` | Short timeout for map-service requests |
| `MCP_RATE_LIMIT_PER_MINUTE` | `60` | Maximum requests per minute per client |
| `MCP_MAX_CHECK_PETITION_IN_FLIGHT` | `2` | Most check_petition calls admitted at once |
| `MCP_MAX_SESSIONS` | `100` | Most open sessions at once |
| `MCP_SESSION_IDLE_MINUTES` | `5` | Idle time after which a session is closed |
| `TRUST_PROXY` | loopback and private ranges | Which proxies may set `X-Forwarded-For`: `false`, a hop count, or an Express trust proxy list |

`MCP_RATE_LIMIT_PER_MINUTE`, `MCP_MAX_CHECK_PETITION_IN_FLIGHT`, `MCP_MAX_SESSIONS`,
`MCP_SESSION_IDLE_MINUTES`, and `MAP_SERVICE_TIMEOUT_MS` accept positive safe integers written
with decimal digits and optional surrounding whitespace. Unset or invalid values use the defaults
above. Idle minutes and the map timeout must also fit within 2,147,483,647 milliseconds after
conversion to milliseconds.

A JSON-RPC batch can contain up to 20 messages, including at most one `tools/call` message.

## Production Deployment Behind Traefik

The production stack routes traffic on `po-checker.chadwicklabs.com` with path prefix `/mcp` to this container:

```bash
PO_DOMAIN=po-checker.chadwicklabs.com TRAEFIK_NETWORK=web docker compose -f compose.prod.example.yml up -d --build
```

Traefik router rules:
- Router: `Host(po-checker.chadwicklabs.com) && PathPrefix(/mcp)`
- Rate limit middleware: 30 req/min average, burst 20
- Body limit middleware: 65,536 bytes (64 KB)
- TLS: Entrypoint `websecure`, certresolver `letsencrypt`
