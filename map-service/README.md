# map-service (po-map)

The backend for the **Resource map** page (`/map`). Python standard library only, no third-party packages, no API keys. It does three things:

1. Serves the public list of places as GeoJSON.
2. Takes suggestions from anyone and holds them for review.
3. Serves OpenStreetMap tiles through a small cache, so visitors' browsers never contact OpenStreetMap.

It stores no IP addresses and writes no access log. It logs a startup line and nothing about requests.

## Files

- `server.py`: the API, the tile cache, and the admin command line.
- `seed.json`: the starter places. Each one is a real Indiana court, legal aid office, or advocacy group, with the official pages it was checked against (`verified_from`, a list) and the date it was last confirmed (`verified_at`). If a later recheck could not load the official page, `recheck` says why, and the page tells visitors to call before they go. Confidential shelter addresses are left out on purpose. To add a starter place, add an object with the same fields, then check it against the organization's own page.
- `Dockerfile`, `.dockerignore`: the image (`python:3.13-slim`, non-root uid 10002).
- `compose.yml`: local development on http://127.0.0.1:8788.
- `compose.prod.example.yml`: the production shape behind Traefik.
- `.env.example`: local settings.
- `tests/test_map.py`: unit tests (`python3 -m unittest discover -s tests`).

## Public API

| Route | What it does |
| --- | --- |
| `GET /api/map/points.geojson` | Seed places plus approved suggestions, as a GeoJSON `FeatureCollection`. Open data, CORS `*`, cached for 2 minutes. Each feature has `name`, `category`, `city`, `address`, `website`, `phone`, `notes`, and `source` (`verified` or `community`). Starter places also have `checked_at` (date) and `recheck` (`true` if the last recheck could not load the official page). |
| `POST /api/map/submit` | Suggest a place (JSON). Answers `202` and holds it as pending. |
| `GET /api/map/tiles/{z}/{x}/{y}.png` | Map tile, Indiana area only, zoom 5 to 16. |
| `GET /api/map/health` | `{"status": "ok", ...}` for checks. |

A suggestion is `{"name", "category", "city", "address", "website", "phone", "notes", "lat", "lng", "not_a_residence": true, "company_url": ""}`.

Rules, all enforced on the server:

- `category` is `court`, `legal_aid`, `advocacy`, or `other`.
- `name` 3 to 100 characters, `city` 2 to 60, `address` 5 to 140 with a street number, `notes` up to 240.
- `website` (optional) must be a plain `https://` address. `phone` (optional) is digits and `+()-.` only.
- `lat` and `lng` must be inside Indiana. There is no geocoder: people click the map or type the numbers.
- `not_a_residence` must be `true`. Text that looks like a private home or a confidential shelter ("my house", "apartment", "safe house") is rejected. Emails, links, `<`, `>`, and control characters are rejected in text fields.
- `company_url` is a honeypot. People never see it. If it has anything in it, the service answers `202` and stores nothing.
- Per IP: 3 suggestions an hour and 8 a day. At most 200 can wait for review. A name and city that is already listed or pending gets `409`. The request body is capped at 4 KB, and the browser origin must match `ALLOWED_ORIGIN`.

Nothing a visitor sends appears on the map until an organizer approves it.

## Approve, reject, or delete

Suggestions land in a SQLite file (`/data/map.sqlite3`). An organizer works through them in one of two ways.

### A. On the server (no network, no token needed)

You need shell access to the machine running the container.

```bash
docker exec po-map python3 /app/server.py admin list           # pending suggestions, with ids
docker exec po-map python3 /app/server.py admin approve ID     # show it on the map
docker exec po-map python3 /app/server.py admin reject ID      # keep the record, never show it
docker exec po-map python3 /app/server.py admin delete ID      # remove it entirely
```

Read each entry before approving. Check that the address is the organization's own published address, that it is not a home or a hidden shelter, and that the website (if any) belongs to the organization.

### B. Over HTTPS with the admin token

The token is a long random string. In production it lives only in a file on the server (`ADMIN_TOKEN_PATH`, mode 600, mounted read-only into the container). It is never in the repo, the image, the page, or a log. Locally, it is `ADMIN_TOKEN` in your `.env`.

```bash
TOKEN="$(cat /path/to/admin_token)"          # production: read it on the server

# list pending
curl -s -H "Authorization: Bearer $TOKEN" https://YOUR-SITE/api/map/admin/pending

# approve, reject, or delete one
curl -s -X POST https://YOUR-SITE/api/map/admin/review \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id": "ID", "action": "approve"}'      # or "reject" or "delete"
```

The token is compared in constant time. After 10 wrong tries from one address in an hour, that address gets `429`. If no token is configured, the admin routes answer `503` and nothing can be approved over HTTP.

To rotate the token, write a new random line to the token file and restart the container.

## Tiles and the OpenStreetMap policy

OpenStreetMap's [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) asks for a valid referrer or User-Agent, caching, and light use. The site sends `Referrer-Policy: no-referrer` (a safety feature), so the browser could not identify the site. The proxy solves that:

- It fetches each tile from `tile.openstreetmap.org` once, sends an identifying `User-Agent` (`TILE_UA`), and keeps the tile for 7 days.
- It only serves tiles that touch the Indiana area, at zoom 5 to 16.
- It makes at most 90 upstream requests a minute and 2 at a time. The cache is capped (`TILE_CACHE_MB`, default 300). Visitors are limited to 400 tile requests a minute each.
- The page shows the required attribution: "© OpenStreetMap contributors" with a link to the copyright page.

If this site ever gets heavy traffic, switch `TILE_UPSTREAM` to a commercial or self-hosted tile source.

## Run it locally

```bash
cd map-service
cp .env.example .env        # set ADMIN_TOKEN= to a long random string
docker compose up --build   # http://127.0.0.1:8788
```

In another terminal, from the repo root, run `npm run dev`. Vite forwards `/api/map` to http://127.0.0.1:8788 (set `MAP_URL=http://host:port` to change it). Open http://127.0.0.1:4179/map.

Without Docker: `ADMIN_TOKEN=test DATA_DIR=/tmp/po-map PORT=8788 python3 server.py` (make the folder first). With plain Python you can run the admin command line the same way: `ADMIN_TOKEN=test DATA_DIR=/tmp/po-map python3 server.py admin list`.

Try it:

```bash
curl -s http://127.0.0.1:8788/api/map/points.geojson | head -c 300
curl -s -X POST http://127.0.0.1:8788/api/map/submit -H 'Content-Type: application/json' \
  -d '{"name":"Test Advocacy Center","category":"advocacy","city":"Gary","address":"100 Broadway","lat":41.59,"lng":-87.34,"not_a_residence":true}'
curl -s -H "Authorization: Bearer $ADMIN_TOKEN" http://127.0.0.1:8788/api/map/admin/pending
```

Delete your test entries when you are done: `docker compose down -v` also removes the data volume.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `PORT` | `8080` | Port inside the container |
| `DATA_DIR` | `/data` | SQLite file and tile cache |
| `ADMIN_TOKEN_FILE` | `/run/po-map/admin_token` | One-line token file (production) |
| `ADMIN_TOKEN` | none | Token from the environment (local development only) |
| `ALLOWED_ORIGIN` | `http://127.0.0.1:4179,http://localhost:4179` | Comma-separated browser origins allowed to POST |
| `SEED_FILE` | `seed.json` next to `server.py` | Starter places |
| `TILE_UPSTREAM` | `https://tile.openstreetmap.org` | Where tiles come from |
| `TILE_UA` | project string | User-Agent sent to the tile server. Put a way to contact the site owner in it |
| `TILE_CACHE_MB` | `300` | Tile cache size cap |
| `SUBMIT_PER_IP_PER_HOUR` / `SUBMIT_PER_IP_PER_DAY` | `3` / `8` | Suggestion limits per IP |
| `MAX_PENDING` | `200` | Suggestions that can wait for review |

## Production

`compose.prod.example.yml` matches the live site: the container joins the Traefik network, `Host(<domain>) && PathPrefix(/api/map)` routes to it with a 30 per minute rate limit and a 4 KB body cap (tiles have their own router at 300 per minute), the data folder is owned by uid 10002, and the admin token file is mounted read-only. Set `PO_DOMAIN`, `MAP_DATA_PATH`, `ADMIN_TOKEN_PATH`, and `TRAEFIK_NETWORK`. To turn the map's backend off, run `docker compose -f compose.prod.example.yml down`. The page then shows the bundled starter list and says suggestions are unavailable.
