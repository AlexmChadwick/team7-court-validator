import { describe, expect, it } from "vitest";
import { review } from "./engine";
import { SAMPLES, morganPetition } from "./samples";
import { describeSlop, findSlop, repeatedSentences, withoutQuotes } from "./slop";
import { hasSpecificAct } from "./text";
import type { Petition } from "./types";

const kinds = (text: string, dated = false) =>
  findSlop(text, { hasAct: hasSpecificAct(text), dated }).map((hit) => `${hit.kind}:${hit.phrase.toLowerCase()}`);

describe("findSlop: wording a reader cannot check", () => {
  it.each([
    ["He is abusive and I want him to stop.", "label:he is abusive"],
    ["My ex is so toxic.", "label:my ex is so toxic"],
    ["She has been extremely manipulative for years.", "label:she has been extremely manipulative"],
    ["The respondent is a narcissist.", "label:the respondent is a narcissist"],
    ["He gaslights me about everything.", "label:gaslights"],
    ["It was emotional abuse.", "label:emotional abuse"],
    ["There is a pattern of abuse.", "label:pattern of abuse"],
    ["He calls me all the time.", "frequency:all the time"],
    ["She shows up constantly.", "frequency:constantly"],
    ["This has happened on multiple occasions.", "frequency:on multiple occasions"],
    ["It is important to note that he left.", "filler:it is important to note that"],
    ["Furthermore, he took my keys.", "filler:furthermore"],
    ["Needless to say, I was upset.", "filler:needless to say"],
    ["On [insert date] he came to my work.", "template:[insert date]"],
    ["He came over on XX/XX/XXXX.", "template:xx/xx/xxxx"],
    ["Describe what happened here.", "template:describe what happened here"],
    ["Lorem ipsum dolor sit amet.", "template:lorem ipsum"],
  ])("flags %j", (text, expected) => {
    expect(kinds(text)).toContain(expected);
  });

  it.each([
    "On March 3, 2026, he pushed me into the kitchen wall and slapped my face.",
    "He was threatening me with a knife in the kitchen.",
    "She was controlling my money and took my debit card on April 2.",
    "He said “you are crazy and toxic” and slammed the door.",
    'He yelled "my wife is abusive" at the neighbors.',
    "A coworker walked me to my car at the end of the day.",
    "He texted me 40 times on May 3, 2026 after I asked him to stop.",
    "",
  ])("does not flag %j", (text) => {
    expect(kinds(text, true)).toEqual([]);
  });

  it("a dated act that says constantly is not a frequency summary, an undated one is", () => {
    const text = "He texted me constantly and called my work.";
    expect(kinds(text, true)).toEqual([]);
    expect(kinds(text, false)).toEqual(["frequency:constantly"]);
  });

  it("flags a long description that never says what was done", () => {
    const padded =
      "I have been living in fear for a very long time because of the way things have been between us. I feel unsafe in my own home and I am worried about my future and my safety and my peace of mind every single moment of every day.";
    expect(kinds(padded)).toContain("no-act:");
    const concrete = `${padded} He punched the wall next to my head.`;
    expect(kinds(concrete)).not.toContain("no-act:");
  });

  it("keeps quoted words out of the scan without moving the rest", () => {
    const text = 'He said "he is abusive" twice.';
    expect(withoutQuotes(text)).toHaveLength(text.length);
    expect(withoutQuotes(text)).not.toContain("abusive");
  });

  it("names each phrase once with its fix in plain words", () => {
    const text = "He is toxic. He is toxic. It is important to note that he calls all the time.";
    const message = describeSlop(findSlop(text, { hasAct: true }));
    expect(message).toContain("“He is toxic” is a label, not a fact.");
    expect(message).toContain("“all the time” sums up many times at once.");
    expect(message).toContain("“It is important to note that” adds words but no facts.");
    expect(message.match(/He is toxic/g)).toHaveLength(1);
    expect(message).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("repeatedSentences", () => {
  it("finds a sentence repeated across incidents and inside one", () => {
    const repeats = repeatedSentences([
      "He waited outside my building for an hour. I called the police.",
      "He waited outside my building for an hour. Then he left.",
      "I could not sleep at all that night. I could not sleep at all that night.",
    ]);
    expect(repeats.map((item) => item.places)).toEqual([[0, 1], [2, 2]]);
  });

  it("ignores short sentences and whole incidents the caller already reports", () => {
    expect(repeatedSentences(["I was scared.", "I was scared."])).toEqual([]);
    const same = "He blocked the door so I could not leave the room.";
    expect(repeatedSentences([same, same], () => true)).toEqual([]);
    expect(repeatedSentences([same, same], () => false)).toHaveLength(1);
  });
});

function withDescriptions(descriptions: string[]): Petition {
  const petition = structuredClone(morganPetition);
  petition.incidents = petition.incidents.map((incident, index) => ({
    ...incident,
    description: descriptions[index] ?? incident.description,
  }));
  return petition;
}

describe("review: generic wording and repeated text", () => {
  it("adds one worth-checking card per incident, linked to that incident", () => {
    const petition = withDescriptions([
      `${morganPetition.incidents[0].description} Needless to say, he is a narcissist.`,
    ]);
    const flags = review(petition).filter((flag) => flag.ruleId === "generic-wording");
    expect(flags.map((flag) => flag.id)).toEqual(["generic-wording:morgan-1"]);
    expect(flags[0].severity).toBe("worth-checking");
    expect(flags[0].plainLanguage).toContain("Incident 1 has wording a reader cannot check.");
    // The phrases and their fixes are on the visible fix line, not behind Details.
    expect(flags[0].whatYouCanAdd).toContain("“he is a narcissist” is a label, not a fact.");
    expect(flags[0].whatYouCanAdd).toContain("“Needless to say” adds words but no facts.");
  });

  it("does not stack a label card on a vague-acts card, but still names a template blank", () => {
    const petition = withDescriptions(["He is abusive.", "[insert what happened] He is toxic."]);
    const flags = review(petition);
    expect(flags.some((flag) => flag.id === "vague-acts:morgan-1")).toBe(true);
    expect(flags.some((flag) => flag.id === "generic-wording:morgan-1")).toBe(false);
    const second = flags.find((flag) => flag.id === "generic-wording:morgan-2");
    expect(second?.whatYouCanAdd).toContain("“[insert what happened]” looks like a blank from a template.");
    expect(second?.whatYouCanAdd).not.toContain("label");
  });

  it("flags a sentence pasted into two incidents, and leaves an exact duplicate to duplicate-incident", () => {
    const copy = "He stood in the doorway and would not let me leave the room for ten minutes.";
    const pasted = review(withDescriptions([`${copy} I was afraid.`, `${copy} I cried.`]));
    expect(pasted.find((flag) => flag.ruleId === "repeated-text")?.whatYouCanAdd).toContain("appears in Incident 1 and Incident 2.");

    const petition = withDescriptions([copy, copy]);
    petition.incidents[1].date = petition.incidents[0].date;
    const ids = review(petition).map((flag) => flag.ruleId);
    expect(ids).toContain("duplicate-incident");
    expect(ids).not.toContain("repeated-text");
  });

  it("stays quiet on every built-in sample petition", () => {
    for (const sample of SAMPLES) {
      const ids = review(sample.petition).map((flag) => flag.ruleId);
      expect(ids, sample.id).not.toContain("generic-wording");
      expect(ids, sample.id).not.toContain("repeated-text");
    }
  });
});
