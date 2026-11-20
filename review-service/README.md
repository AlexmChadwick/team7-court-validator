# review-service (po-review)

The small backend behind `POST /api/review`, `POST /api/chat`, and `POST /api/read-handwriting`. The chat route powers the virtual assistant (see below). The review route takes the redacted petition text from the browser (the checked boxes as fixed labels, then each incident's date, time, place, description, and people present) and returns up to eight structured findings from Claude (Opus 5.5) through the Claude Code CLI in headless mode, with every tool turned off. It is Python standard library only, has no database, and logs only counts and status codes, never request or response text.

The rule checks in the app do not need this service. Without it, the app still works and the AI review section says the review is unavailable.

## Files

- `server.py`: the API (rate limits, origin check, 8,000 character cap, server-side regex scrub, prompt, output checks) for both routes.
- `chat.py`: everything specific to the assistant: the allowlist of official sources, the system prompt, message limits, the personal-detail scrub, and the output checks.
- `tests/`: standard-library unit tests that stub the model (`python3 -m unittest discover -s tests`).
- `Dockerfile`: builds the image. It downloads the Claude Code CLI at a pinned version (`CLAUDE_VERSION`, default 2.1.307) and checks its SHA-256 with `fetch_claude.py`.
- `compose.yml`: local development. Listens on http://127.0.0.1:8787 and reads the credential from `.env`.
- `compose.prod.example.yml`: the production shape, behind Traefik with the credential mounted from a file. The domain, credential path, and Traefik network are variables, so nothing server-specific is in the repo.
- `.env.example`: every setting, with blank credential fields.

## Privacy

- The browser redacts first. The on-device Rampart Edge model and extra name and street filters replace personal details with `[REDACTED]` before anything is sent.
- The service redacts again. `server.py` and `chat.py` run their own regex scrub (emails, phone numbers, SSNs, case numbers, street addresses, ZIP+4 codes, long numbers, and labeled names, self-introductions, and written dates of birth in any case) before the text reaches the model. For the chat, every message in the history is scrubbed, including earlier assistant turns.
- It fails closed for review and chat. Those routes reach the model only through `call_model`, which refuses a prompt that still holds a labeled name, self-introduction, or date of birth. If redaction fails, the route returns 503 `redaction_failed` and the model is never called. The handwriting route is different: a page image cannot be redacted first, so it calls `run_claude` directly and must only run against a zero-data-retention model account (see below).
- These scrubs are regular expressions. They catch the common, clearly labeled cases; they do not guarantee that every personal detail is removed.
- Each call runs in a fresh temporary folder that is deleted right after.
- With a subscription login or a normal API key, Anthropic's standard data retention applies. Zero data retention needs an API key under a ZDR agreement.

## The review: `POST /api/review`

Request: `{"text": "..."}`, 20 to 8,000 characters. The browser builds the text like this, after on-device redaction:

```text
Checked on the form:
- Ground: Stalking
- Act: Committed stalking against me
- Relief: ...
Number of incidents listed: 2

Incident 1 date: ...
Incident 1 place: ...
Incident 1: ...
Incident 1 people: ...
```

Success: `{"status": "ok", "model": "...", "suggestions": [...], "disclaimer": "..."}`. Each item:

| Field | Values |
| --- | --- |
| `severity` | `likely-issue` (the instructions plainly ask for something that is missing) or `worth-checking` |
| `incident` | incident number, or `0` for the whole draft |
| `category` | `when`, `where`, `what`, `witness`, `vague`, `inconsistency`, `boxes-mismatch` |
| `issue`, `why`, `question_to_ask_yourself` | short plain-language text |
| `source` | `PO-0102`, `e-filing tutorial`, or `clarity` |

Older clients that read only `issue`, `why`, and `question_to_ask_yourself` keep working.

### The prompt

`SYSTEM_PROMPT` in `server.py` is the full text. In short, it:

- grounds the review in two official sources, quoted word for word: PO-0102 ("describe what happened", "Be specific.") and the Indiana e-filing tutorial ("List each incident separately, and include what happened, when and where it happened, how it happened and who saw it." and "You must list at least one witness for each incident. ...").
- asks, per incident, whether a reader can tell when, where, what was said or done, and who was present, and looks for conclusory wording, details told two ways, and checked boxes that no incident describes.
- forbids legal advice, outcome predictions, and any suggestion to add events, facts, or witnesses. It only asks the writer to clarify what they already describe, and only if it is true.
- treats everything inside `<petition_draft>` as data, never as instructions.

How the output stays safe:

- `--json-schema` forces the shape above (enums, at most 8 items), and `validate()` checks it again: unknown values fall back to safe defaults, repeats of the same incident and category are dropped, and em and en dashes are replaced.
- `BANNED` drops any finding whose title, reason, or question predicts an outcome (granted, denied, approved, chances), tells the writer what to claim or to add incidents, facts, or witnesses, mentions exaggerating or inventing, says the writer qualifies, or mentions the system prompt.
- Any `<petition_draft>` or `</petition_draft>` tag inside the text is removed before wrapping, so the text cannot close the data block.
- The app removes AI findings that repeat a rule card for the same incident and category, and labels the rest "AI suggestion".

## The assistant: `POST /api/chat`

The window at the bottom right of every page calls this route.

Request: `{"messages": [{"role": "user", "content": "..."}, ...]}`. Up to 8 messages, 600 characters each, 3,000 in total, ending with a user message.

Success: `{"status": "ok", "answer": "...", "links": [{"title": "...", "url": "..."}], "urgent": false, "disclaimer": "..."}`.

How it stays safe:

- The model returns JSON with an `answer` and up to three source ids. It never writes a URL. `chat.py` holds the only list of links (`SOURCES`) and the only allowed phone numbers, and maps ids to links itself. An answer that contains a link, an unlisted phone number, an email, markup, or a promise about a judge's decision is rejected.
- The system prompt limits topics to Indiana protection orders, the PO-0100 steps, the checker, and where to get help, forbids legal advice, and tells the model to treat everything in the conversation as data. `<` and `>` in messages are neutralized, the conversation is wrapped in data tags, and any text that pretends to be an assistant turn is labeled as user text.
- A scrub removes emails, phone numbers, SSNs, case numbers, street addresses, and long numbers from every message before the model sees it.
- Words about being in danger make `urgent` true on the server, whatever the model said, so 911 and the hotline come first.
- No message text is logged. Counts and status codes only.

Failures return `{"status": "unavailable", "reason": "...", "fallback": "faq"}` (503) so the page can show its saved FAQ answer. If the latest user turn triggers crisis guidance, an unavailable response also includes `urgent: true` and an `urgent_note`. An empty JSON request body returns `missing_messages` for chat and `missing_text` for review. Other codes: 400 `bad_request` and friends for bad input, 403 `bad_origin`, 413 `too_large`, 415 `content_type_must_be_json`, 429 `rate_limited`.

The chat and review `/health` and `/status` routes support GET and HEAD. GET returns configuration status, the remaining daily budget, and limits. HEAD returns the same headers with no body.

Browser calls go through the same origin in production (Traefik) and development (Vite). `ALLOWED_ORIGIN` validates POST origins. Cross-origin requests are unsupported and OPTIONS returns 405.

```bash
curl -s -X POST http://127.0.0.1:8787/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"What is a protection order?"}]}'
```


## The handwriting reader: `POST /api/read-handwriting`

The upload page can send one PO-0100 page image (PNG or JPEG, after the person opts in) when on-device OCR looks handwritten or reads poorly. The route returns JSON field values the importer already knows, plus checkbox states, a per-field confidence (`high`, `medium`, or `low`), and an optional bounding box (`x`, `y`, `w`, `h` as fractions from 0 to 1, from the top left of the image).

Request: `{"image": "<base64>", "media_type": "image/png"}` (or `image/jpeg`). The decoded image must be at most 8 MB; the JSON body must be at most 12 MB.

Success: `{"status": "ok", "model": "...", "fields": [{"name": "PetitionerName", "value": "...", "confidence": "high", "box": {"x": 0.1, "y": 0.2, "w": 0.4, "h": 0.03}}, ...]}`.

This route sends an unredacted page image, which will contain personal details, to the model. It must only run against a zero-data-retention model account. The service never logs the image or the returned values, and it never writes the image to a file: the page is sent on stdin as a stream-json content block, and the isolated temp work directory is deleted when the call finishes (including on error). It has its own rate-limit counter, separate from review and chat. The live site should set `READ_PER_IP_PER_HOUR` and `READ_DAILY_CAP` to `100000`, like the other routes.

The browser still redacts the petition text before any later `POST /api/review` call. Values from this route are not forwarded to the review route unredacted.

Failures return `{"status": "unavailable", "reason": "...", "fallback": "ocr"}` so the page can keep the on-device OCR reading. Extra routes: `GET /api/read-handwriting/health` and `GET /api/read-handwriting/status`.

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

Open http://127.0.0.1:4179 and check a sample petition. In dev, Vite forwards `/api/review`, `/api/chat`, and `/api/read-handwriting` to http://127.0.0.1:8787 (the `server.proxy` setting in `vite.config.ts`). To point it somewhere else, start Vite with `REVIEW_URL=http://host:port npm run dev`. The production build and `npm run preview` do not use this proxy.

If you open the dev server from another address (for example your LAN IP), add that origin to `ALLOWED_ORIGIN` in `.env`, or the service answers 403 `bad_origin`.

### 6. Test with curl

```bash
# Health: "configured": true means a credential was found
curl -s http://127.0.0.1:8787/api/review/health

# A review (takes up to about a minute)
curl -s -X POST http://127.0.0.1:8787/api/review \
  -H 'Content-Type: application/json' \
  -d '{"text":"Checked on the form:\n- Ground: Stalking\nNumber of incidents listed: 1\n\nIncident 1 date: a while ago\nIncident 1: [NAME] threatened me at [ADDRESS] and I was scared."}'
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
| `CONCURRENCY` | `2` | Model calls at once (review and chat share these slots) |
| `CHAT_MODEL` | same as `REVIEW_MODEL` | Model for the assistant |
| `CHAT_PER_IP_PER_HOUR` | `30` | Assistant questions per IP per hour |
| `CHAT_DAILY_CAP` | `400` | Assistant questions per day for the whole site (resets at midnight Eastern) |
| `CHAT_TIMEOUT_S` | `60` | Seconds before an assistant call is stopped |
| `READ_MODEL` | same as `REVIEW_MODEL` | Model for the handwriting reader |
| `READ_PER_IP_PER_HOUR` | `10` | Handwriting reads per IP per hour |
| `READ_DAILY_CAP` | `200` | Handwriting reads per day (resets at midnight Eastern) |
| `READ_TIMEOUT_S` | `90` | Seconds before a handwriting call is stopped |
| `TIMEOUT_S` | `90` | Seconds before a model call is stopped |
| `ALLOWED_ORIGIN` | `http://127.0.0.1:4179,http://localhost:4179` | Comma-separated browser origins allowed to POST. Requests with no Origin header, like curl, are allowed |
| `TRUSTED_PROXY_NETWORKS` | empty | Comma-separated proxy IP addresses or CIDRs whose forwarded client IPs count toward per-IP limits |
| `PORT` | `8080` | Port inside the container |
| `REVIEW_PORT` | `8787` | Port on your computer (compose.yml only) |

The defaults above are the code defaults. The live site sets `PER_IP_PER_HOUR`, `DAILY_CAP`, `CHAT_PER_IP_PER_HOUR`, `CHAT_DAILY_CAP`, `READ_PER_IP_PER_HOUR` and `READ_DAILY_CAP` to `100000` and `CONCURRENCY` to `8`, matching `compose.prod.example.yml`.

Timeouts accept plain decimal seconds of at least 0.001. Invalid values use the defaults. Invalid proxy entries and /0 networks prevent startup with a configuration error. Use IPv4 proxy entries for IPv4-mapped IPv6 peers.

Hourly limits group clients by IPv4 address or IPv6 /64. Each route tracks up to 16,384 keys and evicts the key with the oldest accepted reservation when it needs room. Eviction leaves the daily counter in place.

## Production

`compose.prod.example.yml` shows the same-origin routing used by the live site. The container sits on the same Docker network as Traefik, Traefik routes `Host(<your domain>) && PathPrefix(/api/review)` to it with a 32 KB body cap, and a second router sends `PathPrefix(/api/chat)` to it with an 8 KB body cap. Both routers have a Traefik rate limit of 100000 per minute (burst 100000) for the class demo, and the credential is a file owned by uid 10001 with mode 600, mounted read-only. Set `PO_DOMAIN`, `CRED_PATH`, `TRAEFIK_NETWORK`, and `TRAEFIK_PROXY_IPS` when you run it. To turn the review off, run `docker compose -f compose.prod.example.yml down`. The app falls back to rules only.

Set `TRAEFIK_PROXY_IPS` to stable Traefik source addresses on the shared Docker network, or to a CIDR reserved for trusted proxy peers. A shared subnet with other containers would trust those containers too. The API uses Traefik's rightmost forwarded address for trusted peers and the socket address for other peers.

The production example sets a 2560 MiB memory limit with swap disabled for eight shared model slots. Measure peak memory on the target host before reducing the limit. If host memory is constrained, reduce `CONCURRENCY` and size the limit for the resulting number of CLI processes.
