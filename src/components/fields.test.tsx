import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckChoice, RadioChoice, TextField } from "./fields";

function describedById(html: string): string {
  const input = /<input[^>]*>/.exec(html)?.[0] ?? "";
  const match = /aria-describedby="([^"]+)"/.exec(input);
  expect(match).not.toBeNull();
  return match![1];
}

describe("choice fields", () => {
  it("keeps the checkbox name short and links the hint with aria-describedby", () => {
    const html = renderToStaticMarkup(
      <CheckChoice
        checked={false}
        onChange={() => undefined}
        label="I will attach a sworn affidavit"
        hint="The instructions say that person may also have to come to court."
      />,
    );
    const hintId = describedById(html);
    expect(html).toContain(`id="${hintId}"`);
    expect(html).toContain("The instructions say that person may also have to come to court.");
  });

  it("adds no aria-describedby when the checkbox has no hint", () => {
    const html = renderToStaticMarkup(
      <CheckChoice checked={false} onChange={() => undefined} label="I live in this county" />,
    );
    const input = /<input[^>]*>/.exec(html)?.[0] ?? "";
    expect(input).not.toContain("aria-describedby");
  });

  it("keeps the radio name short and links the hint with aria-describedby", () => {
    const html = renderToStaticMarkup(
      <RadioChoice
        name="knowledge"
        checked={false}
        onChange={() => undefined}
        label="Because I have been informed and believe them"
        hint="If this is the only basis, attach affidavits from people with personal knowledge."
      />,
    );
    const hintId = describedById(html);
    expect(html).toContain(`id="${hintId}"`);
    expect(html).toContain("attach affidavits from people with personal knowledge.");
  });

  it("shows the number keyboard when inputMode is numeric", () => {
    const html = renderToStaticMarkup(
      <TextField
        id="respondent-age"
        label="How old is the respondent, in years?"
        value=""
        onChange={() => undefined}
        inputMode="numeric"
      />,
    );
    expect(html).toMatch(/inputmode="numeric"/i);
  });

  it("leaves inputMode off by default", () => {
    const html = renderToStaticMarkup(
      <TextField id="petitioner-name" label="Practice name for you" value="" onChange={() => undefined} />,
    );
    expect(html).not.toMatch(/inputmode/i);
  });
});
