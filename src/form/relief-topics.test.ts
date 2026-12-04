import { describe, expect, it } from "vitest";
import { RELIEF_GROUPS } from "../domain/labels";
import type { ReliefId } from "../domain/types";
import { ALWAYS_OFFERED, PARAGRAPH_9_ORDER, RELIEF_TOPICS, keepOfferedRelief, offeredRelief, topicOfRelief, topicsFromRelief } from "./relief-topics";

const EVERY_RELIEF = RELIEF_GROUPS.flatMap((group) => group.items.map((item) => item.id));
const none = { reliefTopics: [], lifetimeOffense: false };

describe("paragraph 9", () => {
  it("is listed in the same order as the form's labels, each request once", () => {
    expect(PARAGRAPH_9_ORDER).toEqual(EVERY_RELIEF);
  });

  it("every request is offered to everyone, sits under one topic, or is the order that does not expire", () => {
    for (const id of EVERY_RELIEF) {
      const places = [ALWAYS_OFFERED.includes(id), topicOfRelief(id) !== undefined, id === "indefinite"].filter(Boolean);
      expect(places, id).toHaveLength(1);
    }
  });

  it("no request is under two topics", () => {
    const all = RELIEF_TOPICS.flatMap((topic) => topic.relief);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("offered requests", () => {
  it("are only the safety requests when no topic applies", () => {
    expect(offeredRelief(none)).toEqual([...ALWAYS_OFFERED].sort((a, b) => PARAGRAPH_9_ORDER.indexOf(a) - PARAGRAPH_9_ORDER.indexOf(b)));
  });

  it("add a topic's requests when it applies, in the form's order", () => {
    const offered = offeredRelief({ reliefTopics: ["children"], lifetimeOffense: false });
    expect(offered).toContain("child-support");
    expect(offered).not.toContain("evict");
    expect(offered).toEqual([...offered].sort((a, b) => PARAGRAPH_9_ORDER.indexOf(a) - PARAGRAPH_9_ORDER.indexOf(b)));
  });

  it("include the order that does not expire only after a lifetime offense is reported", () => {
    expect(offeredRelief(none)).not.toContain("indefinite");
    expect(offeredRelief({ reliefTopics: [], lifetimeOffense: true })).toContain("indefinite");
  });
});

describe("turning a topic off", () => {
  it("drops its requests, so the PDF never prints one the person can't see", () => {
    const relief: ReliefId[] = ["no-contact", "evict", "child-support"];
    expect(keepOfferedRelief(relief, { reliefTopics: ["home"], lifetimeOffense: false })).toEqual(["no-contact", "evict"]);
  });
});

describe("topics from earlier answers", () => {
  it("turn on for requests already chosen, so nothing disappears from view", () => {
    expect(topicsFromRelief(["no-contact", "surrender-weapons", "rent"])).toEqual(["home", "weapons"]);
  });
});
