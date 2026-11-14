import { build } from "esbuild";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

mkdirSync("dist", { recursive: true });

async function runBuild() {
  await build({
    entryPoints: ["src/server.ts"],
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    outfile: "dist/server.js",
    packages: "external",
    sourcemap: true,
    logLevel: "info",
  });
}

runBuild().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
