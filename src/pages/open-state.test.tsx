import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { review } from "../domain/engine";
import { rileyPetition } from "../domain/samples";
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
