import { describe, expect, it } from "vitest";
import { review } from "./engine";
import { SAMPLES, morganPetition } from "./samples";
import { describeRepeats, describeSlop, findSlop, hasTemplateBlank, repeatedSentences, withoutQuotes } from "./slop";
import { fictionalAnswers } from "../form/fictional-answers";
import { classifyActs, hasSpecificAct } from "./text";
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
    ["She is here constantly.", "frequency:constantly"],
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
    expect(kinds("He found my new apartment at [address] and broke the front window.")).toEqual([]);
    for (const hidden of ["[address]", "[location]", "[name]", "[Name]"]) {
      expect(hasTemplateBlank(`He hit my sister ${hidden} at the party.`), hidden).toBe(false);
    }
    for (const blank of ["[insert date]", "[fill in the place]", "[date]", "[time]", "[ place ]", "<insert name>", "{date}"]) {
      expect(hasTemplateBlank(`On ${blank} it happened.`), blank).toBe(true);
    }
    for (const note of ["[Respondent]", "[his brother]", "[her name is withheld for safety]", "[sic]", "[the house on Elm]"]) {
      expect(hasTemplateBlank(`On it ${note} happened.`), note).toBe(false);
    }
    const date = describeSlop(findSlop("On [insert date] it was bad.", { hasAct: false }));
    expect(date).not.toContain("for safety");
    const name = describeSlop(findSlop("My sister [insert name] saw it.", { hasAct: false }));
    expect(name).toContain("If you left a name or address out on purpose for safety, keep it out.");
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
    const text = "He is toxic. He is toxic. It is important to note that he is here all the time.";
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
    const petition = withDescriptions([`${morganPetition.incidents[0].description} He is a narcissist. He is violent.`]);
    expect(review(petition).map((flag) => flag.ruleId)).not.toContain("generic-wording");
  });

  it("still names filler next to a described act, since filler is never testimony", () => {
    const petition = withDescriptions([`${morganPetition.incidents[0].description} Needless to say, I was scared.`]);
    const card = review(petition).find((flag) => flag.ruleId === "generic-wording");
    expect(card?.whatYouCanAdd).toContain("“Needless to say” adds words but no facts.");
    expect(card?.whatYouCanAdd).not.toContain("label");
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

// Filler is flagged next to an act too (QA-441 item 10). Nothing else is.
const FILLER_ONLY = new Set(["furthermore-specific", "honest", "petition-is-to"]);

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
    } else if (FILLER_ONLY.has(id)) {
      expect(generic).toHaveLength(1);
      expect(generic[0].whatYouCanAdd).toContain("adds words but no facts.");
      expect(generic[0].whatYouCanAdd).not.toMatch(/label|sums up/);
    } else {
      expect(generic.map((flag) => flag.whatYouCanAdd)).toEqual([]);
    }
  });
});

// QA-20261119-441 narratives (all made up). The first group must get no generic-wording or repeated-text card.
type I = { date?: string; place?: string; people?: string; d: string };
const L = "In the living room of our house";
const ADVERSARIAL_2: { id: string; inc: I[] }[] = [
  // 1. labels next to acts that ACTION / SPECIFIC_ACT may miss (present tense, non-native, 40+ words so act check reads ok)
  { id: "present-tense-acts-label-40w", inc: [{ d: "Every time he drinks he is violent and dangerous. He drags me by my hair across the floor, he slams my head on the counter, he pins me down on the bed and he punches my ribs where nobody can see the bruises, and the kids watch it." }] },
  { id: "nonnative-present-label-40w", inc: [{ d: "He is very crazy man and abusive, he chokes me with his two hands on my neck in the kitchen in front of my daughter, she is 6 years, and I cannot breathe and I fall down, after he kicks me in my stomach many times and he laughs." }] },
  { id: "toxic-with-strangles", inc: [{ d: "He is toxic and a narcissist. He strangles me until I pass out and when I wake up he is standing over me with his belt and he whips my legs and my back with the buckle side until they bleed, then he leaves for the bar." }] },
  { id: "label-plus-thin-act", inc: [{ d: "He is abusive and controlling. He yells at me when I come home late from work." }] },
  { id: "label-plus-thin-act-template", inc: [{ d: "He is abusive and controlling. He yells at me when I come home late from [insert place]." }] },
  // 2. Spanish speech verbs, repeated threats
  { id: "es-repeat-mando-mensaje", inc: [
    { date: "3 de marzo de 2026", d: "Me mandó un mensaje por Facebook que me va a matar a mí y a mis hijos." },
    { date: "9 de abril de 2026", d: "Me mandó un mensaje por Facebook que me va a matar a mí y a mis hijos. Estaba afuera de mi casa." } ] },
  { id: "es-repeat-grito", inc: [
    { date: "3 de marzo de 2026", d: "Me empujó. Me gritó que me va a quitar a los niños y que nunca los voy a ver." },
    { date: "9 de abril de 2026", d: "Me jaló del brazo. Me gritó que me va a quitar a los niños y que nunca los voy a ver." } ] },
  { id: "es-repeat-amenazaba", inc: [
    { date: "3 de marzo de 2026", d: "Me amenazaba con la pistola en la mano y decía que me iba a matar esa misma noche." },
    { date: "9 de abril de 2026", d: "Me amenazaba con la pistola en la mano y decía que me iba a matar esa misma noche." } ] },
  { id: "en-repeat-sent-message", inc: [
    { date: "March 3, 2026", d: "He sent me a Facebook message that he is going to kill me and my kids." },
    { date: "April 9, 2026", d: "He sent me a Facebook message that he is going to kill me and my kids. He was parked outside." } ] },
  { id: "en-repeat-act-same-each-time", inc: [
    { date: "March 3, 2026", d: "He put his hands around my neck and squeezed until I almost passed out." },
    { date: "April 9, 2026", d: "He put his hands around my neck and squeezed until I almost passed out." } ] },
  { id: "en-repeat-same-date-diff-place", inc: [
    { date: "March 3, 2026", place: "Our apartment", d: "He pointed his gun at my head and pulled the trigger but it was empty." },
    { date: "March 3, 2026", place: "The Walmart parking lot", d: "He pointed his gun at my head and pulled the trigger but it was empty." } ] },
  { id: "en-repeat-threat-same-date", inc: [
    { date: "March 3, 2026", d: "He broke my phone. He swore on his mother that I would be dead by Friday." },
    { date: "March 3, 2026", d: "Later at my sister's house he kicked the door in. He swore on his mother that I would be dead by Friday." } ] },
  // 3. quotes with apostrophes, mixed styles, thin-act labels in quotes
  { id: "single-quote-apostrophe-noact-40w", inc: [{ d: "Every night when the kids are asleep he stands in the bedroom doorway and goes 'you're a crazy psycho and nobody's going to believe a word you say' and he does this for hours and I cannot sleep and I am scared for my life." }] },
  { id: "curly-mixed-quote", inc: [{ d: "He texts me at night “you’re a psycho and you're dead\" and I am scared to sleep in my own home with my kids, every night this week, and I have the screenshots saved on my sister's phone in case he takes mine again." }] },
  { id: "dont-apostrophe-label", inc: [{ d: "I don't know why but he is toxic and abusive, he doesn't stop, he won't leave me alone, he's a narcissist, and I can't keep living like this with my kids being scared in their own home every single day and night." }] },
  // 4. brackets: real placeholders vs safety redactions
  { id: "bracket-name-bare", inc: [{ people: "My sister [name]", d: "He hit my sister [name] with a bottle at the party on Elm Street." }] },
  { id: "bracket-address-bare-desc", inc: [{ d: "He found my new apartment at [address] and broke the front window with a rock at 2 am." }] },
  { id: "bracket-address-place", inc: [{ place: "[address]", d: "He found my new apartment and broke the front window with a rock at 2 am." }] },
  { id: "bracket-location-place", inc: [{ place: "[location]", d: "He found my new apartment and broke the front window with a rock at 2 am." }] },
  { id: "bracket-address-withheld", inc: [{ place: "[address withheld for safety]", d: "He found my new apartment and broke the front window with a rock at 2 am." }] },
  { id: "bracket-insert-place-field", inc: [{ place: "[insert place]", d: "He punched me in the face." }] },
  { id: "template-date-field", inc: [{ date: "[date]", d: "He punched me in the face in the kitchen." }] },
  { id: "people-template", inc: [{ people: "[insert names]", d: "He punched me in the face in the kitchen." }] },
  { id: "tbd-word", inc: [{ d: "He punched me in the face. The court date is TBD." }] },
  // 5. pure slop the trade lets through
  { id: "pure-label-40w", inc: [{ d: "He is a toxic narcissist and he is abusive, controlling, manipulative and dangerous, he gaslights me and there is a pattern of abuse, coercive control, and I live in a living hell, he made my life miserable for years and years with no end." }] },
  { id: "filler-thin", inc: [{ d: "It is important to note that he is abusive. Needless to say I am scared." }] },
  { id: "freq-with-act", inc: [{ d: "He hits me constantly, on multiple occasions, all the time." }] },
  { id: "ai-slop-with-act", inc: [{ d: "It is important to note that the respondent has engaged in a pattern of abuse. Furthermore, he pushed me. In conclusion, this petition is to protect me." }] },
];
const KEEPS_A_CARD = new Set([
  "label-plus-thin-act-template",
  "en-repeat-act-same-each-time",
  "dont-apostrophe-label",
  "people-template",
  "tbd-word",
  "pure-label-40w",
  "ai-slop-with-act",
]);

describe("review: QA-441 narratives", () => {
  const base = fictionalAnswers().petition;
  const run = (item: { inc: I[] }) => {
    const petition = structuredClone(base);
    const template = petition.incidents[0];
    petition.incidents = item.inc.map((incident, index) => ({
      ...structuredClone(template),
      id: `inc-${index}`,
      date: incident.date ?? "March 3, 2026",
      place: incident.place ?? L,
      peoplePresent: incident.people ?? template.peoplePresent,
      description: incident.d,
    }));
    return review(petition, { today: new Date("2026-12-03") });
  };
  it.each(ADVERSARIAL_2.map((item) => [item.id, item] as const))("%s", (id, item) => {
    const flags = run(item);
    const ids = flags.map((flag) => flag.ruleId);
    if (!KEEPS_A_CARD.has(id)) {
      expect(ids).not.toContain("generic-wording");
      expect(ids).not.toContain("repeated-text");
    }
    if (id.startsWith("present-tense") || id.startsWith("nonnative-present") || id === "toxic-with-strangles") {
      expect(ids).not.toContain("vague-acts");
      expect(ids).not.toContain("thin-acts");
    }
    if (id.startsWith("bracket-address") || id.startsWith("bracket-location")) {
      expect(ids).not.toContain("vague-place");
    }
    if (id === "bracket-insert-place-field") expect(ids).toContain("vague-place");
    if (id === "bracket-address-place") expect(ids).toContain("thin-place");
    const card = flags.find((flag) => flag.ruleId === "generic-wording");
    if (card && id !== "people-template") expect(card.whatYouCanAdd).not.toContain("for safety, keep it out");
    if (id === "people-template") expect(card?.whatYouCanAdd).toContain("for safety, keep it out");
    if (id === "bracket-name-bare") expect(ids).not.toContain("generic-wording");
    if (card) {
      const phrases = [...card.whatYouCanAdd.matchAll(/“([^”]+)”/g)].map((match) => match[1].toLowerCase());
      expect(new Set(phrases).size).toBe(phrases.length);
    }
  });

  it.each([
    "He chokes me and kicks me in the stomach.",
    "He drags me by my hair.",
    "He punches me and slams my head on the counter in the kitchen.",
    "He grab my neck and squeeze, I cannot breath",
    "He slaps me, pushes me, bites my arm, and threatens me with a knife.",
    "She hits me and throws plates at the wall.",
  ])("reads %j as an act", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    const petition = structuredClone(base);
    petition.incidents = [{ ...petition.incidents[0], description: text }];
    const ids = review(petition, { today: new Date("2026-12-03") }).map((flag) => flag.ruleId);
    expect(ids).not.toContain("vague-acts");
    expect(ids).not.toContain("thin-acts");
  });

  it("skips Spanish and English speech forms, with accents", () => {
    for (const [a, b] of [
      ["Me gritó que me va a quitar a los niños y que nunca los voy a ver.", "Me gritó que me va a quitar a los niños y que nunca los voy a ver."],
      ["Me mandó un mensaje por Facebook que me va a matar a mí y a mis hijos.", "Me mandó un mensaje por Facebook que me va a matar a mí y a mis hijos."],
      ["Me amenazaba con matarme si llamaba a la policía otra vez esa noche.", "Me amenazaba con matarme si llamaba a la policía otra vez esa noche."],
      ["He swore on his mother that I would be dead by Friday.", "He swore on his mother that I would be dead by Friday."],
      ["He sent me a Facebook message that he is going to kill me and my kids.", "He sent me a Facebook message that he is going to kill me and my kids."],
    ]) {
      expect(repeatedSentences([a, b])).toEqual([]);
    }
  });

  it("keeps an apostrophe inside a single-quoted span", () => {
    expect(withoutQuotes("He said 'don't you dare leave, you psycho' to me")).not.toContain("psycho");
    expect(withoutQuotes("He said \u2018don\u2019t you ever leave\u2019 and he is a psycho")).not.toContain("leave");
    expect(withoutQuotes("He said 'don't you ever leave' and he is a psycho")).toContain("psycho");
  });
});

// QA-20261119-442: wording that sounds like an act but names none stays vague, and common misspellings and
// Spanish present tense of a real act count as acts.
describe("classifyActs: vague stays vague, specific acts count", () => {
  it.each([
    "He hurt me.",
    "He hurts me.",
    "He hurt me emotionally.",
    "He threatens me.",
    "He threatened me.",
    "He stalks me.",
    "He stalked me.",
    "He drives me crazy.",
    "He breaks my heart.",
    "He burns me out.",
    "He beats me down with his words.",
    "He pulls me into his drama.",
    "He is toxic and he hurts me.",
    "He attacked me.",
    "He attacks me.",
  ])("keeps %j vague", (text) => {
    expect(hasSpecificAct(text)).toBe(false);
    expect(classifyActs(text)).toBe("vague");
  });

  it.each([
    "He threatens to kill me if I leave.",
    "He pulls my hair and spits on me.",
    "He breaks my phone every time we fight in the kitchen.",
    "He locks me in the bathroom.",
    "He takes my phone and breaks it.",
    "He drives by my work every day.",
    "He punchs me in my face.",
    "He kiks me in the stomach.",
    "He chockes me with his hands.",
    "He throwed a plate to my head.",
    "He beated me with a belt.",
    "He stranguled me on the bed.",
    "Me empuja contra la pared.",
    "Me golpea en la cabeza.",
    "Me ahorca con sus manos.",
    "Me patea cuando estoy en el suelo.",
    "Me jala del pelo en la cocina.",
    "Me muerde el brazo.",
    "Me agarra del cuello.",
  ])("reads %j as an act", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).not.toBe("vague");
  });

  it("a long label narrative with vague verbs keeps its label card", () => {
    const text =
      "He is toxic and he hurts me and he drives me crazy and he breaks my heart. He is a narcissist and abusive and manipulative, he gaslights me every day and I live in a living hell with no end and nobody helps me.";
    expect(kinds(text)).toContain("label:he is toxic");
  });

  it("filler inside a sentence that reports the respondent's words is left alone", () => {
    expect(kinds("He texted me: needless to say you are dead. Then he slashed my tires.")).toEqual([]);
    expect(kinds("He said to be honest you deserve it and then he punched me in the face.")).toEqual([]);
    expect(kinds("Furthermore, he took my car keys.")).toEqual(["filler:furthermore"]);
  });
});

// QA-20261119-443: a closed list of physical objects, body parts, and harm verbs. Figurative uses stay vague,
// and real acts with common misspellings or Spanish present tense stay specific.
const MUST_STAY_SPECIFIC = [
  "Golpea a mi hijo.",
  "Él golpea a mi hijo.",
  "Él patea la puerta.",
  "Le pega al niño.",
  "Le pega al bebé.",
  "Le pega a mi hijo.",
  "Les pega a los niños.",
  "Me jala los pelos.",
  "Me jala de los pelos.",
  "Me agarra a golpes.",
  "Me agarra fuerte del brazo.",
  "Me persigue.",
  "Me persigue en su carro hasta mi trabajo.",
  "Me sigue al trabajo.",
  "Me grita en la calle.",
  "Me amenaza de muerte.",
  "Me pegaba.",
  "Me golpeaba.",
  "Me patea.",
  "Me pellizca los brazos.",
  "Me grita groserías.",
  "Me escupe en la cara.",
  "Me pega en la cara.",
  "Me pega con el cinturón.",
  "Me agarra del cuello.",
  "Me empuja contra la pared.",
  "Me quema la mano con un cigarro.",
  "He threatens to cut me.",
  "He threatens to break my neck.",
  "He threatens to put me in the hospital.",
  "He threatened to cut me.",
  "He threatens to kill my dog.",
  "He threatens to hurt the kids.",
  "He threatens to take the kids.",
  "He beats me.",
  "He beats me every night.",
  "He beats my son.",
  "He hurts my kids with a belt.",
  "He pushs me.",
  "He hited me.",
  "He trow a plate at me.",
  "He trowed my phone.",
  "He punsh me in the face.",
  "He bited my arm.",
  "He kickt me.",
  "He schoved me.",
  "He strangel me.",
  "He stranggled me.",
  "He spited on me.",
  "He beatted me.",
  "Me cachetea.",
  "Me abofetea.",
  "Me avienta contra la pared.",
  "Me tira al suelo.",
  "Me quema con cigarros.",
  "Me jalonea.",
  "Me rompe el celular.",
  "Me jala del pelo.",
  "Me jala el pelo.",
  "Me grita.",
  "Me grita todas las noches.",
  "He locks me in the bathroom.",
  "He locks me out of the house.",
  "He breaks my phone.",
  "He pulls my hair.",
  "He pulls a knife on me.",
  "He threatens to kill me.",
  "He attacks me with a bottle.",
  "He burns me with cigarettes.",
  "He rips my shirt.",
];
const MUST_STAY_VAGUE = [
  "He throws me under the bus.",
  "He throws tantrums.",
  "He pushes my buttons.",
  "He pushes me away.",
  "He drags me down.",
  "He drags me into his problems.",
  "He shakes my confidence.",
  "He kicks me out of his life.",
  "He slams me on social media.",
  "He beats me at everything.",
  "He beats me to it.",
  "He beats me every time we argue.",
  "He grabs my attention.",
  "He bites my head off.",
  "He knocks me down emotionally.",
  "He screams for attention.",
  "He corners me in every argument.",
  "He breaks my things emotionally.",
  "He breaks the door of my heart.",
  "He threatens to take the high road.",
  "He threatens to take my happiness.",
  "He threatens to cut me off.",
  "He pulls my hair out with stress.",
  "He burns me with a hot temper.",
  "Me pega sus mañas.",
  "Me pega sus manas.",
  "Me pega el sueño.",
  "Me pega duro la vida.",
  "Me tira la onda.",
  "Me tira los perros.",
  "Me tira indirectas.",
  "Me jala la oreja.",
  "Me agarra de bajada.",
  "Me agarra de su tonta.",
  "Me agarra por sorpresa.",
  "Me agarra con fuerza la tristeza.",
  "Me rompe las cosas que digo.",
  "Me grita y me grita el silencio.",
  "Me grita siempre la conciencia.",
  "Me quema la mano el sol.",
  "Me encierra en la casa de sus ideas.",
  "Me golpea la realidad.",
  "Me escupe la verdad.",
  "Me sacude la vida.",
  "Me patea el hígado.",
  "He locks me out of his life.",
  "He breaks my soul.",
  "He breaks my confidence.",
  "He breaks my mind.",
  "He breaks the law.",
  "He breaks the silence.",
  "He pulls my strings.",
  "He pulls my leg.",
  "He rips my heart out.",
  "He tore my heart apart.",
  "He attacks me on social media.",
  "He burns me with his words.",
  "He threatens to leave.",
  "Me rompe el corazón.",
  "Me rompe el alma.",
  "Me pega la tristeza.",
  "Le pega al trago.",
  "Me persigue el pasado.",
  "Me grita la conciencia.",
  "Me encierra en su mundo.",
  "Él jala en una fábrica.",
  "Mi carro no jala.",
  "Esa canción se me pega.",
  "Él agarra la onda.",
  "He hurt me.",
  "He hurts me.",
  "He threatens me.",
  "He beats me down with his words.",
  "He drives me crazy.",
  "He breaks my heart.",
];

describe("classifyActs: closed lists", () => {
  it.each(MUST_STAY_SPECIFIC)("reads %j as an act", (text) => {
    expect(hasSpecificAct(text)).toBe(true);
    expect(classifyActs(text)).not.toBe("vague");
  });
  it.each(MUST_STAY_VAGUE)("keeps %j vague", (text) => {
    expect(hasSpecificAct(text)).toBe(false);
  });
  it("a pure-label narrative keeps its label card next to any figurative line", () => {
    const filler =
      "He is toxic and abusive and manipulative, he gaslights me, there is a pattern of abuse and coercive control, and I live in a living hell with no end and nobody helps me or my kids at all.";
    for (const line of MUST_STAY_VAGUE) expect(kinds(`${filler} ${line}`), line).toContain("label:he is toxic");
  });
  it("repeats of a present-tense speech verb are skipped", () => {
    const a = "Me grita que me va a quitar a los niños y que nunca los voy a ver.";
    for (const verb of ["grita", "gritan", "escribe", "manda", "amenazan"]) {
      const line = `Me ${verb} que me va a quitar a los niños y que nunca los voy a ver.`;
      expect(repeatedSentences([line, line]), verb).toEqual([]);
    }
    expect(repeatedSentences([a, a])).toEqual([]);
  });
});
