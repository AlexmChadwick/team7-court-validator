import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { review } from "../domain/engine";
import { rileyPetition } from "../domain/samples";
import { AI_CATEGORIES, type ClaritySuggestion } from "../clarity/review";
import { AiSummary, aiDetailsKey } from "./ai-summary";
import { FlagCard } from "./finding-card";
import { OpenStateProvider } from "./open-state";

const flag = review(rileyPetition)[0]!;
const card = (initial?: Record<string, boolean>) =>
  renderToStaticMarkup(
    <OpenStateProvider initial={initial}>
      <ol>
        <FlagCard flag={flag} problem={flag.plainLanguage} change={flag.whatYouCanAdd} hidden={false} />
      </ol>
    </OpenStateProvider>,
  );

describe("remembered details state", () => {
  it("renders closed by default", () => {
    expect(card()).not.toMatch(/<details[^>]*flag-details[^>]*open/);
    expect(card()).not.toMatch(/<details[^>]*open[^>]*flag-details/);
  });
  it("renders open when the reader had opened it before a remount", () => {
    expect(card({ [`${flag.id}:details`]: true })).toMatch(/<details open="" class="flag-details/);
  });
});

describe("remembered AI details state", () => {
  const base: ClaritySuggestion = {
    issue: "Say where it happened",
    why: "The place is missing.",
    questionToAskYourself: "Where were you?",
    severity: "worth-checking",
    incident: 1,
    category: AI_CATEGORIES[0],
    source: "clarity",
  };
  const view = (suggestion: ClaritySuggestion, initial: Record<string, boolean>) =>
    renderToStaticMarkup(
      <OpenStateProvider initial={initial}>
        <AiSummary suggestions={[suggestion]} duplicates={0} disclaimer="d" />
      </OpenStateProvider>,
    );
  const opened = (html: string) => /<details open=""[^>]*review-details/.test(html);

  it("reopens the panel for the same suggestion text", () => {
    expect(opened(view(base, { [aiDetailsKey(base, 0)]: true }))).toBe(true);
  });
  it("starts closed when a re-run puts different text at the same incident, category and index", () => {
    const rerun = { ...base, why: "A different explanation.", questionToAskYourself: "Who saw it?" };
    expect(aiDetailsKey(rerun, 0)).not.toBe(aiDetailsKey(base, 0));
    expect(opened(view(rerun, { [aiDetailsKey(base, 0)]: true }))).toBe(false);
    expect(opened(view(rerun, { [`ai:${base.incident}:${base.category}:0`]: true }))).toBe(false);
  });
});
