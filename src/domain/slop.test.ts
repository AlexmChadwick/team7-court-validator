import { describe, expect, it } from "vitest";
import { review } from "./engine";
import { SAMPLES, morganPetition } from "./samples";
import { describeRepeats, describeSlop, findSlop, hasTemplateBlank, repeatedSentences, withoutQuotes } from "./slop";
import { fictionalAnswers } from "../form/fictional-answers";
import { hasSpecificAct } from "./text";
import type { Petition } from "./types";

const kinds = (text: string) =>
  findSlop(text, { hasAct: hasSpecificAct(text) }).map((hit) => `${hit.kind}:${hit.phrase.toLowerCase()}`);

describe("findSlop: wording a reader cannot check", () => {
  it.each([
    ["He is abusive and I want him to stop.", "label:he is abusive"],
    ["My ex is so toxic.", "label:my ex is so toxic"],
    ["She has been extremely manipulative for years.", "label:she has been extremely manipulative"],
    ["The respondent is a narcissist.", "label:the respondent is a narcissist"],
    ["He gaslights me about everything.", "label:gaslights"],
    ["It was emotional abuse.", "label:emotional abuse"],
    ["There is a pattern of abuse.", "label:pattern of abuse"],
    ["He is around all the time.", "frequency:all the time"],
    ["She shows up constantly.", "frequency:constantly"],
    ["This has happened on multiple occasions.", "frequency:on multiple occasions"],
    ["It is important to note that I am scared.", "filler:it is important to note that"],
    ["Furthermore, I am scared.", "filler:furthermore"],
    ["Needless to say, I am scared.", "filler:needless to say"],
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
    expect(kinds(text)).toEqual([]);
  });

  it("a description that names an act keeps its own words; one with no act is flagged", () => {
    expect(kinds("He texted me constantly and called my work.")).toEqual([]);
    expect(kinds("He is around constantly.")).toEqual(["frequency:constantly"]);
    expect(kinds("He was violent. He punched me in the stomach.")).toEqual([]);
    expect(kinds("He was violent.")).toEqual(["label:he was violent"]);
  });

  it("does not read repetition inside one event as many events", () => {
    for (const text of ["It went on over and over.", "It happened again and again.", "Fue una y otra vez.", "Fue sin parar.", "It was nonstop."]) {
      expect(kinds(text)).toEqual([]);
    }
  });

  it("skips single quotes, phone quotes, and an unclosed quote, but not apostrophes", () => {
    expect(kinds("He yelled 'she is crazy and dangerous' to the neighbors.")).toEqual([]);
    expect(kinds("He yelled \u2018she is crazy\u2019 at me.")).toEqual([]);
    expect(kinds('He texted "you are crazy, my wife is psycho')).toEqual([]);
    expect(withoutQuotes("He's toxic and don't care")).toBe("He's toxic and don't care");
  });

  it("flags only real template placeholders, never a name left out on purpose", () => {
    expect(kinds("[Respondent] is toxic.")).not.toContain("template:[respondent]");
    expect(kinds("He hit my sister [her name is withheld for safety] at the party.")).toEqual([]);
    for (const blank of ["[insert date]", "[fill in the place]", "[date]", "[ place ]", "<insert name>", "{date}"]) {
      expect(hasTemplateBlank(`On ${blank} it happened.`), blank).toBe(true);
    }
    for (const note of ["[Respondent]", "[his brother]", "[her name is withheld for safety]", "[sic]", "[the house on Elm]"]) {
      expect(hasTemplateBlank(`On it ${note} happened.`), note).toBe(false);
    }
    expect(describeSlop(findSlop("On [insert date] it was bad.", { hasAct: false }))).toContain("If you left a name out on purpose, that is fine.");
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
    const message = describeSlop(findSlop(text, { hasAct: false }));
    expect(message).toContain("“He is toxic” is a label, not a fact.");
    expect(message).toContain("“all the time” sums up many times at once.");
    expect(message).toContain("“It is important to note that” adds words but no facts. You can cut it. The facts around it stay.");
    expect(message.match(/He is toxic/g)).toHaveLength(1);
    expect(message).not.toMatch(/[\u2013\u2014]/);
  });

  it("uses the plural for several filler phrases and says when more were found", () => {
    const text = "To be honest, needless to say, it is important to note that, furthermore, I am scared.";
    const message = describeSlop(findSlop(text, { hasAct: false }));
    expect(message).toContain("add words but no facts. You can cut them. The facts around them stay.");
    expect(message).toContain("1 more phrase like these is not listed.");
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

  it("skips quotes and reported speech, and a detail that really happened twice", () => {
    expect(repeatedSentences(['He held a knife. He said "I will kill you if you leave me."', 'He broke the window. He said "I will kill you if you leave me."'])).toEqual([]);
    expect(repeatedSentences(["He pushed me down the stairs. He said he would kill me and the kids.", "He grabbed my arm at work. He said he would kill me and the kids."])).toEqual([]);
    expect(
      repeatedSentences([
        "He parked his blue truck across the street from my house. Then he pushed me.",
        "He parked his blue truck across the street from my house. Later he broke the car window with a bat and drove off fast.",
      ]),
    ).toEqual([]);
  });

  it("the fix keeps a repeated event in each incident", () => {
    const message = describeRepeats([{ sentence: "He waited outside my building for an hour.", places: [0, 1] }], (index) => `Incident ${index + 1}`);
    expect(message).not.toContain("Say it once");
    expect(message).toContain("If this happened more than once, keep it in each incident. Make sure each one has its own date, place, and what was done.");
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
    const petition = withDescriptions([`${morganPetition.incidents[0].description} On [insert date] he came back.`]);
    const flags = review(petition).filter((flag) => flag.ruleId === "generic-wording");
    expect(flags.map((flag) => flag.id)).toEqual(["generic-wording:morgan-1"]);
    expect(flags[0].severity).toBe("worth-checking");
    expect(flags[0].plainLanguage).toContain("Incident 1 has wording a reader cannot check.");
    // The phrases and their fixes are on the visible fix line, not behind Details.
    expect(flags[0].whatYouCanAdd).toContain("“[insert date]” looks like a blank from a template.");
  });

  it("leaves labels and filler alone when the description already says what was done", () => {
    const petition = withDescriptions([`${morganPetition.incidents[0].description} Needless to say, he is a narcissist.`]);
    expect(review(petition).map((flag) => flag.ruleId)).not.toContain("generic-wording");
  });

  it("treats a template blank in the place or date line as missing, and names one in the people line", () => {
    const petition = structuredClone(morganPetition);
    petition.incidents[0].place = "[insert place]";
    petition.incidents[0].peoplePresent = "[insert name]";
    const flags = review(petition);
    expect(flags.some((flag) => flag.id === "vague-place:morgan-1")).toBe(true);
    expect(flags.find((flag) => flag.id === "generic-wording:morgan-1")?.whatYouCanAdd).toContain("“[insert name]” looks like a blank");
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

// QA-20261119-440 adversarial narratives (all made up). Each names a real act, so none may get a
// generic-wording or repeated-text card. "vague-template" is the one true placeholder.
const ADVERSARIAL: { id: string; inc: { date: string; d: string }[] }[] = [
  { id: "plain-short", inc: [{ date: "March 3, 2026", d: "He hit me in the face with his fist in the kitchen. My lip was bleeding." }] },
  { id: "violent-then-act", inc: [{ date: "March 3, 2026", d: "He was violent. He punched me in the stomach and threw my phone at the wall." }] },
  { id: "violent-comma", inc: [{ date: "March 3, 2026", d: "My husband was very violent that night, he choked me until I could not breathe." }] },
  { id: "dangerous-gun", inc: [{ date: "March 3, 2026", d: "He showed me his gun and said he would use it. He is dangerous and I am afraid for my kids." }] },
  { id: "over-and-over-approxdate", inc: [{ date: "March 2026", d: "He hit me over and over with a belt in the bedroom until I got out the window." }] },
  { id: "again-and-again-nodate-specific", inc: [{ date: "around Christmas 2025", d: "He kicked me again and again while I was on the floor of the garage." }] },
  { id: "dated-constantly", inc: [{ date: "03/03/2026", d: "He texted me constantly that day, 47 messages, saying he would burn the house down." }] },
  { id: "verbal-abuse-with-quote", inc: [{ date: "March 3, 2026", d: "He verbally abused me in front of the kids, calling me worthless and saying \"you will never see them again.\"" }] },
  { id: "emotional-abuse-plus-acts", inc: [{ date: "March 3, 2026", d: "After years of emotional abuse, on this day he locked me in the bathroom for three hours and took my car keys." }] },
  { id: "coercive-control", inc: [{ date: "March 3, 2026", d: "He took my paycheck and my ID and would not give them back. This is coercive control." }] },
  { id: "nonnative", inc: [{ date: "3/3/2026", d: "He come to my work and he is very angry, he grab my arm very hard and say he will kill me if I not come home. He is crazy." }] },
  { id: "nonnative-noverb", inc: [{ date: "3/3/2026", d: "My husband he is always drinking and when drinking he very bad to me and to children, many problem in house, I am scared every day for my life and my children life because he no stop and nobody help me, police no come, family no help, I have nowhere to go." }] },
  { id: "spanish-act", inc: [{ date: "3 de marzo de 2026", d: "Mi esposo me golpeó en la cara y me jaló del pelo en la cocina enfrente de mis hijos. Me amenazó con un cuchillo y me dijo que me iba a matar si llamaba a la policía. Mis hijos lloraban y yo salí corriendo a la casa de mi vecina." }] },
  { id: "spanish-todo-el-tiempo-wholetime", inc: [{ date: "3/3/2026", d: "Me golpeó en la cara. Estuvo gritando todo el tiempo que estuvo en la casa." }] },
  { id: "spanish-todo-el-tiempo-vague-date", inc: [{ date: "marzo 2026", d: "Me pegó con el cinturón y me encerró en el cuarto. Me amenaza todo el tiempo." }] },
  { id: "spanish-long-noact", inc: [{ date: "3/3/2026", d: "Mi esposo me golpeó y me pateó en el estómago cuando yo estaba embarazada de cinco meses, en la sala de nuestra casa, y después me quitó el teléfono para que no pudiera pedir ayuda a nadie, ni a mi familia ni a la policía esa noche." }] },
  { id: "quoted-threat-repeat", inc: [
    { date: "March 3, 2026", d: "He held a knife to my neck. He said \"I will kill you if you leave me.\"" },
    { date: "April 9, 2026", d: "He broke the car window with a bat. He said \"I will kill you if you leave me.\"" } ] },
  { id: "reported-threat-repeat", inc: [
    { date: "March 3, 2026", d: "He pushed me down the stairs. He said he would kill me. I went to the hospital." },
    { date: "April 9, 2026", d: "He came to my job and grabbed my arm. He said he would kill me. My manager called police." } ] },
  { id: "reported-threat-repeat-long", inc: [
    { date: "March 3, 2026", d: "He pushed me down the stairs. He told me he was going to kill me and the kids. I went to the hospital." },
    { date: "April 9, 2026", d: "He came to my job and grabbed my arm. He told me he was going to kill me and the kids. My manager called police." } ] },
  { id: "single-quote-label", inc: [{ date: "March 3, 2026", d: "He punched the wall next to my head and yelled 'she is crazy and dangerous' to the neighbors." }] },
  { id: "unclosed-quote", inc: [{ date: "March 3, 2026", d: "He slapped me and texted \"you are crazy, my wife is psycho, I will end you" }] },
  { id: "bracket-respondent", inc: [{ date: "March 3, 2026", d: "[Respondent] grabbed me by the throat in the driveway and pushed me against the car." }] },
  { id: "bracket-her", inc: [{ date: "March 3, 2026", d: "He hit my sister [her name is withheld for safety] with a bottle at the party." }] },
  { id: "furthermore-specific", inc: [{ date: "March 3, 2026", d: "He punched me in the eye at the gas station on 3rd Street. Furthermore, he took my car and left me there." }] },
  { id: "honest", inc: [{ date: "March 3, 2026", d: "To be honest I was too scared to call the police after he strangled me in the car." }] },
  { id: "petition-is-to", inc: [{ date: "March 3, 2026", d: "This petition is to protect my children. He beat me with a hammer on March 3 in our garage." }] },
  { id: "stalker-specific", inc: [{ date: "March 3, 2026", d: "He has been following me to work every morning in his blue truck. He is a stalker." }] },
  { id: "long-specific-many-sentences", inc: [{ date: "March 3, 2026", d: "On March 3 at about 9 pm my ex-boyfriend came to my apartment on Elm Street without asking. He banged on the door for ten minutes and yelled that he knew I was inside. When I opened the door a little to tell him to leave, he forced it open, pushed me into the hallway wall, and took my phone out of my hand. He threw the phone in the toilet. He said that if I called the police again he would make sure I never saw my daughter. My neighbor heard the noise and came out, and he left in his car. I had bruises on my arm for a week." }] },
  { id: "same-quote-twice-in-one", inc: [{ date: "March 3, 2026", d: "He kept yelling \"you are going to die tonight, I promise you.\" He threw a chair. Then again: \"you are going to die tonight, I promise you.\"" }] },
  { id: "dup-incident", inc: [
    { date: "March 3, 2026", d: "He is so toxic. He hit me with a pan in the kitchen and broke my nose." },
    { date: "March 3, 2026", d: "He is so toxic. He hit me with a pan in the kitchen and broke my nose." } ] },
  { id: "vague-only-label", inc: [{ date: "March 3, 2026", d: "He is abusive and toxic." }] },
  { id: "vague-template", inc: [{ date: "March 3, 2026", d: "[insert date] he harassed me." }] },
  { id: "all-the-time-undated", inc: [{ date: "2025", d: "He calls me all the time from different numbers and threatens to take the kids to Mexico." }] },
];

describe("review: adversarial narratives stay silent", () => {
  const base = fictionalAnswers().petition;
  it.each(ADVERSARIAL.map((item) => [item.id, item] as const))("%s", (id, item) => {
    const petition = structuredClone(base);
    const template = petition.incidents[0];
    petition.incidents = item.inc.map((incident, index) => ({ ...structuredClone(template), id: `inc-${index}`, date: incident.date, description: incident.d }));
    const flags = review(petition, { today: new Date("2026-12-03") });
    const generic = flags.filter((flag) => flag.ruleId === "generic-wording");
    expect(flags.map((flag) => flag.ruleId)).not.toContain("repeated-text");
    if (id === "vague-template") {
      expect(generic).toHaveLength(1);
      expect(generic[0].whatYouCanAdd).toContain("“[insert date]” looks like a blank");
      expect(generic[0].whatYouCanAdd).not.toContain("label");
    } else {
      expect(generic.map((flag) => flag.whatYouCanAdd)).toEqual([]);
    }
  });
});
