# po-mcp: Streamable HTTP MCP Server

Streamable HTTP Model Context Protocol (MCP) server for Petition Checker, served at `https://po-checker.chadwicklabs.com/mcp`. Built using the official `@modelcontextprotocol/sdk` TypeScript package.

This service exposes document consistency checks and public legal resources for a draft Indiana PO-0100 protection order petition. Connecting a client takes a technical setup, so the main audience is legal aid advocates, court staff, and developers helping a self-represented person.

Important disclaimer: This is legal information, not legal advice. It does not tell anyone what to write, and it cannot say what a court will do.

## Connect a client

The public MCP endpoint is `https://po-checker.chadwicklabs.com/mcp`. There is no login. Point the client at that URL only.

### Claude Desktop

Add the remote server in Claude Desktop under Customize > Connectors, then + Add, then Add custom connector, and paste:

```
https://po-checker.chadwicklabs.com/mcp
```

Team and Enterprise users go to Organization settings > Connectors. On Team, only Owners and Primary Owners can add one. On Enterprise, Owners, Primary Owners, and custom roles with Manage access to Libraries can (see https://support.claude.com/en/articles/11175166 and https://support.claude.com/en/articles/11176164).

Do not put this URL in `claude_desktop_config.json` as a `type: http` entry. That file is for local stdio servers started with a command and args.

### ChatGPT

In ChatGPT on the web, open Plugins, select the plus button, then Add custom MCP server, and paste:

```
https://po-checker.chadwicklabs.com/mcp
```

This server has no login, so no credentials are needed. OpenAI's help article (https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) says you do not need to turn on Developer Mode first. Full MCP support is available for ChatGPT Business and Enterprise/Edu. On Business, only admins and owners can create the connection. Free and Plus are not listed by OpenAI for custom MCP servers. The same article says Pro users can connect custom MCP servers with read and fetch permissions.

### Cursor

Add this to `~/.cursor/mcp.json` or the project `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "po-checker": {
      "url": "https://po-checker.chadwicklabs.com/mcp"
    }
  }
}
```

### VS Code

Add this to `.vscode/mcp.json` or your user MCP settings:

```json
{
  "servers": {
    "po-checker": {
      "type": "http",
      "url": "https://po-checker.chadwicklabs.com/mcp"
    }
  }
}
```

## Tools

The exact wording a connected assistant sees is in `src/tools/*.ts` and is covered by `tests/descriptions.test.ts`. Each description says this is legal information, not legal advice, and that the tool does not tell the user what to write. Tools also advertise `readOnlyHint` and `idempotentHint`. `openWorldHint` is false except on `find_resources`, where it is true because that tool calls map-service. All four tools return `structuredContent` that matches an `outputSchema`.

### 1. `check_petition`
- Input: petition answers in the shape the web app's checks use: `{ petition, extras?, detail? }`, `{ answers: { petition, extras? }, detail? }`, or a bare petition with optional `detail`. Unknown keys and bad values are rejected, and the error names the field, never the value. `detail` is `brief` (default) or `full`.
- Processing, in this order: validate with zod, fold look-alike characters (fullwidth and other-script digits, zero-width characters), redact every string with `src/redact` plus two backstops (bare 9+ digit runs, `name [at] host [dot] org`), then run `checkedPetition` and `review` from `src/domain`. The AI clarity reviewer is never called.
- Limits: 3,000 characters per field and 6,000 in total. The shared redactor is slow on very long runs of dots or digits, so longer text is refused before redaction.
- Default output (`detail: "brief"`): a short status line plus at most 3 top issues, each with one plain sentence, a how to fix line, and a rule or form citation with page. Issues are ranked likely-denial, then worth-checking, then info. The text is a short readable summary. `structuredContent` has `status`, `issues`, `count`, `shown`, `more`, `detail`, and `disclaimer`.
- Full output (`detail: "full"`): every finding, including `id`, `ruleId`, `severity`, `title`, `message`, `citation`, `citations`, `whatYouCanAdd`, `question`, and `formSection`. Finding fields other than `citation` match what the web app's `checkAnswers` gives for the same answers once free text is redacted (`tests/parity.test.ts`). The text is JSON of that result, and `structuredContent` also includes `findings`.
- Breaking change in 1.1.0: the default is no longer a JSON dump of every finding. Clients that parsed the text as JSON should pass `detail: "full"` or read `structuredContent`.
- In 1.1.1 and later, `findings[].citation` is `document (location)` only. It no longer appends the quote. The quote is still in `findings[].citations[]`.

### 2. `list_rules`
- Input: optional `severity` filter (`likely-denial`, `worth-checking`, `info`).
- Output: every rule with `ruleId`, `title`, `severity`, `citations`, `indianaRule`, `formSection`, `when`, `question`, plus the one-line legal-information notice.

### 3. `explain_rule`
- Input: `{ ruleId }`, for example `{ "ruleId": "no-ground" }`.
- Output: that rule's title, severity, form section, when it applies, the Indiana instruction, a short citation with page, the full citations, and the one-line legal-information notice. Unknown ids return a fixed error that does not echo the value.

### 4. `find_resources`
- Input: optional `county`, `category` (`court`, `legal_aid`, `advocacy`, `other`), and `query`, each at most 100 characters. They are used for local filtering only and are never sent anywhere.
- Other fields, including `city` and `zip`, return a tool error. To search by city name, pass it as `query`, for example `{"query":"Gary"}`.
- The county filter uses the directory's county field when supplied. Otherwise, it uses the four seed cities with an Indiana address or state, explicit county names in unmapped resource names, and affirmative coverage phrases in notes. Free-text coverage can be incomplete when a resource omits its service area, uses different wording, or mixes coverage and exclusions in a single clause.
- The only outbound network call in the service: a GET to `map-service` (`/api/map/points.geojson`) with a short timeout (default 2.5 s), no redirects, and a 2 MB response cap. Errors say what failed, with no address or URL.

## Resources and prompts

- `po-checker://rules`: compact catalog of every rule and citation.
- `po-checker://rules/{ruleId}`: one rule, same content as `explain_rule`.
- Prompt `review_petition`: a short workflow for an advocate reviewing a draft. Optional `county` argument. It tells the model not to draft petition text and to include the legal-information notice.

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
