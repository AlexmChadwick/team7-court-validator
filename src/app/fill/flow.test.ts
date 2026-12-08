import { describe, expect, it } from "vitest";
import { emptyPetition } from "../../domain/petition";
import { emptyExtras, type FormAnswers } from "../../form/answers";
import { fictionalAnswers } from "../../form/fictional-answers";
import { ANSWER_SECTION, type AnswerId } from "../../form/placement";
import { RELIEF_TOPICS } from "../../form/relief-topics";
import { SECTIONS, buildFlow, nextLabel, progressLabel, screenForAnswer, screenPath } from "./flow";

function withEverything(): FormAnswers {
  const answers = fictionalAnswers();
  answers.extras.reliefTopics = RELIEF_TOPICS.map((topic) => topic.id);
  return answers;
}

describe("the fill-out flow", () => {
  it("gives every screen its own address", () => {
    const flow = buildFlow(withEverything());
    expect(new Set(flow.map(screenPath)).size).toBe(flow.length);
  });

  it("starts with the court and ends with the download", () => {
    const flow = buildFlow({ petition: emptyPetition(), extras: emptyExtras() });
    expect(flow[0]?.key).toBe("court");
    expect(flow.at(-1)?.key).toBe("download");
  });

  it("keeps the sections in the sidebar's order", () => {
    const order = SECTIONS.map((section) => section.id);
    const seen = buildFlow(withEverything()).map((item) => order.indexOf(item.section));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it("adds three screens for each incident", () => {
    const answers = withEverything();
    const flow = buildFlow(answers);
    for (const incident of answers.petition.incidents) {
      expect(flow.filter((item) => item.incidentId === incident.id).map((item) => item.kind)).toEqual(["incident-when", "incident-what", "incident-who"]);
    }
  });

  it("asks about a topic only when the person said it applies", () => {
    const none = buildFlow({ petition: emptyPetition(), extras: emptyExtras() });
    expect(none.some((item) => item.kind === "topic")).toBe(false);
    const some = buildFlow({ petition: emptyPetition(), extras: { ...emptyExtras(), reliefTopics: ["children", "home"] } });
    // In the order the topics are listed, not the order they were chosen.
    expect(some.filter((item) => item.kind === "topic").map((item) => item.topic)).toEqual(["home", "children"]);
  });
});

describe("Fix this", () => {
  it("can reach every answer a check can point to", () => {
    const answers = withEverything();
    const flow = buildFlow(answers);
    const incidentId = answers.petition.incidents[0]?.id;
    for (const answer of Object.keys(ANSWER_SECTION) as AnswerId[]) {
      const target = screenForAnswer(flow, answer, answer.startsWith("incident.") ? incidentId : undefined);
      expect(target, answer).toBeDefined();
      expect(target?.section, answer).toBe(ANSWER_SECTION[answer]);
    }
  });

  it("opens the right incident", () => {
    const answers = withEverything();
    const second = answers.petition.incidents[1];
    expect(second).toBeDefined();
    const target = screenForAnswer(buildFlow(answers), "incident.description", second!.id);
    expect(target?.key).toBe(`incident/${second!.id}/what`);
  });
});

describe("where you are", () => {
  it("counts parts within the section", () => {
    const flow = buildFlow({ petition: emptyPetition(), extras: emptyExtras() });
    const names = flow.find((item) => item.key === "names")!;
    expect(progressLabel(flow, names)).toBe("Court and names, part 3 of 6");
  });

  it("counts parts within the incident", () => {
    const flow = buildFlow({ petition: emptyPetition(), extras: emptyExtras() });
    const what = flow.find((item) => item.kind === "incident-what")!;
    expect(progressLabel(flow, what, 1)).toBe("Incident 1, part 2 of 3");
  });
});

describe("Next", () => {
  const answers = withEverything();
  const flow = buildFlow(answers);
  const number = (id: string) => answers.petition.incidents.findIndex((incident) => incident.id === id) + 1;
  const at = (key: string) => flow.findIndex((item) => item.key === key);

  it("names the next screen", () => {
    expect(nextLabel(flow, at("names"), number)).toBe("Mailing address");
  });

  it("names the next section at the end of one", () => {
    expect(nextLabel(flow, at("school"), number)).toBe("Why you’re asking");
  });

  it("names the incident when the next screen starts one", () => {
    expect(nextLabel(flow, at("incidents"), number)).toBe("Incident 1");
  });

  it("is empty on the last screen", () => {
    expect(nextLabel(flow, flow.length - 1, number)).toBe("");
  });

  it("gives every screen a short name", () => {
    for (const item of flow) expect(item.label.length, item.key).toBeGreaterThan(2);
  });
});
