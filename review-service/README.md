# review-service (po-review)

The small backend behind `POST /api/review`. It takes the redacted petition narrative from the browser and returns up to six writing-clarity suggestions from Claude (Opus 5.5) through the Claude Code CLI in headless mode, with every tool turned off. It is Python standard library only, has no database, and logs only counts and status codes, never request or response text.

The rule checks in the app do not need this service. Without it, the app still works and the clarity section says the review is unavailable.

## Files

- `server.py`: the API (rate limits, origin check, 8,000 character cap, server-side regex scrub, prompt, output checks).
- `Dockerfile`: builds the image. It downloads the Claude Code CLI at a pinned version (`CLAUDE_VERSION`, default 2.1.307) and checks its SHA-256 with `fetch_claude.py`.
- `compose.yml`: local development. Listens on http://127.0.0.1:8787 and reads the credential from `.env`.
- `compose.prod.example.yml`: the production shape, behind Traefik with the credential mounted from a file. The domain, credential path, and Traefik network are variables, so nothing server-specific is in the repo.
- `.env.example`: every setting, with blank credential fields.

## Privacy

- The browser redacts first. The on-device Rampart Edge model and extra name and street filters replace personal details with `[REDACTED]` before anything is sent.
- The service redacts again. `server.py` runs its own regex scrub (emails, phone numbers, SSNs, case numbers, street addresses, ZIP+4 codes, long numbers) before the text reaches the model.
- Each call runs in a fresh temporary folder that is deleted right after.
- With a subscription login or a normal API key, Anthropic's standard data retention applies. Zero data retention needs an API key under a ZDR agreement.

## Run it locally

### 1. Prerequisites

- Docker Desktop (or Docker Engine with the Compose plugin).
- Node 22 for the frontend (see the main README).

### 2. Get your own credential

Use your own credential. Do not share or reuse anyone else's token. Pick one:

- **Claude subscription (Pro or Max):** install Claude Code (https://docs.claude.com/en/docs/claude-code/setup), run `claude setup-token`, and copy the token it prints.
- **Anthropic API key:** create one at https://console.anthropic.com/ (API usage is billed to that account).

### 3. Configure

```bash
cd review-service
cp .env.example .env
```

Open `.env` and paste your credential:

- Subscription token: leave `REVIEW_PROVIDER=claude_code_oauth` and set `CLAUDE_CODE_OAUTH_TOKEN=`.
- API key: set `REVIEW_PROVIDER=anthropic_api_key` and `ANTHROPIC_API_KEY=` (uncomment both lines and blank out the other option).

`.env` is in `.gitignore`. Never commit it.

### 4. Start the service

```bash
docker compose up --build
```

The first build downloads the Claude Code CLI (about 290 MB). When you see a `start` log line, it is ready.

### 5. Run the frontend

In another terminal, from the repo root:

```bash
npm install
npm run dev
```

Open http://127.0.0.1:4179 and check a sample petition. In dev, Vite forwards `/api/review` to http://127.0.0.1:8787 (the `server.proxy` setting in `vite.config.ts`). To point it somewhere else, start Vite with `REVIEW_URL=http://host:port npm run dev`. The production build and `npm run preview` do not use this proxy.

If you open the dev server from another address (for example your LAN IP), add that origin to `ALLOWED_ORIGIN` in `.env`, or the service answers 403 `bad_origin`.

### 6. Test with curl

```bash
# Health: "configured": true means a credential was found
curl -s http://127.0.0.1:8787/api/review/health

# A review (takes up to about a minute)
curl -s -X POST http://127.0.0.1:8787/api/review \
  -H 'Content-Type: application/json' \
  -d '{"text":"A while ago he threatened me at [ADDRESS] and I was scared. He did it again recently."}'
```

A success looks like `{"status": "ok", "model": "claude-opus-5-5", "suggestions": [...], "disclaimer": "..."}`.

Other answers you may see:

| Code | Body `reason` | Meaning |
| --- | --- | --- |
| 400 | `missing_text` / `too_short` | No `text`, or under 20 characters |
| 403 | `bad_origin` | Browser origin not in `ALLOWED_ORIGIN` |
| 413 | `too_large` | Over 8,000 characters or 32 KB |
| 415 | `content_type_must_be_json` | Missing `Content-Type: application/json` |
| 429 | `rate_limited` | Over `PER_IP_PER_HOUR` |
| 503 | `not_configured` | No credential in `.env` |
| 503 | `daily_cap` / `busy` / `timeout` / `error` | Cap reached, too many at once, slow model, or a bad model answer |

Stop it with `docker compose down`.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `REVIEW_PROVIDER` | `claude_code_oauth` | `claude_code_oauth` (subscription token) or `anthropic_api_key` |
| `CLAUDE_CODE_OAUTH_TOKEN` / `ANTHROPIC_API_KEY` | none | The credential, read from the environment if no credential file is mounted |
| `CRED_FILE` | `/run/po-review/credential` | A one-line credential file. Production mounts this read-only instead of using env vars |
| `REVIEW_MODEL` | `claude-opus-5-5` | Model name passed to Claude Code |
| `PER_IP_PER_HOUR` | `10` | Calls per IP per hour |
| `DAILY_CAP` | `200` | Calls per day (resets at midnight Eastern) |
| `CONCURRENCY` | `2` | Model calls at once |
| `TIMEOUT_S` | `90` | Seconds before a model call is stopped |
| `ALLOWED_ORIGIN` | `http://127.0.0.1:4179,http://localhost:4179` | Comma-separated browser origins allowed to POST. Requests with no Origin header, like curl, are allowed |
| `PORT` | `8080` | Port inside the container |
| `REVIEW_PORT` | `8787` | Port on your computer (compose.yml only) |

## Production

`compose.prod.example.yml` matches how the live site runs: the container sits on the same Docker network as Traefik, Traefik routes `Host(<your domain>) && PathPrefix(/api/review)` to it and adds its own rate limit and a 32 KB body cap, and the credential is a file owned by uid 10001 with mode 600, mounted read-only. Set `PO_DOMAIN`, `CRED_PATH`, and `TRAEFIK_NETWORK` when you run it. To turn the review off, run `docker compose -f compose.prod.example.yml down`. The app falls back to rules only.
