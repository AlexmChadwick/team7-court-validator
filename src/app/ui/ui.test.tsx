import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppHeader, QuickExitButton } from "./AppFrame";
import { Button, ExternalButton } from "./Button";
import { CheckCard, CheckNote } from "./Check";
import { cn } from "./cn";
import { TextArea, TextField } from "./Field";
import { SectionNav, type SectionItem } from "./SectionNav";
import { CheckTile } from "./Tiles";

function html(element: ReactElement): string {
  return renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>);
}

function attr(markup: string, tag: string, name: string): string | undefined {
  const element = new RegExp(`<${tag}[^>]*>`).exec(markup)?.[0] ?? "";
  return new RegExp(`${name}="([^"]*)"`).exec(element)?.[1];
}

describe("cn", () => {
  it("keeps a text color next to a size from the custom type scale", () => {
    expect(cn("text-primary-on", "text-label")).toBe("text-primary-on text-label");
  });

  it("still lets a later size replace an earlier one", () => {
    expect(cn("text-body", "text-label")).toBe("text-label");
  });
});

describe("TextField", () => {
  it("points aria-describedby at the help and the check, and both exist", () => {
    const markup = html(<TextField label="Their full name" help="Use the name on their ID." check={<CheckNote title="Add their last name." />} />);
    const ids = attr(markup, "input", "aria-describedby")?.split(" ") ?? [];
    expect(ids).toHaveLength(2);
    for (const id of ids) expect(markup).toContain(`id="${id}"`);
  });

  it("links the label to the input", () => {
    const markup = html(<TextField label="Your full name" />);
    expect(attr(markup, "label", "for")).toBe(attr(markup, "input", "id"));
  });

  it("leaves aria-describedby off when there is nothing to describe", () => {
    expect(attr(html(<TextField label="Your full name" />), "input", "aria-describedby")).toBeUndefined();
  });

  it("marks the answer invalid only for a problem a judge may deny", () => {
    expect(attr(html(<TextField label="Age" tone="problem" />), "input", "aria-invalid")).toBe("true");
    expect(attr(html(<TextField label="Age" tone="attention" />), "input", "aria-invalid")).toBeUndefined();
  });

  it("keeps the check slot as a polite live region even when empty, so a new check is read out", () => {
    const markup = html(<TextField id="age" label="Age" />);
    expect(markup).toContain('id="age-check" aria-live="polite"');
  });
});

describe("TextArea as the screen's question", () => {
  it("puts the label inside the page's h1", () => {
    const markup = html(<TextArea question label="What did they do or say?" />);
    expect(markup).toMatch(/<h1[^>]*><label[^>]*>What did they do or say\?<\/label><\/h1>/);
  });
});

describe("CheckCard", () => {
  it("starts with the reason closed and says so", () => {
    const markup = html(
      <CheckCard title="A judge may find this too vague" why={{ explanation: "Petitions are often denied.", quote: "The allegations are vague." }}>
        Write down exactly what they did or said.
      </CheckCard>,
    );
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain("Why this matters");
    expect(markup).not.toContain("The allegations are vague.");
  });
});

describe("CheckTile", () => {
  it("shows its follow-up questions only while checked", () => {
    const follow = <TextField label="Address of the home" />;
    expect(html(<CheckTile label="Make them move out" checked onChange={() => undefined}>{follow}</CheckTile>)).toContain("Address of the home");
    expect(html(<CheckTile label="Make them move out" checked={false} onChange={() => undefined}>{follow}</CheckTile>)).not.toContain(
      "Address of the home",
    );
  });
});

describe("buttons", () => {
  it("defaults to type=button so nothing submits by accident", () => {
    expect(attr(html(<Button>Continue</Button>), "button", "type")).toBe("button");
  });

  it("opens other websites in a new tab without passing this page along, and says so", () => {
    const markup = html(<ExternalButton href="https://www.in.gov/">Go to Indiana e-filing</ExternalButton>);
    expect(attr(markup, "a", "target")).toBe("_blank");
    expect(attr(markup, "a", "rel")).toBe("noopener noreferrer");
    expect(markup).toContain("(opens in a new tab)");
  });
});

describe("Quick exit", () => {
  it("announces its Esc shortcut and carries the marker the old pinned-button logic looks for", () => {
    const markup = html(<QuickExitButton onExit={() => undefined} />);
    expect(attr(markup, "button", "aria-keyshortcuts")).toBe("Escape");
    expect(markup).toContain("data-quick-exit");
  });

  it("is in the header with a way to get help", () => {
    const markup = html(<AppHeader onQuickExit={() => undefined} />);
    expect(markup).toContain("Quick exit");
    expect(markup).toContain('href="/help"');
  });
});

describe("SectionNav", () => {
  const items: SectionItem[] = [
    { id: "a", label: "Court and names", to: "/fill/court", status: "done" },
    { id: "b", label: "How you know them", to: "/fill/how", status: "fix", fixCount: 2 },
    { id: "c", label: "What happened", to: "/fill/what", status: "current", detail: "Incident 1 of 2" },
    { id: "d", label: "Check and print", to: "/fill/check", status: "todo" },
  ];
  const markup = html(<SectionNav items={items} />);

  it("marks the current section as the current step, in the sidebar and the sheet", () => {
    expect(markup.match(/aria-current="step"/g)).toHaveLength(2);
    expect(markup).toContain("Incident 1 of 2");
  });

  it("says each status in words, not only with an icon", () => {
    expect(markup).toContain("(done)");
    expect(markup).toContain("2 to fix");
    expect(markup).toContain("(not started)");
  });

  it("names where you are on a narrow screen", () => {
    expect(markup).toContain("Section 3 of 4");
  });

  it("uses a native dialog for the sheet, so the first Esc closes it instead of leaving", () => {
    expect(markup).toMatch(/<dialog[^>]*class="sheet"/);
  });
});
