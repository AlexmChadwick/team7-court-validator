import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const ortWasmBuild = fileURLToPath(
  new URL("./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs", import.meta.url),
);

/**
 * Directories the dev server may read: this checkout and the place node_modules really lives.
 * Vite checks real paths, so a worktree reached through a symlink or a symlinked node_modules
 * needs its real path listed. A missing node_modules (before `npm ci`) must not crash the config.
 */
export function devFsAllow(root: string): string[] {
  const dirs = [root];
  for (const dir of [root, join(root, "node_modules")]) {
    try {
      const real = realpathSync(dir);
      if (!dirs.includes(real)) dirs.push(real);
    } catch {
      // Not there yet. Nothing to allow.
    }
  }
  return dirs;
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^onnxruntime-web$/,
        // WASM build only. The JSEP/WebGPU bundle pulls a 28 MB wasm this app does not run.
        replacement: ortWasmBuild,
      },
    ],
  },
  server: {
    host: "0.0.0.0",
    port: 4179,
    strictPort: true,
    // Playwright starts a short-lived server and does not need HMR. Avoid exhausting file watches
    // in constrained test environments while leaving normal development watching unchanged.
    watch: process.env.VITE_E2E === "1" ? null : undefined,
    // Dependencies may be installed through a symlink outside this worktree.
    fs: {
      allow: devFsAllow(fileURLToPath(new URL(".", import.meta.url))),
    },
    // Dev only: send the clarity review and the chat assistant to a local review-service
    // (review-service/README.md), and the resource map to a local map-service (map-service/README.md).
    // `vite preview` and the production build do not use this.
    proxy: {
      "/api/review": { target: process.env.REVIEW_URL ?? "http://127.0.0.1:8787" },
      "/api/chat": { target: process.env.REVIEW_URL ?? "http://127.0.0.1:8787" },
      "/api/read-handwriting": { target: process.env.REVIEW_URL ?? "http://127.0.0.1:8787" },
      "/api/map": { target: process.env.MAP_URL ?? "http://127.0.0.1:8788" },
    },
  },
  // Production preview serves built assets only. Do not inherit the development API proxies:
  // standalone checks must exercise the app's built-in offline fallbacks without local services.
  preview: { host: "0.0.0.0", port: 4179, strictPort: true, proxy: {} },
  // Keep the dev dependency cache in this checkout. node_modules may be a symlink shared by other
  // checkouts, and a dev server there rewriting the same cache forces a reload here.
  cacheDir: fileURLToPath(new URL("./.vite", import.meta.url)),
  optimizeDeps: {
    exclude: ["@nationaldesignstudio/rampart-edge", "onnxruntime-web"],
    // Dependencies reached only from a worker or a lazy import. The startup scan does not follow
    // `?worker&url`, so without these Vite finds them on the first file read, re-bundles, and
    // reloads the page in the middle of the import.
    include: ["pdfjs-dist/legacy/build/pdf.mjs", "pdfjs-dist/legacy/build/pdf.worker.mjs", "pdf-lib", "tesseract.js"],
  },
  worker: { format: "es" },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    // Safari 15 is the oldest Safari we support (macOS 12). esbuild lowers newer syntax such as class
    // static blocks for it. Runtime APIs are covered by src/lib/compat.ts. Workers use the same target.
    target: ["es2020", "safari15", "chrome87", "firefox78", "edge88"],
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/leaflet")) {
            return "leaflet";
          }
          if (id.includes("node_modules/pdf-lib")) {
            return "pdf-lib";
          }
          if (id.includes("node_modules/tesseract.js")) {
            return "tesseract";
          }
        },
      },
    },
  },
});
