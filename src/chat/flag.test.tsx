import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Shell } from "../components/Shell";
import { PetitionProvider } from "../state/store";
import { askAssistant } from "./chat";
import { chatIsHidden } from "./flag";

function shell(hideChat: boolean): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <Shell hideChat={hideChat} />
      </PetitionProvider>
    </MemoryRouter>,
  );
}

describe("VITE_HIDE_CHAT", () => {
  it("hides the chat when the variable is unset or any value other than false", () => {
    expect(chatIsHidden(undefined)).toBe(true);
    expect(chatIsHidden("")).toBe(true);
    expect(chatIsHidden("true")).toBe(true);
    expect(chatIsHidden("1")).toBe(true);
    expect(chatIsHidden("false")).toBe(false);
  });

  it("defaults to hidden in this test run", () => {
    expect(chatIsHidden()).toBe(true);
  });

  it("renders no chat button or panel when hidden, and renders the button when shown", () => {
    const hidden = shell(true);
    expect(hidden).not.toContain("Ask a question");
    expect(hidden).not.toContain("Virtual assistant");
    expect(hidden).not.toContain("/api/chat");
    const shown = shell(false);
    expect(shown).toContain("Ask a question");
    expect(shown).not.toContain("/api/chat");
  });

  it("does not call /api/chat when the chat is hidden", async () => {
    const fetchImpl = vi.fn();
    vi.stubGlobal("fetch", fetchImpl);
    try {
      const reply = await askAssistant([{ role: "user", content: "What is a protection order?" }]);
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(reply.answer.length).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
