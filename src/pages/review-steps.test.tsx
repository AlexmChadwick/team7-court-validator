import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { blankIncident, emptyPetition } from "../domain/petition";
import { CountyStep, IncidentsStep, KnowledgeStep } from "./review-steps";
import { PERJURY_PLAIN } from "./perjury-plain";

const noop = () => undefined;

describe("IncidentsStep", () => {
  it("gives each Remove button an id so focus can be moved after removal", () => {
    const petition = {
      ...emptyPetition(),
      incidents: [blankIncident("inc-a"), blankIncident("inc-b")],
    };
    const html = renderToStaticMarkup(
      <IncidentsStep
        petition={petition}
        updateIncident={noop}
        addIncident={noop}
        removeIncident={noop}
      />,
    );
    expect(html).toContain('id="remove-inc-a"');
    expect(html).toContain('id="remove-inc-b"');
    expect(html).toContain('aria-label="Remove Incident 1"');
  });

  it("labels the Add button as the focus target when the list runs out", () => {
    const html = renderToStaticMarkup(
      <IncidentsStep
        petition={emptyPetition()}
        updateIncident={noop}
        addIncident={noop}
        removeIncident={noop}
      />,
    );
    expect(html).toContain('id="add-another-incident"');
  });
});

describe("KnowledgeStep wording", () => {
  it("explains perjury in plain words instead of form jargon", () => {
    const html = renderToStaticMarkup(<KnowledgeStep petition={emptyPetition()} update={noop} />);
    expect(html).toContain("you sign to say the facts are true");
    expect(html).toContain(PERJURY_PLAIN);
    expect(html).not.toContain("you affirm the facts");
  });
});

describe("CountyStep wording", () => {
  it("avoids the words employment requirements and statute", () => {
    const html = renderToStaticMarkup(<CountyStep petition={emptyPetition()} update={noop} />);
    expect(html).toContain("a job rule");
    expect(html).not.toContain("employment requirements");
    expect(html).not.toContain("statute");
  });
});
