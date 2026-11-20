import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TRUTH_NOTE } from "../domain/catalog";
import { review } from "../domain/engine";
import { rileyPetition } from "../domain/samples";
import { AiSummary } from "./ai-summary";
import { FlagCard, withoutTruthNote } from "./finding-card";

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

  it("an AI summary shows at most three issues and folds the explanation", () => {
    const suggestions = [1, 2, 3, 4].map((incident) => ({
      issue: `Say who was there for incident ${incident}.`,
      why: "No witness was listed.",
      questionToAskYourself: "Who saw it?",
      severity: "worth-checking" as const,
      incident,
      category: "witness" as const,
      source: "PO-0102" as const,
    }));
    const html = renderToStaticMarkup(<AiSummary suggestions={suggestions} duplicates={0} disclaimer="Not a prediction." />);
    expect(html).toContain("This is legal information, not legal advice.");
    expect(html).toContain("Top 3 of 4 issues");
    expect(html).toContain("How to fix:");
    const firstDetails = html.indexOf("<details");
    expect(html.indexOf("This is legal information, not legal advice.")).toBeLessThan(firstDetails);
    expect(html.indexOf("incident 1")).toBeLessThan(firstDetails);
    expect(html.indexOf("incident 4")).toBeGreaterThan(firstDetails);
    expect(html.indexOf("Why this was flagged")).toBeGreaterThan(firstDetails);
    expect(html).toContain("PO-0100, p. 3");
    expect(html).toContain("Show details");
    expect(html).not.toMatch(/<details[^>]* open/);
  });
});

describe("withoutTruthNote", () => {
  it("removes only a trailing truth reminder", () => {
    expect(withoutTruthNote(`Add the date. ${TRUTH_NOTE}`)).toBe("Add the date.");
    expect(withoutTruthNote("Add the date.")).toBe("Add the date.");
    expect(withoutTruthNote(`${TRUTH_NOTE} Then add more.`)).toBe(`${TRUTH_NOTE} Then add more.`);
  });
});
