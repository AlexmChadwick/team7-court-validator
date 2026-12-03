# Petition Checker

Built by Northeastern University’s AI for Impact Team 7 for the Indiana Supreme Court Office of Judicial Administration.

Check or fill out your Indiana petition for an order for protection. Petition Checker looks over form **PO-0100** before the court sees it and lists missing or unclear answers, or walks you through filling it out step by step at `/check`, then gives you the official PO-0100 filled in, made in the browser with pdf-lib. You can also upload a finished petition (PDF, JPG, or PNG) to check it. The official blank form has no fillable fields, so the app adds its own on top of the printed blanks; see `docs/po0100-field-map.md`. A deterministic rule engine lists gaps tied to the denial reasons in **PO-0102** and to definitions in the Indiana Protection Order Deskbook and Indiana Code § 34-26-5-9.

It is meant for real use: the form takes your real details and makes the actual PO-0100 you can file. It is not an official court site. It is not legal advice, not a court, and not a filing system. It does not save what you type.

Two more parts sit beside the checker: a **virtual assistant** and a **public resource map**. The assistant is a chat window. It is hidden unless the build sets `VITE_HIDE_CHAT=false`. When it is on, it sits at the bottom right, answers general questions in plain language, and points to official sources. The map is at `/map`, where anyone can suggest a court, legal aid office, or advocacy group, and a person approves it before it appears.

For user testing sessions, `/test` (footer link `For testers`) is a short card with the site address, the upload-or-answer choice, a reminder not to use real names, and eight things to try.

## System design

```mermaid
flowchart TD
  U(["Visitor"])

  subgraph DEV["Browser"]
    direction TB
    UP["Upload PDF, JPG, or PNG<br/>up to 15 MB, 20 pages"]
    Q["Or answer the questions by hand"]
    S["Built-in fictional samples"]
    PDF["pdf.js text layer<br/>pdf-lib fillable fields"]
    OCR["tesseract.js OCR<br/>photos and scans"]
    PARSE["PO-0100 recognizer and parser"]
    CONF["Confirm step<br/>you fix the read-out"]
    RULES["Rule engine<br/>fixed rules with citations"]
    RES["Results<br/>plain-language flags"]
    RED["Rampart Edge redaction<br/>on-device ONNX model"]
    QE["Quick Exit<br/>clears the tab, opens weather.gov"]
    KEEP["Never leaves the device:<br/>the file, unredacted text, flags"]
    CW["Chat widget<br/>typed questions only<br/>FAQ fallback if offline"]
    MP["Map page<br/>Leaflet, bundled"]
  end

  subgraph VPS["Hostinger VPS"]
    direction TB
    T["Traefik<br/>HTTPS, routing, rate limits, body caps"]
    NG["po-checker nginx<br/>static site, strict CSP"]
    RV["po-review container<br/>/api/review and /api/chat<br/>caps, regex scrub, output checks"]
    CC["Claude Code CLI<br/>no tools"]
    MS["po-map container<br/>points, submissions, tile cache"]
    DB[("SQLite on a volume<br/>pending and approved places")]
    TOK["Admin token file<br/>server only"]
    ADM["Organizer<br/>approve, reject, delete"]
  end

  API["Anthropic API"]
  OSM["OpenStreetMap tile servers"]

  U --> UP
  U --> Q
  U --> S
  U --> CW
  U --> MP
  UP -->|"PDF"| PDF
  UP -->|"photo"| OCR
  PDF -->|"no text layer"| OCR
  PDF --> PARSE
  OCR --> PARSE
  PARSE --> CONF
  Q --> CONF
  S --> CONF
  CONF --> RULES
  RULES --> RES
  RES -->|"narrative only"| RED
  RED -->|"POST /api/review<br/>redacted text only"| T
  CW -->|"POST /api/chat<br/>last 8 messages"| T
  MP -->|"GET points.geojson, tiles<br/>POST /api/map/submit"| T
  T -->|"all other paths"| NG
  T -->|"/api/review, /api/chat"| RV
  T -->|"/api/map"| MS
  NG -.->|"app code, models, OCR data"| UP
  RV --> CC
  CC --> API
  RV -.->|"suggestions, answers"| RES
  RV -.->|"answers"| CW
  MS --> DB
  MS -->|"tile cache misses only<br/>site User-Agent, no visitor IP"| OSM
  ADM -->|"Bearer token over HTTPS<br/>or docker exec CLI"| MS
  TOK -.-> MS

  classDef local fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20
  classDef remote fill:#e3f2fd,stroke:#1565c0,color:#0d47a1
  classDef ext fill:#fff3e0,stroke:#ef6c00,color:#e65100
  classDef keep fill:#ffffff,stroke:#2e7d32,stroke-dasharray:4 3,color:#1b5e20
  class UP,Q,S,PDF,OCR,PARSE,CONF,RULES,RES,RED,QE,CW,MP local
  class T,NG,RV,CC,MS,DB,TOK,ADM remote
  class API,OSM ext
  class KEEP keep
  style DEV fill:#f7fbf7,stroke:#2e7d32
  style VPS fill:#f5f9ff,stroke:#1565c0
```

How it works:

- Everything in the green box runs in your browser. The site is static files, and the file you upload is read on your device. It is never uploaded.
- PDFs are read with pdf.js (text layer) and pdf-lib (fillable fields, if any). Photos, and PDFs with no text layer, go through tesseract.js OCR. The OCR worker, engine, and English data are served from this site, and the OCR data is not cached in the browser.
- The parser looks for the PO-0100 (Rev. 07/2026) layout. You check and fix what it read, then the rule engine runs fixed rules and shows plain-language flags with a quote and a citation. No AI is involved in the flags.
- The file never leaves the device. Two kinds of text can: answers sent automatically to `POST /api/review` on the same site for clarity suggestions, and questions typed into the chat window (below). The review runs automatically, and only a redacted copy of the answers is sent to the AI service Anthropic. The answers are sent only after the on-device Rampart Edge model and extra name and street filters replace personal details with `[REDACTED]`. If the redaction model does not load, or there is less than 20 characters of incident text, nothing is sent.
- On the server, Traefik sends `/api/review` to the `po-review` container and every other path to the `po-checker` nginx container. Traefik caps the body at 32 KB and the request rate. `po-review` checks the origin, allows 8,000 characters and 100,000 calls per IP per hour and 100,000 a day for the whole site (the limits were raised for the class demo), runs one more regex scrub (including labeled names, self-introductions, and written dates of birth in any case), refuses the request if that scrub fails or leaves one of those behind, then calls Claude Code (Opus 5.5) with every tool turned off and a fresh temporary folder that is deleted after each call.
- This site saves nothing: no accounts, no database, no browser storage, and no access log on the review service. Text that is sent to Claude is processed by Anthropic, and with the current subscription login Anthropic's standard data retention applies; zero data retention needs an API key under a ZDR agreement (see [`review-service/README.md`](review-service/README.md)).
- Redaction is pattern-based plus a small on-device model. It catches common names, addresses, phone numbers, case numbers, and labeled dates of birth, but it cannot promise that every personal detail is found. Names typed without a label, nicknames, or unusual spellings can get through, so the app and the chat both ask people not to type identifying details.
- Quick Exit drops the answers in the tab and any cached AI review, points the current history entry at `/`, clears the page, and replaces it with weather.gov. In-app links replace history instead of adding to it, so Back after Quick Exit goes to the site before this one.
- The Content Security Policy only allows this site (`connect-src 'self'`), plus `'wasm-unsafe-eval'` and `worker-src 'self'` for the on-device OCR and redaction models.
- The `po-review` code, Dockerfile, and compose files are in [`review-service/`](review-service/README.md).

**Virtual assistant (`/api/chat`)**

The chat is off by default. Set `VITE_HIDE_CHAT=false` when you start Vite or build the site to show it. When the variable is unset, the page does not render the chat button or panel and does not call `/api/chat`. The AI review of a petition (`POST /api/review`) stays on either way. The Playwright suite sets `VITE_HIDE_CHAT=false` so it can open the assistant. `src/chat/flag.test.tsx` covers both flag states.

- When the chat is on, the window is on every page. The question you type is sent to the same `po-review` service, which asks Claude with every tool turned off. Before you send, the page blocks text that looks like a name, address, phone number, case number, labeled name ("Respondent: ..."), self-introduction ("I am called ..."), or date of birth, and says so. The page and then the server each redact every message in the history again before the model sees it, and the server refuses the request (the window falls back to saved answers) if its redaction fails. The window always shows a notice that messages go to an AI service.
- The model never writes a web address or a phone number. It picks from a fixed list of verified official sources (Indiana Courts forms, the self-service legal center, the National Domestic Violence Hotline, this site's own pages), and the server turns those picks into links. A reply is rejected if it contains a link, a phone number that is not on the list, or a promise about what a judge will do. It does not give legal advice and says so when asked for it.
- It answers only about Indiana protection orders, the PO-0100 steps, this checker, and where to get help. Other topics get a polite redirect. Text in a question that tries to change its rules is treated as part of the question, not as an instruction.
- Limits: 8 messages, 600 characters each, 3,000 total, 100,000 questions per IP per hour, 100,000 a day for the whole site, and a Traefik rate limit and 8 KB body cap. Message text is never logged and never stored.
- If the service is down, out of budget, or has no credential, the window still answers common questions from a saved FAQ in the page (`src/chat/faq.ts`) and says it is a saved answer. If someone writes that they are in danger, the answer starts with 911 and the hotline, with or without the AI.
- Esc: on a phone (and short landscape screens) the chat opens as a full-screen modal sheet, and Esc closes the chat only; it does not trigger Quick Exit while the sheet is open, and the sheet has its own Quick exit button. Everywhere else, including with the floating chat box open on a desktop, Esc is Quick Exit.

**Resource map (`/map`)**

- The map is Leaflet (bundled, no CDN) over OpenStreetMap. The page asks this site for tiles at `/api/map/tiles/{z}/{x}/{y}.png`. The `po-map` container fetches each tile from OpenStreetMap once, with an identifying User-Agent, keeps it for 7 days, limits itself to Indiana and zoom 5 to 16, and caps its own upstream requests. Visitors' browsers never contact OpenStreetMap, which keeps `connect-src 'self'` and `img-src 'self' data:` unchanged and follows the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- The map starts with a short list of verified courts, legal aid offices, and advocacy groups (`map-service/seed.json`), each with the official page it was checked against. Confidential shelter addresses are left off on purpose.
- Anyone can suggest a place. A suggestion is checked on the page and again on the server, then held as pending. It cannot appear until an organizer approves it. Only organizations and public places are allowed: the form requires a confirmation, rejects home-like wording, emails, and links in text, accepts only an `https://` website and a point inside Indiana, and has a hidden honeypot field. Limits: 3 suggestions per IP per hour, 8 per day, 200 pending at once, 4 KB per request. The service stores no IP addresses and keeps no access log.
- Public data: `GET /api/map/points.geojson` returns the seeds plus approved places as open GeoJSON.
- Moderation is by an admin token that exists only as a file on the server. See [`map-service/README.md`](map-service/README.md).

## Run locally

Node 22 or newer (`engines` and `.nvmrc`). The Vitest suite also passed on Node 20.19.2 (621 tests, the same count as Node 22.23.4). `engines` still asks for Node 22. Scanned-PDF tests need `pdftoppm` from `poppler-utils`.

```bash
npm install
npm test
npm run dev
```

Open http://127.0.0.1:4179

`npm run build` type-checks and writes the static site to `dist/`. `npm run preview` serves that build on the same port.

The rule checks work without a backend. The other three features each need a small service:

| Feature | Service | Dev port | Vite forwards | Guide |
| --- | --- | --- | --- | --- |
| AI clarity review | review-service | 8787 | `/api/review` | [`review-service/README.md`](review-service/README.md) |
| Virtual assistant | review-service (same one) | 8787 | `/api/chat` | [`review-service/README.md`](review-service/README.md) |
| Resource map | map-service | 8788 | `/api/map` | [`map-service/README.md`](map-service/README.md) |

Without a service, the page says that feature is unavailable and everything else keeps working. The assistant falls back to its saved FAQ, and the map shows the bundled seed list but cannot take suggestions.

### Run everything with Docker Compose

You need Docker and your own Claude or Anthropic credential for the review and the assistant (the map needs no credential).

```bash
# 1. review service and assistant (port 8787). Put your own credential in .env first.
cd review-service && cp .env.example .env     # edit .env
docker compose up --build -d && cd ..

# 2. map service (port 8788). Pick any local admin token.
cd map-service && cp .env.example .env        # set ADMIN_TOKEN= to a long random string
docker compose up --build -d && cd ..

# 3. the site, with the dev proxy
npm install
npm run dev                                   # http://127.0.0.1:4179
```

The dev proxy is `server.proxy` in `vite.config.ts`: `/api/review` and `/api/chat` go to `REVIEW_URL` (default `http://127.0.0.1:8787`) and `/api/map` goes to `MAP_URL` (default `http://127.0.0.1:8788`). Change them like this: `REVIEW_URL=http://host:8787 MAP_URL=http://host:8788 npm run dev`. The production build and `npm run preview` do not use the proxy. If you open the dev site from another address, add that origin to `ALLOWED_ORIGIN` in each service's `.env`.

Quick checks once the services are up:

```bash
curl -s http://127.0.0.1:8787/api/chat/health          # "configured": true when a credential is found
curl -s http://127.0.0.1:8788/api/map/health
curl -s http://127.0.0.1:8788/api/map/points.geojson | head -c 300
```

To approve a place you suggested while testing, see "Approve, reject, or delete" in [`map-service/README.md`](map-service/README.md). The map's tile cache needs internet access from the map container.

## What you can do in the app

- Check a finished petition. The file stays in the browser (15 MB, 20 pages). The reader follows the July 2026 PO-0100 layout on a typed PDF, a printed-then-scanned PDF, and a flat export. Fillable fields are used when a PDF actually has them. Photos and scans use on-device English OCR, and a PDF that already has a text layer is not sent through OCR. If fewer than five key answers are read, the file is not scored as a listed denial reason. HEIC is rejected. You can correct the read-out after seeing the check.
- Fill out the 14 guided steps with your real details and download a filled PO-0100. The PDF is created on this device.
- Open a fictional example from About. The sample PDFs in the repository are test fixtures.
- Read each flag in plain language, with the Indiana rule, a short quote, and a citation.
- Hide personal details on the results page (on by default). The on-device Rampart Edge model replaces names and other identifiers with `[REDACTED]`. “Make a redacted copy to show an advocate” prints that view. Hotline numbers and public agency names stay visible.
- After the rule check, a redacted narrative is sent to the same site at `POST /api/review` for clarity suggestions. That section is labeled as AI suggestions about clarity, not legal advice. If the call fails, times out, or is capped, the page says the clarity review is unavailable and the rule checks are complete.
- Open definitions in place. They are not pop-ups.
- Use **Quick exit** to leave immediately. It clears the answers and the uploaded file in the tab and opens the National Weather Service.
- Print the results, or use the browser’s “Save as PDF.”
- Ask the assistant a general question when `VITE_HIDE_CHAT=false` (bottom right on every page): what a protection order is, how the PO-0100 steps go, what the checker does and does not do, where the official forms and free legal help are. Starter questions are one tap. It tells you not to type personal details. With the default build the chat is hidden.
- Open the **Resource map** to find Indiana courts, legal aid, and advocacy groups, filter by type, and suggest a place that is missing. Suggestions are reviewed before they show.
- Read Get help for advocate and court links that appear in the court materials or on the Indiana Judicial Branch site.

The published PO-0100 from in.gov has no AcroForm fields. A file fills at most three incidents. The question path holds eight.

## Tests

```bash
npm test                                                  # frontend, Vitest (passed on Node 22.23.4 and Node 20.19.2)
npm run test:e2e                                          # Playwright, Chromium and WebKit
npm run test:e2e:prod                                     # production build served by vite preview, Chromium (port 4173 unless E2E_PORT is set)
(cd review-service && python3 -m unittest discover -s tests)   # review and chat service
(cd map-service && python3 -m unittest discover -s tests)      # map service
```

Install the local E2E browsers once with `npx playwright install chromium webkit`. The E2E suite
starts Vite itself and intercepts every `/api` request, so it never contacts the review, chat, or
map services.

Mobile layout check: `npm run check:mobile` builds the site, starts its own preview server on a free port, and opens every page at 360, 390, 768 and landscape-phone sizes with a touch browser, failing if any page scrolls sideways. It needs `playwright-core` and a Chromium (`npm i --no-save playwright-core`, then `npx playwright install chromium`, or set `CHROME_PATH`). To check a deployed copy without rebuilding, run the script directly with a URL: `node scripts/check-mobile-overflow.mjs https://example.org`.

The Python tests use only the standard library. They stub the model, so they need no credential and no network.

Vitest runs the rule engine, the PDF field mapping, the sample uploads (including a flattened Dana PDF and a Dana scan), redaction, and the clarity-request body. Dana must be flagged for fewer than two stalking incidents. Morgan’s fuller petition must not be flagged as a listed denial reason. Every catalog rule has to fire at least once, and every flag must carry a source quote. The assistant tests cover the saved FAQ, crisis wording, personal-detail blocking, link safety, and the fallback when the service fails. The map tests cover the GeoJSON reader, the form checks, and the fallback list. A short concrete act is not marked thin. Words that are not a date, such as “several occasions,” count as a missing date.

## Content Security Policy

`nginx.conf` is the production policy. Compared with the earlier `connect-src 'none'` policy, the header is:

- `script-src 'self' 'wasm-unsafe-eval'` so on-device OCR and Rampart can compile WebAssembly
- `worker-src 'self'` for those workers (no blob workers)
- `connect-src 'self'` so the page can fetch same-origin models, traineddata, `POST /api/review`, `POST /api/chat`, and the `/api/map` routes

No third-party hosts, fonts, or CDNs. Map tiles come through this site, not from OpenStreetMap directly. The map and the chat window use no inline `style` attributes in the HTML, so `style-src 'self'` stays as it is. The dev server does not send this header. The Docker image does.

## On-device files

- `public/models/rampart-edge/` holds `onnx/model_q4.onnx` and `vocab.txt` (Rampart Edge, CC0). The app sets `modelBaseUrl` to that path and does not fall back to Hugging Face.
- `public/tesseract/` holds the OCR worker, core, and `eng.traineddata.gz`.
- The pdf.js worker is built from `src/import/pdf-worker.ts` (the pdf.js legacy worker plus `src/lib/compat.ts`) and served from `/assets/`.
- `public/samples/` holds the two fictional tester files linked from `/test`: `sample-petition-casey.pdf` (a filled PO-0100 for Casey Nguyen) and `wrong-document-garden-flyer.pdf` (a one-page flyer that is not a petition). The official-form samples used in tests, including Dana's typed and scanned copies, are under `e2e/fixtures/samples/` and `test/fixtures/`. Rebuild those official-form samples with `python3 scripts/make-official-samples.py` (needs python-docx, Pillow, numpy, LibreOffice, and pdftoppm). `scripts/official/po0100-blank.docx` is the blank official form.

## Browser support

- Reading and checking a typed or fillable PDF works in Safari 15.0 and later (macOS 12), and in current Chrome, Edge, and Firefox. The build targets Safari 15, and `src/lib/compat.ts` adds the newer functions pdf.js 6 needs, in the page and in the pdf.js worker, only when the browser lacks them.
- Why: pdf.js reads a page's text with `for await` over a `ReadableStream`, which Safari only supports from Safari 27, so every older Safari failed with "It may be damaged". Safari 15 also lacks `Promise.withResolvers`, `structuredClone`, `.at()`, and `Object.hasOwn`.
- OCR of photos and scanned PDFs, and the plain-language review with on-device redaction, need Safari 16.4 or later (WebAssembly SIMD and `'wasm-unsafe-eval'`). On older Safari they say so, and the rule checks still work. The CSP was not loosened for this.
- If a file cannot be read, the real error is written to the browser console only. It is not sent anywhere.

## Docker

The image builds the site, runs the tests, and serves `dist/` with nginx as the non-root `nginx` user on port 8080.

```bash
docker build -t court-document-validator .
docker run --rm -p 8080:8080 court-document-validator
```

Open http://127.0.0.1:8080

## Deploy by copying

A production build is a static folder plus whatever serves `/api/review`, `/api/chat`, and `/api/map` on the same origin. You can also copy `dist.tar.gz` (the contents of `dist/`) and the `Dockerfile` onto a server.

```bash
npm ci
npm test
npm run build
tar -czf dist.tar.gz -C dist .
```

Serve the files with any static host that can apply the headers in `nginx.conf`, or build the image above. The container listens on **8080**. The `/api/review`, `/api/chat`, and `/api/map` routes are not inside this static image. Without them, the clarity section and the assistant say they are unavailable (the assistant falls back to its saved answers) and the map shows its bundled list. Production compose examples for the two services are in `review-service/compose.prod.example.yml` and `map-service/compose.prod.example.yml`.

## Sources the rules quote

- PO-0100 (rev. Office of Judicial Administration 07/2026)
- PO-0102 (rev. Indiana Office of Court Services 05/25), denial list on pages 7 and 8
- PO-0104 (rev. 7/19)
- Indiana Protection Order Deskbook (Office of Court Services), including pages 21, 23, 28, 29, 30, 43, 44, and 66
- How to Use the Protection Order E-Filing Service Provider (tutorial linked from https://www.in.gov/courts/help/efiling/protection-orders/)
- Oct 9, 2026 InnovateUS session with Allen County Magistrates Taylor Beaty and Brian Cook (session transcript)
- Indiana Code § 34-26-5-9(b)

Official forms: https://www.in.gov/courts/iocs/publications/po-forms/

Map data: © OpenStreetMap contributors (https://www.openstreetmap.org/copyright), map library Leaflet (BSD-2-Clause). Each place on the starter map lists the official page it was checked against in `map-service/seed.json`.

Rampart Edge: https://github.com/nationaldesignstudio/rampart-edge (CC0).

## More documentation

- [docs/EVALUATION.md](docs/EVALUATION.md): evaluation set results, rule coverage, samples (generated)
- [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md)
- [docs/DECISIONS.md](docs/DECISIONS.md)
- [docs/HANDOFF.md](docs/HANDOFF.md) and [docs/DEPLOY.md](docs/DEPLOY.md)
- [docs/SCALING.md](docs/SCALING.md)

## Third-party notices

See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the licenses of the libraries, models, OCR files, and map data this project uses.

## Project license

Closed source. Not licensed for reuse.

The About page in the app lists limits, including the employment wording in PO-0102 that the deskbook’s statement of the venue statute does not turn into a separate test.
