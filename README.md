# Court Document Validator

A class prototype for Northeastern University’s AI for Impact course, Team 7. The client context is the Indiana Supreme Court Office of Judicial Administration.

It is a **pre-filing practice check** for a self-represented person who has finished Indiana form **PO-0100**, Petition for an Order for Protection. You can open a finished petition (PDF, JPG, or PNG) or answer the same questions by hand. After that, a deterministic rule engine lists gaps tied to the denial reasons in **PO-0102** and to definitions in the Indiana Protection Order Deskbook and Indiana Code § 34-26-5-9.

It is not legal advice, not a court, and not a filing system. It does not save what you type.

## System design

```mermaid
flowchart TD
  U(["Person with a finished PO-0100"])

  subgraph DEV["Browser: stays on this device"]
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
  end

  subgraph VPS["Hostinger VPS"]
    direction TB
    T["Traefik<br/>HTTPS and routing"]
    NG["po-checker nginx<br/>static site, strict CSP"]
    RV["po-review container<br/>rate limits, 8,000 char cap, regex scrub"]
    CC["Claude Code CLI<br/>Opus 5.5, no tools"]
  end

  API["Anthropic API"]

  U --> UP
  U --> Q
  U --> S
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
  T -->|"all other paths"| NG
  T -->|"/api/review"| RV
  NG -.->|"app code, models, OCR data"| UP
  RV --> CC
  CC --> API
  RV -.->|"clarity suggestions"| RES

  classDef local fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20
  classDef remote fill:#e3f2fd,stroke:#1565c0,color:#0d47a1
  classDef ext fill:#fff3e0,stroke:#ef6c00,color:#e65100
  classDef keep fill:#ffffff,stroke:#2e7d32,stroke-dasharray:4 3,color:#1b5e20
  class UP,Q,S,PDF,OCR,PARSE,CONF,RULES,RES,RED,QE local
  class T,NG,RV,CC remote
  class API ext
  class KEEP keep
  style DEV fill:#f7fbf7,stroke:#2e7d32
  style VPS fill:#f5f9ff,stroke:#1565c0
```

How it works:

- Everything in the green box runs in your browser. The site is static files, and the file you upload is read on your device. It is never uploaded.
- PDFs are read with pdf.js (text layer) and pdf-lib (fillable fields, if any). Photos, and PDFs with no text layer, go through tesseract.js OCR. The OCR worker, engine, and English data are served from this site, and the OCR data is not cached in the browser.
- The parser looks for the PO-0100 (Rev. 07/2026) layout. You check and fix what it read, then the rule engine runs fixed rules and shows plain-language flags with a quote and a citation. No AI is involved in the flags.
- Only one thing leaves the device: the petition narrative, after the on-device Rampart Edge model and extra name and street filters replace personal details with `[REDACTED]`. It is sent to `POST /api/review` on the same site for clarity suggestions. If the redaction model does not load, or there is less than 20 characters of incident text, nothing is sent.
- On the server, Traefik sends `/api/review` to the `po-review` container and every other path to the `po-checker` nginx container. Traefik caps the body at 32 KB and the request rate. `po-review` checks the origin, allows 8,000 characters, 10 calls per IP per hour, and 200 per day, runs one more regex scrub, then calls Claude Code (Opus 5.5) with every tool turned off and a fresh temporary folder that is deleted after each call.
- Nothing is saved: no accounts, no database, no browser storage, and no access log on the review service. Quick Exit clears the tab and opens weather.gov.
- The Content Security Policy only allows this site (`connect-src 'self'`), plus `'wasm-unsafe-eval'` and `worker-src 'self'` for the on-device OCR and redaction models.
- The `po-review` code, Dockerfile, and compose files are in [`review-service/`](review-service/README.md).

## Run locally

Node 22 or newer (`engines` and `.nvmrc`). Node 20 fails part of the test suite.

```bash
npm install
npm test
npm run dev
```

Open http://127.0.0.1:4179

`npm run build` type-checks and writes the static site to `dist/`. `npm run preview` serves that build on the same port.

The rule checks work without a backend. For the AI clarity review, run the review service too: follow [`review-service/README.md`](review-service/README.md) (Docker and your own Claude or Anthropic credential), then `npm run dev`. In dev, Vite forwards `/api/review` to http://127.0.0.1:8787. Without the service, the clarity section says the review is unavailable.

## What you can do in the app

- Check a finished petition. The file stays in the browser (15 MB, 20 pages). The reader follows the July 2026 PO-0100 layout on a typed PDF, a printed-then-scanned PDF, and a flat export. Fillable fields are used when a PDF actually has them. Photos and scans use on-device English OCR, and a PDF that already has a text layer is not sent through OCR. If fewer than five key answers are read, the file is not scored as a listed denial reason. HEIC is rejected. You correct the read-out before the check.
- Walk through the petition sections instead: people, relationship, grounds, incidents, requests, county, and how you know the facts.
- Try the five fictional sample PDFs on the upload page, each filled in on the real PO-0100 form: Dana (stalking with one incident, flagged), Riley (vague story with no date, place, or county), Casey (harassment only, plus a firearm request), Morgan (the complete example), and a scanned copy of Dana's form that is read with OCR. The same four people are also built in as practice petitions you can open without a file.
- Read each flag in plain language, with the Indiana rule, a short quote, and a citation.
- Hide personal details on the results page (on by default). The on-device Rampart Edge model replaces names and other identifiers with `[REDACTED]`. “Make a redacted copy to show an advocate” prints that view. Hotline numbers and public agency names stay visible.
- After the rule check, a redacted narrative is sent to the same site at `POST /api/review` for clarity suggestions. That section is labeled as AI suggestions about clarity, not legal advice. If the call fails, times out, or is capped, the page says the clarity review is unavailable and the rule checks are complete.
- Open definitions in place. They are not pop-ups.
- Use **Quick exit** to leave immediately. It clears the answers and the uploaded file in the tab and opens the National Weather Service.
- Print the results, or use the browser’s “Save as PDF.”
- Read Get help for advocate and court links that appear in the court materials or on the Indiana Judicial Branch site.

The published PO-0100 from in.gov has no AcroForm fields. A file fills at most three incidents. The question path holds eight.

## Tests

```bash
npm test
```

Vitest runs the rule engine, the PDF field mapping, the sample uploads (including a flattened Dana PDF and a Dana scan), redaction, and the clarity-request body. Dana must be flagged for fewer than two stalking incidents. Morgan’s fuller petition must not be flagged as a listed denial reason. Every catalog rule has to fire at least once, and every flag must carry a source quote. A short concrete act is not marked thin. Words that are not a date, such as “several occasions,” count as a missing date.

## Content Security Policy

`nginx.conf` is the production policy. Compared with the earlier `connect-src 'none'` policy, the header is:

- `script-src 'self' 'wasm-unsafe-eval'` so on-device OCR and Rampart can compile WebAssembly
- `worker-src 'self'` for those workers (no blob workers)
- `connect-src 'self'` so the page can fetch same-origin models, traineddata, and `POST /api/review`

No third-party hosts, fonts, or CDNs. The dev server does not send this header. The Docker image does.

## On-device files

- `public/models/rampart-edge/` holds `onnx/model_q4.onnx` and `vocab.txt` (Rampart Edge, CC0). The app sets `modelBaseUrl` to that path and does not fall back to Hugging Face.
- `public/tesseract/` holds the OCR worker, core, and `eng.traineddata.gz`.
- `public/pdf.worker.min.mjs` is the pdf.js legacy worker.
- `public/samples/` holds the practice files: fictional people typed onto the official PO-0100 (Rev. 07/2026), plus a scanned copy of Dana’s. Rebuild them with `python3 scripts/make-official-samples.py` (needs python-docx, Pillow, numpy, LibreOffice, and pdftoppm). `scripts/official/po0100-blank.docx` is the blank official form.

## Docker

The image builds the site, runs the tests, and serves `dist/` with nginx as the non-root `nginx` user on port 8080.

```bash
docker build -t court-document-validator .
docker run --rm -p 8080:8080 court-document-validator
```

Open http://127.0.0.1:8080

## Deploy by copying

A production build is a static folder plus whatever serves `POST /api/review` on the same origin. You can also copy `dist.tar.gz` (the contents of `dist/`) and the `Dockerfile` onto a server.

```bash
npm ci
npm test
npm run build
tar -czf dist.tar.gz -C dist .
```

Serve the files with any static host that can apply the headers in `nginx.conf`, or build the image above. The container listens on **8080**. The clarity route is not inside this static image. Until that route exists, the results page shows that the clarity review is unavailable.

## Sources the rules quote

- PO-0100 (rev. Office of Judicial Administration 07/2026)
- PO-0102 (rev. Indiana Office of Court Services 05/25), denial list on pages 7–8
- PO-0104 (rev. 7/19)
- Indiana Protection Order Deskbook (Office of Court Services), including pages 21, 23, 28, 29, 43, 44, and 66
- Indiana Code § 34-26-5-9(b)

Official forms: https://www.in.gov/courts/iocs/publications/po-forms/

Rampart Edge: https://github.com/nationaldesignstudio/rampart-edge (CC0).

The About page in the app lists limits, including the employment wording in PO-0102 that the deskbook’s statement of the venue statute does not turn into a separate test.
