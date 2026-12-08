import { beforeEach, describe, expect, it, vi } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { maskKnownNames } from "../redact/narrative";
import { requestClarityReview, reviewStateCache } from "../clarity/review";
import { redactText } from "../redact/client";
import { cachedReviewState, knownNames, rememberReviewState, REVIEW_HELD_BACK, reviewIncidents } from "./clarity-run";

vi.mock("../redact/client", () => ({ redactText: vi.fn() }));
vi.mock("../clarity/review", async (importOriginal) => ({
  ...await importOriginal<typeof import("../clarity/review")>(),
  requestClarityReview: vi.fn(),
}));

describe("names masked before the AI review", () => {
  it("masks witness first names the person typed in the people present answer", () => {
    const { petition, extras } = fictionalAnswers();
    petition.incidents[0].peoplePresent = "my son Mateo Alvarez";
    petition.incidents[0].description = "Mateo hid in his room while it happened.";
    const masked = maskKnownNames(petition.incidents[0].description, knownNames(petition, extras));
    expect(masked).not.toContain("Mateo");
  });

  it("includes family, case, animal and phone holder names", () => {
    const { petition, extras } = fictionalAnswers();
    extras.familyNames = "Odalys Brandt";
    const names = knownNames(petition, extras);
    expect(names).toContain("Odalys Brandt");
    expect(names.length).toBeGreaterThanOrEqual(2);
  });

  it("includes the residence owners, the school and the signing name (QA-464 finding 3)", () => {
    const { petition, extras } = fictionalAnswers();
    extras.residenceOwners = "Patricia Okafor";
    extras.schoolName = "Lawrence North High School";
    extras.signName = "Dana Whitcomb";
    const names = knownNames(petition, extras);
    expect(names).toEqual(expect.arrayContaining(["Patricia Okafor", "Lawrence North High School", "Dana Whitcomb"]));
  });
});

describe("the finished review a page remembers", () => {
  it("keeps a ready review, and drops an unavailable one once its retry time has passed", () => {
    reviewStateCache.clear();
    rememberReviewState("ready", { status: "ready", suggestions: [], disclaimer: "x" }, 0);
    rememberReviewState("busy", { status: "unavailable", retryAfterSeconds: 20 }, 0);
    rememberReviewState("down", { status: "unavailable", retryAfterSeconds: null }, 0);
    expect(cachedReviewState("ready", 10 * 60_000)?.status).toBe("ready");
    expect(cachedReviewState("busy", 19_000)?.status).toBe("unavailable");
    expect(cachedReviewState("busy", 20_000)).toBeUndefined();
    expect(cachedReviewState("down", 29_000)?.status).toBe("unavailable");
    expect(cachedReviewState("down", 30_000)).toBeUndefined();
    reviewStateCache.clear();
  });
});

describe("clarity review send gate", () => {
  const signal = new AbortController().signal;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(redactText).mockImplementation(async (text) => ({ text, mode: "model" }));
    vi.mocked(requestClarityReview).mockResolvedValue({ status: "ok", model: "test", suggestions: [], disclaimer: "" });
  });

  it("skips the review request when an unresolved name holds the body back", async () => {
    const { petition, extras } = fictionalAnswers();
    petition.incidents[0].description = "His buddy rick drove me to the hospital.";
    await expect(reviewIncidents(petition, extras, signal)).resolves.toEqual({
      status: "skipped",
      message: REVIEW_HELD_BACK,
    });
    expect(requestClarityReview).not.toHaveBeenCalled();
  });

  it("checks the body again after the on-device redactor", async () => {
    const { petition, extras } = fictionalAnswers();
    vi.mocked(redactText).mockResolvedValue({ text: "His buddy rick drove me to the hospital.", mode: "model" });
    await expect(reviewIncidents(petition, extras, signal)).resolves.toEqual({
      status: "skipped",
      message: REVIEW_HELD_BACK,
    });
    expect(redactText).toHaveBeenCalledOnce();
    expect(requestClarityReview).not.toHaveBeenCalled();
  });

  it("preserves common name words and masks learned names before sending", async () => {
    const { petition, extras } = fictionalAnswers();
    petition.petitionerName = "Hope Rose";
    petition.respondentName = "Will Hunt A\u0301ngel";
    petition.incidents[0].description =
      "I hope he will hunt for the receipt. A man named Travis Kowalski saw A\u0301ngel. Later travis called.";
    await expect(reviewIncidents(petition, extras, signal)).resolves.toMatchObject({ status: "ready" });
    expect(redactText).toHaveBeenCalledOnce();
    const input = vi.mocked(redactText).mock.calls[0][0];
    expect(input).toBe(input.normalize("NFC"));
    const body = vi.mocked(requestClarityReview).mock.calls[0][0];
    expect(body).toContain("I hope he will hunt for the receipt.");
    expect(body).toContain("named [REDACTED] [REDACTED] saw [REDACTED]. Later [REDACTED] called.");
  });

  it("keeps role phrases from family, residence, and witness fields in the submitted story", async () => {
    const { petition, extras } = fictionalAnswers();
    petition.incidents = [{
      ...petition.incidents[0],
      description: "My sister drove me. My son screamed and my daughter ran outside. My kids were asleep. Two days later he came back. Mi mamá le gritó.",
      peoplePresent: "mi mamá; my two kids",
    }];
    extras.familyNames = "my son and my daughter, my two kids";
    extras.residenceOwners = "My Sister Leah and mi mamá Isabel";
    expect(knownNames(petition, extras)).toContain("Leah Isabel");
    await expect(reviewIncidents(petition, extras, signal)).resolves.toMatchObject({ status: "ready" });
    expect(vi.mocked(requestClarityReview).mock.calls[0][0]).toContain(petition.incidents[0].description);
  });
});
