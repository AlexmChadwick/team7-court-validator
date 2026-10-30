// The pdf.js worker, bundled by Vite so it gets the same build target and the polyfills in
// src/lib/compat.ts. Older Safari (15.x to 17.3) needs both, or opening any PDF fails.
// The polyfill import must stay first.
import "../lib/compat";
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
