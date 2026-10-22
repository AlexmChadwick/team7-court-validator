# Court Document Validator

A class prototype for Northeastern University’s AI for Impact course, Team 7. The client context is the Indiana Supreme Court Office of Judicial Administration.

It is a **pre-filing practice check** for a self-represented person who has finished Indiana form **PO-0100**, Petition for an Order for Protection. After the questions are done, a deterministic rule engine lists gaps tied to the denial reasons in **PO-0102** and to definitions in the Indiana Protection Order Deskbook and Indiana Code § 34-26-5-9.

It is not legal advice, not a court, and not a filing system. It does not call an AI API. It does not save what you type.

## Run locally

```bash
npm install
npm test
npm run dev
```

Open http://127.0.0.1:4179

`npm run build` type-checks and writes the static site to `dist/`. `npm run preview` serves that build on the same port.

## What you can do in the app

- Walk through the petition sections: people, relationship, grounds, incidents, requests, county, and how you know the facts.
- Open four made-up practice petitions. Dana’s story is one stalking incident and is flagged.
- Read each flag in plain language, with the Indiana rule, a short quote, and a citation.
- Open definitions in place. They are not pop-ups.
- Use **Quick exit** to leave immediately. It clears the answers in the tab and opens the National Weather Service.
- Print the results, or use the browser’s “Save as PDF.”
- Read Get help for advocate and court links that appear in the court materials or on the Indiana Judicial Branch site.

Answers stay in memory. There is no `localStorage`, no cookies, and no analytics. Do not type a real address, Social Security number, date of birth, or a real person’s name.

## Tests

```bash
npm test
```

Vitest runs the rule engine against a synthetic evaluation set. Dana must be flagged for fewer than two stalking incidents. Morgan’s fuller petition must not be flagged as a listed denial reason. Every catalog rule has to fire at least once, and every flag must carry a source quote.

## Docker

The image builds the site, runs the tests, and serves `dist/` with nginx as the non-root `nginx` user on port 8080. Security headers include a Content-Security-Policy that allows only same-origin scripts and styles. There are no third-party scripts or fonts.

```bash
docker build -t court-document-validator .
docker run --rm -p 8080:8080 court-document-validator
```

Open http://127.0.0.1:8080

## Deploy by copying

A production build is a static folder. You can also copy `dist.tar.gz` (the contents of `dist/`) and the `Dockerfile` onto a server.

```bash
npm ci
npm test
npm run build
tar -czf dist.tar.gz -C dist .
```

Serve the files with any static host that can apply the headers in `nginx.conf`, or build the image above. The container listens on **8080**.

## Sources the rules quote

- PO-0100 (rev. Office of Judicial Administration 07/2026)
- PO-0102 (rev. Indiana Office of Court Services 05/25), denial list on pages 7–8
- PO-0104 (rev. 7/19)
- Indiana Protection Order Deskbook (Office of Court Services), including pages 21, 23, 28, 29, 43, 44, and 66
- Indiana Code § 34-26-5-9(b)

Official forms: https://www.in.gov/courts/iocs/publications/po-forms/

The About page in the app lists limits, including the employment wording in PO-0102 that the deskbook’s statement of the venue statute does not turn into a separate test.
