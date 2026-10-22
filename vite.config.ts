import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const ortWasmBuild = fileURLToPath(
  new URL("./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs", import.meta.url),
);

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
  server: { host: "0.0.0.0", port: 4179, strictPort: true },
  preview: { host: "0.0.0.0", port: 4179, strictPort: true },
  optimizeDeps: {
    exclude: ["@nationaldesignstudio/rampart-edge", "onnxruntime-web"],
  },
  worker: { format: "es" },
  build: { sourcemap: false },
});
