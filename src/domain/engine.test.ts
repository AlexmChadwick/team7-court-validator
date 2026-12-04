import { describe, expect, it } from "vitest";
import { RULE_CATALOG } from "./catalog";
import { C } from "./citations";
import { INDIANA_COUNTIES } from "./counties";
import { EVAL_CASES, EVAL_TODAY } from "./eval-set";
import { review, ruleIds } from "./engine";
import { GLOSSARY } from "./glossary";
import { morganPetition } from "./samples";
import {
  classifyActs,
  classifyDate,
  classifyPlace,
  describesAct,
  hasFear,
  hasHarmWords,
  hasProtectedActivity,
  hasTimeOfDay,
} from "./text";

function setOf(ids: string[]): Set<string> {
  return new Set(ids);
}

describe("classifiers", () => {
  it("treats a month, day, and year as specific and a relative date as partial", () => {
    expect(classifyDate("March 3, 2026")).toBe("specific");
    expect(classifyDate("3/3/2026")).toBe("specific");
    expect(classifyDate("yesterday")).toBe("partial");
    // The catalog tells people the same thing the rule does.
    expect(RULE_CATALOG.find((entry) => entry.ruleId === "partial-date")?.when).toContain("yesterday");
  });

  it("treats a month and year as partial and a blank as missing", () => {
    expect(classifyDate("March 2026")).toBe("partial");
    expect(classifyDate("")).toBe("missing");
    expect(classifyDate("unknown")).toBe("missing");
  });

  it("treats words that are not a calendar date as missing", () => {
    expect(classifyDate("several occasions")).toBe("missing");
    expect(classifyDate("at least twelve times")).toBe("missing");
    expect(classifyDate("months before I filed")).toBe("missing");
    expect(classifyDate("March 3, 2026")).toBe("specific");
  });

  it("accepts nonempty places except for template blanks", () => {
    expect(classifyPlace("[place]")).toBe("missing");
    expect(classifyPlace("around")).toBe("ok");
    expect(classifyPlace("home")).toBe("ok");
    expect(classifyPlace("Bus stop in front of the public library in Indianapolis")).toBe("ok");
  });

  it("flags vague wording and keeps a concrete sentence", () => {
    expect(classifyActs("He was abusive and threatened me.")).toBe("vague");
    expect(classifyActs("He hit me at the park.")).toBe("ok");
    expect(
      classifyActs(
        "The situation felt awful for a long time. I also felt unsafe and the whole situation was very difficult.",
      ),
    ).toBe("thin");
    expect(
      classifyActs(
        "He followed me from the library doors to the bus stop and stood close behind me for several minutes. I was frightened and asked him to leave me alone.",
      ),
    ).toBe("ok");
  });

  it("counts feeling words that are not only frightened or afraid", () => {
    expect(hasFear("I felt unsafe the whole walk home.")).toBe(true);
    expect(hasFear("I was terrified and did not go outside.")).toBe(true);
    expect(hasFear("I felt fearful after he yelled.")).toBe(true);
    expect(hasFear("He followed me from the store to the bus.")).toBe(false);
  });

  it("matches a checked act only when the story describes it", () => {
    expect(describesAct("threatened-harm", "He was abusive and threatened me.")).toBe(true);
    expect(describesAct("caused-harm", "He was abusive and threatened me.")).toBe(false);
    expect(describesAct("caused-harm", "Sam pushed me into the wall and slapped my face.")).toBe(true);
    expect(describesAct("stalking", "He followed me to the bus stop.")).toBe(true);
  });

  it("notices protected activity without treating a phone video of a person as filming in public", () => {
    expect(hasProtectedActivity("He filed a lawsuit about the fence.")).toBe(true);
    expect(hasProtectedActivity("I made a police report the next day.")).toBe(false);
    expect(hasProtectedActivity("He made a police report about me the next day.")).toBe(true);
    expect(hasProtectedActivity("The police were called.")).toBe(false);
    expect(hasProtectedActivity("He hit me, so I called the police.")).toBe(false);
    expect(hasProtectedActivity("She called the police on me twice.")).toBe(true);
    expect(hasProtectedActivity("Someone filed a police report against me.")).toBe(true);
    expect(hasProtectedActivity("This started as a property dispute over the driveway.")).toBe(true);
    expect(hasProtectedActivity("He was filming in public outside the courthouse.")).toBe(true);
    expect(hasProtectedActivity("Taylor followed me while filming me on a phone.")).toBe(false);
    expect(hasProtectedActivity("I called the police and then filed for divorce.")).toBe(false);
    expect(hasProtectedActivity("I called the police and he filed for custody.")).toBe(true);
    expect(hasProtectedActivity("The child support case and the custody filing are separate.")).toBe(true);
    expect(hasProtectedActivity("The Court may set a hearing.")).toBe(false);
  });

  it("does not treat the word Petitioner as harm", () => {
    expect(hasHarmWords("The Petitioner asked for help.")).toBe(false);
    expect(hasHarmWords("He threatened me.")).toBe(true);
    expect(hasHarmWords("He hurt my pet.")).toBe(true);
  });

  it("counts harm, a threat, and following as a described act", () => {
    expect(describesAct("caused-harm", "He harmed me in the kitchen.")).toBe(true);
    expect(describesAct("caused-harm", "He was abusive and threatened me.")).toBe(false);
    expect(describesAct("fear-of-harm", "He followed me and said he would harm me.")).toBe(true);
    expect(describesAct("threatened-harm", "He followed me for two blocks.")).toBe(true);
  });
});

describe("evaluation set", () => {
  it.each(EVAL_CASES.map((item) => [item.id, item] as const))(
    "%s matches the expected flags",
    (_id, item) => {
      const ids = ruleIds(review(item.petition, { today: EVAL_TODAY }));
      if (item.exact) {
        expect(setOf(ids)).toEqual(setOf(item.exact));
      }
      for (const ruleId of item.includes ?? []) {
        expect(ids, `${item.id} should include ${ruleId}`).toContain(ruleId);
      }
      for (const ruleId of item.excludes ?? []) {
        expect(ids, `${item.id} should not include ${ruleId}`).not.toContain(ruleId);
      }
    },
  );

  it("covers every active catalog rule at least once", () => {
    const seen = new Set<string>();
    for (const item of EVAL_CASES) {
      for (const ruleId of ruleIds(review(item.petition, { today: EVAL_TODAY }))) {
        seen.add(ruleId);
      }
    }
    const retired = new Set(["thin-place", "self-not-listed"]);
    const missing = RULE_CATALOG.map((rule) => rule.ruleId).filter((ruleId) => !retired.has(ruleId) && !seen.has(ruleId));
    expect(missing).toEqual([]);
  });
});

describe("citations", () => {
  it("gives every flag a source document, location, and quote", () => {
    for (const item of EVAL_CASES) {
      for (const flag of review(item.petition)) {
        expect(flag.citations.length).toBeGreaterThan(0);
        for (const citation of flag.citations) {
          expect(citation.document.length).toBeGreaterThan(8);
          expect(citation.location.length).toBeGreaterThan(0);
          expect(citation.quote.length).toBeGreaterThan(12);
          expect(citation.quote).not.toContain("…");
          expect(citation.quote).not.toContain("...");
        }
        expect(flag.plainLanguage.length).toBeGreaterThan(20);
        expect(flag.whatYouCanAdd.toLowerCase()).toContain("only add what really happened");
      }
    }
  });

  it("uses only catalog severities", () => {
    for (const rule of RULE_CATALOG) {
      expect(["likely-denial", "worth-checking", "info"]).toContain(rule.severity);
      expect(rule.citations[0]?.quote.length).toBeGreaterThan(12);
    }
  });

  it("keeps glossary terms sourced", () => {
    expect(GLOSSARY.length).toBeGreaterThan(8);
    for (const term of GLOSSARY) {
      expect(term.plain.length).toBeGreaterThan(40);
      expect(term.citation.quote.length).toBeGreaterThan(12);
      expect(term.citation.document.length).toBeGreaterThan(8);
    }
  });

  it("cites PO-0102 for filing fees with exact quote", () => {
    expect(C.noFilingFees.document).toContain("PO-0102");
    expect(C.noFilingFees.location).toBe("p. 8, item 1");
    expect(C.noFilingFees.quote).toBe(
      "There are no fees associated with this kind of case. You should not be asked to pay a filing fee, a service of process fee, a witness fee, or a subpoena fee.",
    );
    expect(C.noFees.quote).toBe(C.noFilingFees.quote);
  });
});

describe("thin acts", () => {
  it("uses one card when more than one incident is thin", () => {
    const petition = structuredClone(morganPetition);
    const thin =
      "The situation felt awful for a long time. I also felt unsafe and the whole situation was very difficult.";
    petition.incidents = petition.incidents.map((incident) => ({
      ...incident,
      description: thin,
    }));
    const flags = review(petition).filter((flag) => flag.ruleId === "thin-acts");
    expect(flags).toHaveLength(1);
    expect(flags[0]?.plainLanguage).toContain("Incident 1");
    expect(flags[0]?.plainLanguage).toContain("Incident 2");
    expect(flags[0]?.plainLanguage).toContain("one note for the whole petition");
  });
});

describe("checker copy", () => {
  it("does not use an em dash in rule titles, notes, or flag text", () => {
    const dash = /[\u2014\u2013]/;
    for (const rule of RULE_CATALOG) {
      expect(rule.title).not.toMatch(dash);
      expect(rule.when).not.toMatch(dash);
      expect(rule.indianaRule).not.toMatch(dash);
    }
    for (const item of EVAL_CASES) {
      for (const flag of review(item.petition)) {
        expect(flag.title).not.toMatch(dash);
        expect(flag.plainLanguage).not.toMatch(dash);
        expect(flag.whatYouCanAdd).not.toMatch(dash);
        expect(flag.indianaRule).not.toMatch(dash);
      }
    }
  });
});

describe("counties", () => {
  it("lists 92 unique Indiana counties", () => {
    expect(new Set(INDIANA_COUNTIES).size).toBe(92);
    expect(INDIANA_COUNTIES).toContain("Marion");
    expect(INDIANA_COUNTIES).toContain("St. Joseph");
  });
});

describe("time of day in the text", () => {
  it("finds a clock time or a part of the day without matching ordinary words", () => {
    expect(hasTimeOfDay("Around 9 p.m. he knocked.")).toBe(true);
    expect(hasTimeOfDay("at 6:10 he blocked the door")).toBe(true);
    expect(hasTimeOfDay("It was 7am.")).toBe(true);
    expect(hasTimeOfDay("late that night")).toBe(true);
    expect(hasTimeOfDay("I am afraid of him.")).toBe(false);
    expect(hasTimeOfDay("He pushed me 2 times.")).toBe(false);
  });
});

describe("witness self-listing detection", () => {
  it("accepts Joanne on the people-present line even when the petitioner is Ann", () => {
    const petition = {
      ...morganPetition,
      petitionerName: "Ann",
      incidents: [
        {
          ...morganPetition.incidents[0],
          presence: "i-was-there" as const,
          peoplePresent: "Joanne",
        },
      ],
    };
    const flags = ruleIds(review(petition));
    expect(flags).not.toContain("self-not-listed");
  });

  it("does not flag self-not-listed when petitioner Ann Lee has Ann or Ann Lee listed", () => {
    const petitionWithFirstName = {
      ...morganPetition,
      petitionerName: "Ann Lee",
      incidents: [
        {
          ...morganPetition.incidents[0],
          presence: "i-was-there" as const,
          peoplePresent: "Ann",
        },
      ],
    };
    expect(ruleIds(review(petitionWithFirstName))).not.toContain("self-not-listed");

    const petitionWithFullName = {
      ...morganPetition,
      petitionerName: "Ann Lee",
      incidents: [
        {
          ...morganPetition.incidents[0],
          presence: "i-was-there" as const,
          peoplePresent: "Ann Lee",
        },
      ],
    };
    expect(ruleIds(review(petitionWithFullName))).not.toContain("self-not-listed");
  });
});
