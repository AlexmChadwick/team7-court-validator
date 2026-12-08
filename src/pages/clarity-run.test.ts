import { describe, expect, it } from "vitest";
import { fictionalAnswers } from "../form/fictional-answers";
import { maskKnownNames } from "../redact/narrative";
import { reviewStateCache } from "../clarity/review";
import { cachedReviewState, knownNames, rememberReviewState } from "./clarity-run";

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
