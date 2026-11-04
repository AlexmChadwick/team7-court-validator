import { PUBLIC_ALLOWLIST, PUBLIC_PHRASES } from "./allowlist";
import { shieldPhrases } from "./shield";
import { scrubPersonalDetails } from "./personal-details";

export const MODEL_BASE_URL = "/models/rampart-edge/";

export type RedactionMode = "model" | "validators";

interface Span {
  start: number;
  end: number;
}

interface CheckResult {
  spans?: readonly Span[];
  validators?: { hard: readonly Span[] };
}

interface Session {
  mode: RedactionMode;
  check: (text: string) => Promise<CheckResult>;
  apply: (text: string, spans: readonly Span[]) => string;
  release: () => void;
}

function spansOf(decision: CheckResult): readonly Span[] {
  if (decision.spans) return decision.spans;
  return decision.validators?.hard ?? [];
}

let sessionPromise: Promise<Session> | null = null;

export function releaseRedactor(): void {
  const pending = sessionPromise;
  sessionPromise = null;
  void pending?.then((session) => session.release()).catch(() => undefined);
}

async function openSession(): Promise<Session> {
  const [{ createValidatorGate, createWorkerGate }, { applyRedactions }] = await Promise.all([
    import("@nationaldesignstudio/rampart-edge"),
    import("@nationaldesignstudio/rampart-edge/redactor"),
  ]);
  const apply = (text: string, spans: readonly { start: number; end: number }[]) =>
    applyRedactions(text, spans);
  try {
    const worker = new Worker(new URL("./gate-worker.ts", import.meta.url), { type: "module" });
    const gate = await createWorkerGate(worker, {
      modelBaseUrl: MODEL_BASE_URL,
      allowlist: PUBLIC_ALLOWLIST,
    });
    return {
      mode: "model",
      check: (text) => gate.check(text),
      apply,
      release: () => gate.terminate(),
    };
  } catch {
    const gate = createValidatorGate(undefined, PUBLIC_ALLOWLIST);
    return {
      mode: "validators",
      check: (text) => gate.check(text),
      apply,
      release: () => undefined,
    };
  }
}

function session(): Promise<Session> {
  sessionPromise ??= openSession();
  return sessionPromise;
}

export async function redactText(text: string): Promise<{ text: string; mode: RedactionMode }> {
  const current = await session();
  const { shielded, restore } = shieldPhrases(text, PUBLIC_PHRASES);
  const validated = scrubPersonalDetails(shielded);
  const decision = await current.check(validated);
  const redacted = scrubPersonalDetails(current.apply(validated, spansOf(decision)));
  return { text: restore(redacted), mode: current.mode };
}

export async function redactMany(texts: string[]): Promise<{ texts: string[]; mode: RedactionMode }> {
  const results: string[] = [];
  let mode: RedactionMode = "validators";
  for (const text of texts) {
    const result = await redactText(text);
    results.push(result.text);
    mode = result.mode;
  }
  return { texts: results, mode };
}
