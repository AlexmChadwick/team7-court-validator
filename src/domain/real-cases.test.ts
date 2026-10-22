import { describe, expect, it } from "vitest";
import { review, ruleIds } from "./engine";
import { morganPetition } from "./samples";
import { hasHarmWords } from "./text";

/**
 * The 16-appeal cases.json file was not in this workspace.
 * These checks lock the rule failures named from that audit:
 * Cruse (the word Petitioner must not count as harm), same-day dates,
 * acts that mention harm or following, and protected-activity phrases
 * such as calling the police, child support, and custody.
 */
describe("real case rule fixes", () => {
  it("lets a domestic-violence story that only names the Petitioner reach dv-acts-unclear", () => {
    const petition = structuredClone(morganPetition);
    petition.acts = [];
    petition.incidents = petition.incidents.map((incident) => ({
      ...incident,
      description: "The Petitioner asked for help.",
    }));
    expect(hasHarmWords(petition.incidents.map((incident) => incident.description).join(" "))).toBe(false);
    expect(ruleIds(review(petition))).toContain("dv-acts-unclear");
  });

  it("counts same-day only when the dates are specific", () => {
    const partial = structuredClone(morganPetition);
    partial.incidents = partial.incidents.map((incident) => ({ ...incident, date: "March 2026" }));
    expect(ruleIds(review(partial))).not.toContain("same-day-incidents");

    const specific = structuredClone(morganPetition);
    specific.incidents = specific.incidents.map((incident) => ({
      ...incident,
      date: "April 2, 2026",
      description: incident.id.endsWith("2")
        ? "Sam pushed me again in the kitchen and I was afraid."
        : incident.description,
    }));
    expect(ruleIds(review(specific))).toContain("same-day-incidents");
  });

  it("does not flag harm or following as an act the story never describes", () => {
    const petition = structuredClone(morganPetition);
    petition.acts = ["caused-harm", "fear-of-harm", "threatened-harm"];
    petition.incidents = petition.incidents.map((incident) => ({
      ...incident,
      description: "He followed me from the door and I thought he would harm me.",
    }));
    expect(ruleIds(review(petition))).not.toContain("acts-not-described");
  });

  it("flags a call to the police and a child support filing as protected activity", () => {
    const called = structuredClone(morganPetition);
    called.incidents[0] = {
      ...called.incidents[0],
      description: `${called.incidents[0]?.description ?? ""} I called the police.`,
    };
    expect(ruleIds(review(called))).toContain("protected-activity");

    const support = structuredClone(morganPetition);
    support.incidents[0] = {
      ...support.incidents[0],
      description: `${support.incidents[0]?.description ?? ""} I had already filed for child support and custody.`,
    };
    expect(ruleIds(review(support))).toContain("protected-activity");

    const filming = structuredClone(morganPetition);
    filming.grounds = ["harassment"];
    filming.acts = ["repeated-harassment"];
    filming.relationship = "not-family";
    filming.incidents = filming.incidents.map((incident) => ({
      ...incident,
      description: "Taylor followed me while filming me on a phone.",
    }));
    expect(ruleIds(review(filming))).not.toContain("protected-activity");
  });
});
