# po-mcp: Streamable HTTP MCP Server

Streamable HTTP Model Context Protocol (MCP) server for Petition Checker, served at `https://po-checker.chadwicklabs.com/mcp`. Built using the official `@modelcontextprotocol/sdk` TypeScript package.

This service exposes deterministic document consistency checks and public legal resources for self-represented Indiana litigants checking an Indiana PO-0100 protection order petition.

Important disclaimer: This tool provides automated document consistency checks and public directory information. It does not provide legal advice.

## Tools

### 1. `check_petition`
- Description: Checks an Indiana PO-0100 protection order petition against deterministic legal consistency and completion rules from the domain catalog. Runs all free text through redaction before evaluating rules. Never logs or stores input. Not legal advice.
- Input: Petition answers (the same answer shape the app's checks use; accepts `{ petition, extras? }`, `{ answers: { petition, extras? } }`, or a bare petition object).
- Processing:
  - Before anything else, all free text is passed through the existing client-side redactor (`src/redact`).
  - Sensitive details such as phone numbers, Social Security numbers, email addresses, and street addresses are replaced with `[REDACTED]`.
  - Never calls the AI clarity reviewer.
  - Never logs or stores the input payload.
- Output: Findings from the deterministic rules in `src/domain` (`severity`, `message`, `citation`, `citations`, `whatYouCanAdd`, `question`, `formSection`).

### 2. `list_rules`
- Description: Lists all available deterministic petition check rules including rule IDs, titles, severities, and Indiana legal citations from the rules catalog. Not legal advice.
- Input: Optional `severity` filter (`likely-denial`, `worth-checking`, `info`).
- Output: Array of rule objects with `ruleId`, `title`, `severity`, `citations`, `indianaRule`, and `formSection`.

### 3. `find_resources`
- Description: Finds Indiana legal resources such as courts, clerks, legal aid offices, and domestic violence advocacy programs, optionally filtered by county or category. Communicates with `map-service` over the internal network. Not legal advice.
- Input: Optional `county` (e.g. "Monroe" or "Marion"), optional `category` (`court`, `legal_aid`, `advocacy`, `other`), optional text `query`.
- Runtime networking: Communicates with `map-service` over the internal Docker network (`http://po-map:8080/api/map/points.geojson`) with a short timeout (default 2.5 seconds). If `map-service` is unreachable or times out, it returns a clear error message.

## Security and Privacy Controls

- No logging or storage: The server logs only startup status and high-level errors. It never logs request bodies, petition contents, or personal information.
- Pre-rule redaction: All user-supplied free text runs through `src/redact` before rules execute.
- Strict CORS: Wildcard (`*`) is prohibited. The server allows only the configured domain (`https://po-checker.chadwicklabs.com`).
- Body size cap: Request bodies are capped at 64 KB (`413 Payload Too Large` if exceeded).
- IP rate limiting: Sliding window rate limiter per client IP (default 60 requests per minute). Real peer IP is extracted from the last entry of `X-Forwarded-For` set by Traefik.
- Non-root container: Runs as unprivileged user `pomcp` (uid 10003) with read-only root filesystem and dropped capabilities.

## Running Locally

### Option A: Using Node.js

```bash
cd mcp-service
cp .env.example .env
npm install
npm test
npm run build
npm start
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
| `PORT` | `8080` | Port inside the container (or local port) |
| `ALLOWED_ORIGIN` | `https://po-checker.chadwicklabs.com` | Allowed browser CORS origin (never wildcard) |
| `MAP_SERVICE_URL` | `http://po-map:8080` | Internal map-service URL |
| `MAP_SERVICE_TIMEOUT_MS` | `2500` | Short timeout for map-service requests |
| `MCP_RATE_LIMIT_PER_MINUTE` | `60` | Maximum requests per minute per IP |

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
