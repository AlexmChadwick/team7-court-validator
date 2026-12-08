import { afterEach, describe, expect, it, vi } from "vitest";
import { fictionalAnswers } from "../../src/form/fictional-answers";
import { emptyExtras } from "../../src/form/answers";
import { executeCheckPetition } from "../src/tools/check-petition";
import { MAX_FIELD_CHARS, redactAnswers, redactString } from "../src/redact";

// Fictional values only. 555-01xx numbers and example.org addresses are reserved for fiction.
const PHONE = "317-555-0199";
const CANARY = `call ${PHONE} now`;

function mapStrings(value: unknown, fn: (s: string) => string): unknown {
  if (typeof value === "string") return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)]));
  }
  return value;
}

function leaks(text: string): boolean {
  return /555/.test(text) || /example\.org/.test(text) || /123-?45-?6789/.test(text);
}

describe("redaction covers every string, wherever it sits", () => {
  it("redacts every string leaf of petition and extras, including fields nobody listed", async () => {
    const base = fictionalAnswers();
    base.petition.formDetails = {
      courtName: "x",
      signDate: "x",
      signName: "x",
      publicAddressText: "x",
      reliefDetails: { "other-safety": "x" },
    };
    base.petition.readFieldNames = ["x"];
    base.extras.weapons = ["x"];
    base.extras.phones = [{ numberUser: "x", provider: "x", accountHolder: "x" }];
    base.extras.cases = [{ name: "x", number: "x", countyState: "x" }];
    base.extras.protectAnimals = [{ name: "x", ageType: "x", sizeBreed: "x", color: "x" }];
    base.extras.signName = "x";
    base.extras.reliefTopics = ["home"];
    const seeded = mapStrings(base, () => CANARY) as typeof base;
    const out = await redactAnswers(seeded);
    expect(JSON.stringify(out)).not.toContain("555");
  });

  const hostile: Record<string, string> = {
    "ascii dashed phone": "reach me on 317-555-0199",
    "bare ten digit phone": "3175550199",
    "dotted phone": "317.555.0199",
    "plus one phone": "+1 317 555 0199",
    "fullwidth digits": "３１７-５５５-０１９９",
    "arabic-indic digits": "٣١٧-٥٥٥-٠١٩٩",
    "devanagari digits": "३१७-५५५-०१९९",
    "mathematical bold digits": "𝟑𝟏𝟕-𝟓𝟓𝟓-𝟎𝟏𝟗𝟗",
    "zero-width joiners inside": "317​-555‍-0199",
    "soft hyphen inside": "317­555­0199",
    "formatted ssn": "ssn 123-45-6789",
    "unformatted ssn": "ssn 123456789",
    "spaced ssn": "123 45 6789",
    "fullwidth ssn": "１２３-４５-６７８９",
    "plain email": "jane.fiction@example.org",
    "upper email": "JANE.FICTION@EXAMPLE.ORG",
    "fullwidth at sign": "jane.fiction＠example.org",
    "bracket at and dot": "jane.fiction [at] example [dot] org",
    "paren at and dot": "jane.fiction (at) example (dot) org",
  };

  for (const [label, text] of Object.entries(hostile)) {
    it(`redactString: ${label}`, async () => {
      const out = await redactString(text);
      expect(out).toContain("[REDACTED]");
      expect(leaks(out)).toBe(false);
      expect(/\d{7,}/.test(out.replace(/\D/g, "")) && /[0-9]{4}/.test(out)).toBe(false);
    });
  }

  it("redacts hostile values nested in arrays and records through the whole tool", async () => {
    const answers = fictionalAnswers();
    answers.extras = {
      ...emptyExtras(),
      weapons: ["pistol, serial 3175550199"],
      phones: [{ numberUser: "３１７-５５５-０１９９", provider: "x", accountHolder: "jane.fiction＠example.org" }],
      cases: [{ name: "Case with ssn 123456789", number: "1", countyState: "x" }],
    };
    answers.petition.relief = ["other-safety", "surrender-weapons", "phone-number"];
    answers.petition.formDetails = {
      reliefDetails: { "other-safety": "email jane.fiction [at] example [dot] org" },
    };
    const result = await executeCheckPetition(answers);
    expect(leaks(JSON.stringify(result))).toBe(false);
  });

  it("leaves plain narrative alone", async () => {
    expect(await redactString("He threw a lamp at the wall on the 3rd.")).toBe("He threw a lamp at the wall on the 3rd.");
  });
});

describe("redaction fails closed", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    vi.doUnmock("../../src/redact/client");
  });

  it("rejects, without echoing input, when the redactor throws", async () => {
    vi.resetModules();
    vi.doMock("../../src/redact/client", () => ({
      redactText: async (t: string) => {
        if (t.includes("555")) throw new Error(`boom ${t}`);
        return { text: t, mode: "validators" };
      },
    }));
    const { executeCheckPetition: run } = await import("../src/tools/check-petition");
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description = CANARY;
    const err = await run(answers).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(String(err?.message)).not.toContain(PHONE);
    expect(String(err?.stack)).not.toContain(PHONE);
  });
});

describe("no network, no model, no AI reviewer", () => {
  it("check_petition never calls fetch and never uses a Worker", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    expect((globalThis as { Worker?: unknown }).Worker).toBeUndefined();
    await executeCheckPetition(fictionalAnswers());
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("hostile input cannot pin the event loop", () => {
  it("rejects an oversized single field before redaction runs", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description = "a.".repeat(30000);
    const started = Date.now();
    await expect(executeCheckPetition(answers)).rejects.toThrow(/too long/i);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it("rejects too much text in total", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents = Array.from({ length: 8 }, (_, i) => ({
      ...answers.petition.incidents[0],
      id: `inc-${i}`,
      description: "x ".repeat(1400),
    }));
    await expect(executeCheckPetition(answers)).rejects.toThrow(/too much text/i);
  });

  it("rejects a field over the per-field cap", async () => {
    const answers = fictionalAnswers();
    answers.petition.incidents[0].description = "a ".repeat(MAX_FIELD_CHARS / 2 + 1);
    await expect(executeCheckPetition(answers)).rejects.toThrow(/too long/i);
  });

  it("still redacts a spelled-out email after a long run of dots", async () => {
    const out = await redactString(`${"a.".repeat(200)}jane [at] example [dot] org`);
    expect(out).not.toContain("example");
    expect(out).toContain("[REDACTED]");
  });

  it.skipIf(process.env.MCP_SKIP_PERF_TEST === "1")("redacts the worst allowed field in well under a second", async () => {
    const half = MAX_FIELD_CHARS / 2;
    await redactString("warm up 1"); // first call opens the redactor session
    const started = Date.now();
    await redactString("a.".repeat(half));
    await redactString("1 ".repeat(half));
    await redactString("1-".repeat(half));
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("errors never echo input", () => {
  it("a bad enum value is reported by path, not by value", async () => {
    const err = await executeCheckPetition({ petition: { relationship: "SECRET317-555-0199" } }).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).not.toContain("SECRET");
    expect(err?.message).not.toContain("555");
    expect(err?.message).toContain("petition.relationship");
  });

  it("a bad value in a wrapped answers object is not silently read as an empty petition", async () => {
    await expect(executeCheckPetition({ answers: { petition: { relationship: "nope" } } })).rejects.toThrow(
      /answers\.petition\.relationship/,
    );
  });

  it("an unknown key is rejected, and its name is not echoed", async () => {
    const err = await executeCheckPetition({ petition: { janeSecretKey317: "x" } }).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).not.toContain("janeSecretKey317");
  });

  it("a bad key inside reliefDetails is not echoed", async () => {
    const err = await executeCheckPetition({
      petition: { formDetails: { reliefDetails: { "317-555-0199": "x" } } },
    }).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).not.toContain("555");
  });

  it("an internal failure surfaces a fixed message", async () => {
    const answers = fictionalAnswers();
    const err = await executeCheckPetition({ ...answers, petition: { ...answers.petition, incidents: "bad 317-555-0199" } }).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err?.message ?? "").not.toContain("555");
    expect(err?.stack ?? "").not.toContain("555");
  });
});

describe("schema stays in step with the app's types", () => {
  it("accepts every key of the app's empty petition and empty extras", async () => {
    const { emptyPetition } = await import("../../src/domain/petition");
    const { PetitionSchema, FormExtrasSchema } = await import("../src/schemas");
    expect(Object.keys(emptyPetition()).filter((k) => !(k in PetitionSchema.shape))).toEqual([]);
    expect(Object.keys(emptyExtras()).filter((k) => !(k in FormExtrasSchema.shape))).toEqual([]);
    expect(() => PetitionSchema.parse(emptyPetition())).not.toThrow();
    expect(() => FormExtrasSchema.parse(emptyExtras())).not.toThrow();
    expect(FormExtrasSchema.parse({}).reliefTopics).toEqual([]);
    expect(FormExtrasSchema.parse({ reliefTopics: ["home", "phone"] }).reliefTopics).toEqual(["home", "phone"]);
    expect(() => FormExtrasSchema.parse({ reliefTopics: ["invalid"] })).toThrow();
    expect(() => FormExtrasSchema.parse({ reliefTopics: Array(8).fill("home") })).toThrow();
  });
});
