import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TRUTH_NOTE } from "../domain/catalog";
import { review } from "../domain/engine";
import { rileyPetition } from "../domain/samples";
import { AiCard, FlagCard, withoutTruthNote } from "./finding-card";

const flag = review(rileyPetition).find((item) => item.citations.length > 1)!;

function card(): string {
  return renderToStaticMarkup(
    <ol>
      <FlagCard flag={flag} problem={flag.plainLanguage} change={flag.whatYouCanAdd} hidden={false} />
    </ol>,
  );
}

describe("finding card", () => {
  it("shows only the title and what to change before the disclosure", () => {
    const html = card();
    const details = html.indexOf("<details class=\"flag-details");
    expect(details).toBeGreaterThan(0);
    for (const text of [flag.title, "What to change"]) {
      const at = html.indexOf(text);
      expect(at).toBeGreaterThan(-1);
      expect(at).toBeLessThan(details);
    }
    expect(html.indexOf(flag.plainLanguage)).toBeGreaterThan(details);
  });

  it("puts the rule, the question, and the sources in a closed native Details disclosure", () => {
    const html = card();
    const details = /<details class="flag-details[^"]*">([\s\S]*)<\/details><\/li>/.exec(html);
    expect(details).not.toBeNull();
    expect(html).not.toMatch(/<details class="flag-details[^"]*" open/);
    const inside = details![1];
    const summary = /^<summary aria-describedby="([^"]+)"[^>]*>Details<\/summary>/.exec(inside);
    expect(summary).not.toBeNull();
    expect(html).toContain(`<h3 id="${summary![1]}"`);
    expect(inside).toContain("What we found");
    expect(inside).toContain(flag.plainLanguage);
    expect(inside).toContain("The Indiana rule in plain words");
    expect(inside).toContain("A question to ask yourself");
    expect(inside).toContain("More sources");
    expect(inside).toContain(flag.citations[0].document);
  });

  it("does not repeat the truth reminder on the card", () => {
    expect(flag.whatYouCanAdd).toContain(TRUTH_NOTE);
    expect(card()).not.toContain(TRUTH_NOTE);
  });

  it("an AI card keeps its warning visible and folds the question into Details", () => {
    const html = renderToStaticMarkup(
      <ol>
        <AiCard eyebrow="AI suggestion" issue="Say who was there" why="No witness." question="Who saw it?" source={null} hidden={false} />
      </ol>,
    );
    const details = html.indexOf("<details");
    expect(html.indexOf("it is not legal advice")).toBeLessThan(details);
    expect(html.indexOf("Who saw it?")).toBeGreaterThan(details);
  });
});

describe("withoutTruthNote", () => {
  it("removes only a trailing truth reminder", () => {
    expect(withoutTruthNote(`Add the date. ${TRUTH_NOTE}`)).toBe("Add the date.");
    expect(withoutTruthNote("Add the date.")).toBe("Add the date.");
    expect(withoutTruthNote(`${TRUTH_NOTE} Then add more.`)).toBe(`${TRUTH_NOTE} Then add more.`);
  });
});
