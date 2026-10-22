import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { createValidatorGate } from "@nationaldesignstudio/rampart-edge";
import { applyRedactions } from "@nationaldesignstudio/rampart-edge/redactor";
import { describe, expect, it } from "vitest";
import { danaPetition } from "../domain/samples";
import { PUBLIC_ALLOWLIST, PUBLIC_PHRASES } from "./allowlist";
import { maskKnownNames, petitionNarrative, scrubLeftovers } from "./narrative";
import { shieldPhrases } from "./shield";

const MODEL_DIR = join(process.cwd(), "public/models/rampart-edge");

function serveModel(): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const relative = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    const file = join(MODEL_DIR, relative);
    if (!file.startsWith(MODEL_DIR)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = readFileSync(file);
      const type = extname(file) === ".json" ? "application/json" : "application/octet-stream";
      response.writeHead(200, { "content-type": type });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        reject(new Error("no port"));
        return;
      }
      resolve({
        url: `http://127.0.0.1:${address.port}/`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}

describe("on-device redaction", () => {
  it("hides a first name inside the practice label", () => {
    expect(maskKnownNames("Dana's practice petition", ["Dana Morales", "Alex Quinn"])).toBe(
      "[REDACTED]'s practice petition",
    );
    expect(maskKnownNames("Hotline 1-800-332-7385", ["Dana Morales"])).toContain("1-800-332-7385");
  });

  it("hides third-party names, street names, and a broken redaction fragment", () => {
    const scrubbed = scrubLeftovers(
      "Ari Example met Bo Placeholder on Notreal Avenue near Example Street. ([REDACTED], Marion County",
    );
    expect(scrubbed).not.toContain("Ari Example");
    expect(scrubbed).not.toContain("Bo Placeholder");
    expect(scrubbed).not.toContain("Notreal Avenue");
    expect(scrubbed).not.toContain("Example Street");
    expect(scrubbed).not.toContain("([REDACTED],");
    expect(scrubbed).toContain("Marion County");
  });

  it("keeps the statewide hotline and redacts another phone", async () => {
    const gate = createValidatorGate(undefined, PUBLIC_ALLOWLIST);
    const text = "Call me at (317) 234-5678 or the hotline at 1-800-332-7385 about Dana Morales.";
    const { shielded, restore } = shieldPhrases(text, PUBLIC_PHRASES);
    const decision = await gate.check(shielded);
    const spans = decision.spans ?? decision.validators.hard;
    const redacted = restore(applyRedactions(shielded, spans));
    expect(redacted).toContain("1-800-332-7385");
    expect(redacted).not.toContain("317-234-5678");
    expect(redacted).toContain("[REDACTED]");
  });

  it("replaces Dana and Alex in the practice narrative", async () => {
    const hosted = await serveModel();
    try {
      const { createGate } = await import("@nationaldesignstudio/rampart-edge");
      const gate = await createGate({
        modelBaseUrl: hosted.url,
        allowlist: PUBLIC_ALLOWLIST,
      });
      const text = `${petitionNarrative(danaPetition)}\nCall me at (317) 234-5678. Hotline 1-800-332-7385.`;
      const { shielded, restore } = shieldPhrases(text, PUBLIC_PHRASES);
      const decision = await gate.check(shielded);
      const redacted = restore(applyRedactions(shielded, decision.spans ?? []));
      expect(redacted).not.toContain("Dana Morales");
      expect(redacted).not.toContain("Alex Quinn");
      expect(redacted).not.toContain("317-234-5678");
      expect(redacted).toContain("1-800-332-7385");
      expect(redacted).toContain("[REDACTED]");
    } finally {
      await hosted.close();
    }
  }, 90000);
});
