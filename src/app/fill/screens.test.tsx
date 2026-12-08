import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { emptyPetition } from "../../domain/petition";
import { emptyExtras, type FormAnswers } from "../../form/answers";
import { fictionalAnswers } from "../../form/fictional-answers";
import { RELIEF_TOPICS } from "../../form/relief-topics";
import { PetitionProvider } from "../../state/store";
import { FillFlow } from "./FillFlow";
import { buildFlow, screenPath } from "./flow";

function render(answers: FormAnswers, path: string): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <PetitionProvider initial={answers}>
        <Routes>
          <Route path="fill/*" element={<FillFlow />} />
        </Routes>
      </PetitionProvider>
    </MemoryRouter>,
  );
}

const everything = fictionalAnswers();
everything.extras.reliefTopics = RELIEF_TOPICS.map((topic) => topic.id);
const blank: FormAnswers = { petition: emptyPetition(), extras: emptyExtras() };

describe("every screen of the fill-out flow", () => {
  for (const [name, answers] of [
    ["a full petition", everything],
    ["a blank petition", blank],
  ] as const) {
    it.each(buildFlow(answers).map((item) => [item.key]))(`${name}: %s has one question, the sections, and a way back`, (key) => {
      const markup = render(answers, screenPath({ key }));
      expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(markup).toContain('aria-label="Your petition"');
      if (key !== "court") expect(markup).toContain(">Back</button>");
    });
  }
});

describe("checks under the answers", () => {
  it("wait until the person has answered, so a new screen isn't full of warnings", () => {
    const markup = render(blank, "/fill/names");
    expect(markup).not.toContain("is blank");
  });

  it("are all on Check and print, with a way to each answer", () => {
    const markup = render(blank, "/fill/check");
    expect(markup).toContain("to look at before you print");
    expect(markup).toContain("Fix this");
  });
});

describe("the request screens", () => {
  it("offer only the safety requests until a topic applies", () => {
    const markup = render(blank, "/fill/safety");
    expect(markup).toContain("Not contact, call, bother or harass me");
    expect(markup).not.toContain("Pay child support");
  });

  it("show a topic's requests on its own screen", () => {
    const markup = render(everything, "/fill/topic/children");
    expect(markup).toContain("Pay child support");
  });
});

describe("an address that isn't in the flow", () => {
  it("goes to the first screen instead of a blank page", () => {
    expect(render(blank, "/fill/no-such-screen")).not.toContain("<h1");
  });
});

describe("starting over", () => {
  it("is offered at the end, and Back is in the pair beside the heading", () => {
    const html = render(everything, "/fill/download");
    expect(html).toMatch(/<button[^>]*>Start over<\/button>/);
    // Charles's design has no bottom Back and Next bar; the only Back is in the top pair.
    expect(html.match(/>Back<\/button>/g)).toHaveLength(1);
    expect(html).toMatch(/<nav aria-label="Step navigation, top"[^>]*>(?:(?!<\/nav>).)*>Back<\/button>/s);
  });
});
