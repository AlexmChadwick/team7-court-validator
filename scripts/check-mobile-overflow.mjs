// Fails if any page scrolls sideways on a phone or tablet viewport.
// Usage: node scripts/check-mobile-overflow.mjs [baseUrl]
//   With no baseUrl, the check starts and waits for its own Vite server on an available port.
// Needs playwright-core and Chromium. Set PLAYWRIGHT_BROWSERS_PATH or CHROME_PATH if needed.
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const suppliedBase = process.argv[2];
let base = suppliedBase?.replace(/\/$/, "") ?? "";
const routes = ["/welcome", "/welcome/safety", "/welcome/start", "/", "/fill/court", "/fill/names", "/fill/relationship", "/fill/incident/inc-1/what", "/fill/safety", "/fill/check", "/fill/download", "/upload", "/results", "/help", "/map", "/words", "/about"];
const sizes = [
  [360, 740],
  [390, 844],
  [768, 1024],
  [844, 390],
];
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return undefined;
  const dir = path.join(os.homedir(), ".cache", "ms-playwright");
  if (!fs.existsSync(dir)) return undefined;
  for (const d of fs.readdirSync(dir).filter((n) => n.startsWith("chromium-"))) {
    const p = path.join(dir, d, "chrome-linux", "chrome");
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function startServer() {
  if (suppliedBase) return null;
  const port = await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (!address || typeof address === "string") return reject(new Error("Could not choose a mobile check port"));
      probe.close(() => resolve(address.port));
    });
  });
  base = `http://127.0.0.1:${port}`;
  const vite = path.resolve("node_modules/vite/bin/vite.js");
  const child = spawn(process.execPath, [vite, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    stdio: ["ignore", "inherit", "inherit"],
  });
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Mobile check server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(base);
      if (response.ok) return child;
    } catch {
      // Vite may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  child.kill();
  throw new Error(`Mobile check server did not become ready at ${base}`);
}

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright-core"));
} catch {
  console.error("playwright-core is not installed. Run: npm i --no-save playwright-core");
  process.exit(2);
}

const server = await startServer();
let browser;
let failures = 0;
try {
  browser = await chromium.launch({ executablePath: findChrome(), args: ["--no-sandbox"] });
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      userAgent: UA,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: "networkidle" });
      const continueButton = page.getByRole("button", { name: "I understand, continue" });
      if (await continueButton.isVisible()) await continueButton.click();
      const chatButton = page.getByRole("button", { name: /ask a question/i });
      const open = route === "/" && await chatButton.isVisible() ? [false, true] : [false];
      for (const chat of open) {
        if (chat) await chatButton.click();
        const res = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const wide = [];
          for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.position === "fixed" || r.width === 0) continue;
            if (el.closest(".leaflet-container")) continue;
            // Content inside an intentional horizontal scroller (e.g. a wide table) is fine.
            let clipped = false;
            for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
              if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) { clipped = true; break; }
            }
            if (clipped) continue;
            if (r.right > vw + 1) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} right=${Math.round(r.right)}`);
          }
          return { vw, sw: document.documentElement.scrollWidth, wide: wide.slice(0, 5) };
        });
        if (res.sw > res.vw + 1 || res.wide.length) {
          failures++;
          console.error(`FAIL ${w}x${h} ${route}${chat ? " (chat open)" : ""}: scrollWidth ${res.sw} > ${res.vw}`, res.wide);
        } else {
          console.log(`ok   ${w}x${h} ${route}${chat ? " (chat open)" : ""}`);
        }
      }
    }
    await ctx.close();
  }
} finally {
  await browser?.close();
  server?.kill();
}
if (failures) {
  console.error(`${failures} overflow failure(s)`);
  process.exit(1);
}
