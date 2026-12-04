# Third-party notices

This file lists third-party software, models, and data that this project ships or depends on, with the license
each one declares. It was compiled from each package's `package.json` `license` field (and `LICENSE` file where
noted) as installed from `package-lock.json`, and from the files under `public/`. Each package's own license
text is in its folder under `node_modules/` after `npm ci`. This list is informational. It is not legal advice
and it does not change any of those licenses.

The license for this project's own code has not been chosen yet. See "Project license" in the README.

## Shipped in the browser bundle (`dist/`)

Direct dependencies:

| Package | Version | License |
| --- | --- | --- |
| react, react-dom | 19.3.1 | MIT |
| react-router, react-router-dom | 7.18.4 | MIT |
| leaflet | 1.9.4 | BSD-2-Clause |
| pdfjs-dist (pdf.js) | 6.4.299 | Apache-2.0 |
| pdf-lib | 1.17.1 | MIT |
| tesseract.js | 7.0.0 | Apache-2.0 |
| tesseract.js-core | 7.0.0 | Apache-2.0 |
| onnxruntime-web | 1.30.0 | MIT |
| @nationaldesignstudio/rampart-edge | 2.0.5 | CC0-1.0 (its `LICENSE` is the CC0 1.0 Universal text) |
| class-variance-authority | 0.7.1 | Apache-2.0 |
| clsx | 2.1.1 | MIT |
| tailwind-merge | 3.7.0 | MIT |
| @fontsource-variable/atkinson-hyperlegible-next (the Atkinson Hyperlegible Next font) | 5.3.0 | OFL-1.1 |

Their production dependencies as installed (`npm ls --omit=dev --all`). Some of these are used only when a
library runs under Node, not in the browser, and so may not end up in `dist/`:

| Package | Version | License |
| --- | --- | --- |
| scheduler | 0.28.0 | MIT |
| cookie | 1.1.1 | MIT |
| set-cookie-parser | 2.7.2 | MIT |
| @pdf-lib/standard-fonts | 1.0.0 | MIT |
| @pdf-lib/upng | 1.0.1 | MIT |
| pako | 1.0.11 | (MIT AND Zlib) |
| tslib | 1.14.1 | 0BSD |
| onnxruntime-common | 1.30.0 | MIT |
| flatbuffers | 25.9.23 | Apache-2.0 |
| guid-typescript | 1.0.9 | ISC |
| long | 5.3.2 | Apache-2.0 |
| platform | 1.3.6 | MIT |
| protobufjs | 7.6.6 | BSD-3-Clause |
| @protobufjs/aspromise, base64, eventemitter, fetch, float, path, pool, utf8 | 1.x | BSD-3-Clause |
| @protobufjs/codegen | 2.0.5 | BSD-3-Clause |
| idb-keyval | 6.3.0 | Apache-2.0 |
| wasm-feature-detect | 1.9.0 | Apache-2.0 |
| regenerator-runtime | 0.13.11 | MIT |
| zlibjs | 0.3.1 | MIT |
| bmp-js | 0.1.0 | MIT |
| is-url | 1.2.4 | MIT |
| node-fetch | 2.7.0 | MIT |
| whatwg-url | 5.0.0 | MIT |
| tr46 | 0.0.3 | MIT |
| webidl-conversions | 3.0.1 | BSD-2-Clause |
| opencollective-postinstall | 2.0.3 | MIT |
| @napi-rs/canvas (and its linux-x64 builds) | 1.0.13 | MIT |
| @types/node | 26.6.5 | MIT |
| undici-types | 8.9.0 | MIT |

Build tools whose generated output is part of `dist/`: Tailwind CSS 3.4.19 (MIT; the base styles in the built
CSS) and Vite 6.4.5 (MIT; small runtime helpers such as the module preload code).

## Files under `public/`

- `public/models/rampart-edge/onnx/model_q4.onnx` and `vocab.txt`: byte-for-byte the files in the
  `@nationaldesignstudio/rampart-edge` 2.0.5 package (`model/`), licensed CC0-1.0. Its model card names the
  base model `microsoft/xtremedistil-l6-h256-uncased`.
- `public/tesseract/worker.min.js`: byte-for-byte `tesseract.js` 7.0.0 `dist/worker.min.js` (Apache-2.0).
- `public/tesseract/tesseract-core-simd-lstm.wasm` and `.wasm.js`: from `tesseract.js-core` 7.0.0 (Apache-2.0).
- `public/tesseract/eng.traineddata.gz`: English OCR data for Tesseract. This repository does not record which
  release it was downloaded from, so its exact source and license should be confirmed before redistribution.
- `public/samples/*.pdf`: practice files built by `scripts/make-official-samples.py` from the blank official
  Indiana form in `scripts/official/po0100-blank.docx`, filled with fictional people.

## Map data

Map tiles and map data come from OpenStreetMap through the `po-map` service: © OpenStreetMap contributors,
available under the Open Database License (https://www.openstreetmap.org/copyright).

## Services

- `review-service/` and `map-service/` use only the Python standard library.
- The `review-service` Docker image downloads the Claude Code CLI from Anthropic at build time
  (`review-service/fetch_claude.py`). That program is Anthropic's software under Anthropic's own terms. It is not
  stored in this repository and is not covered by this list.

## Development only (not shipped)

Vitest, Playwright, TypeScript, PostCSS, Autoprefixer, `@vitejs/plugin-react`, and type packages are used to
build and test the project. Their licenses are in their `node_modules/` folders.
